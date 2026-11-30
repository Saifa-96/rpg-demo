import assert from 'node:assert/strict';
import test from 'node:test';
import { basin } from '../src/content/routes/basin.ts';
import { treeChapter } from '../src/content/chapters/tree.ts';
import book from '../src/content/text/zh-CN.json' with { type: 'json' };
import { validate } from '../src/content/validate.ts';
import { Controls, Session } from '../src/game/session.ts';

function alternate() {
  const route = structuredClone(basin), chapter = structuredClone(treeChapter);
  route.id = 'salt-road'; chapter.id = 'other-tree';
  const ids = { walker: 'guest', cycle: 'loaner', pup: 'mutt' };
  for (const e of route.entities) { e.id = ids[e.id]; e.x += 42; }
  route.zones = { verge: [300, 361] };
  for (const step of chapter.steps) {
    step.entity = ids[step.entity];
    if (step.zone) step.zone = 'verge';
    if (step.wait === 'pocket') step.hint = 'bag.pocket';
  }
  return [route, chapter];
}
for (const [route, chapter] of [[basin, treeChapter], alternate()]) test(`playable route: ${route.id}`, () => {
  const s = new Session(route, chapter, book), input = new Controls(s), t = s.travel;
  const press = key => input.press(key);
  const waiting = () => s.story.step?.wait;
  const moveTo = x => t.move(Math.sign(x - t.player.x), Math.abs(x - t.player.x) / (t.riding ? 82 : 35));
  const finishCue = cue => { assert.equal(s.story.step.cue, cue); s.story.finishPerformance(s.story.step); };
  press('Enter'); press('KeyB'); assert.equal(s.inventory.opened, null);
  finishCue('wake');
  const parkedAtStart = t.bike.x;
  press('KeyE'); press('KeyF'); assert.equal(s.inventory.opened, null); assert.equal(t.riding, false);
  moveTo(t.bike.x); assert.equal(t.bike.x, parkedAtStart);
  press('KeyE'); assert.deepEqual(s.inventory.contents.pannier, ['wrench']);
  assert.equal(s.inventory.store('pannier', 'wrench'), true);
  press('Escape'); assert.equal(waiting(), 'pocket');
  moveTo(t.bike.x - 64); press('ArrowRight'); press('KeyB'); assert.equal(s.inventory.opened, 'pocket');
  assert.equal(s.inventory.store('pocket', 'wrench'), false);
  assert.deepEqual(s.inventory.contents.pocket, ['kerchief']);
  press('ArrowLeft'); press('KeyF'); assert.equal(input.direction, 0); assert.equal(t.riding, false);
  press('KeyB'); assert.equal(input.direction, 0); finishCue('glance'); assert.equal(waiting(), 'pannier');
  press('ArrowRight'); assert.equal(input.direction, 1); input.held.clear();
  moveTo(t.bike.x - 10);
  press('KeyB'); press('Escape'); assert.equal(waiting(), 'pannier');
  press('KeyE'); press('Escape'); finishCue('sigh');
  press('KeyF'); assert.equal(t.riding, true); assert.equal(t.bike.x, parkedAtStart); assert.equal(waiting(), 'rode');
  press('KeyB'); assert.equal(s.inventory.opened, 'pocket'); press('Escape');
  const [left, right] = Object.values(route.zones)[0];
  moveTo(left + 9); s.story.receive({ kind: 'rode', entity: t.bike.id }); assert.equal(waiting(), 'parked');
  moveTo(right + 27); press('KeyF'); assert.equal(waiting(), 'parked'); assert.equal(t.bike.x, right + 27);
  press('KeyF'); moveTo(right - 7); s.story.receive({ kind: 'parked', entity: 'wrong-bike', x: t.bike.x }); assert.equal(waiting(), 'parked');
  press('KeyF'); assert.equal(t.riding, false); assert.equal(t.bike.x, right - 7); assert.equal(t.bike.routeId, route.id);
  finishCue('ears'); moveTo(left - 40); assert.equal(t.bike.x, right - 7);
  assert.equal(s.inventory.canOpen('pannier', t), false); assert.equal(s.story.step, undefined);
  moveTo(t.bike.x); press('KeyE'); press('Escape'); assert.equal(s.story.step, undefined);
});

test('dialogue captures confirmation, key repeat and cancellation are not completion', () => {
  const chapter = { ...treeChapter, steps: [{ say: 'example.sign' }, { ...treeChapter.steps[1] }] };
  const s = new Session(basin, chapter, book), input = new Controls(s);
  s.started = true;
  const step = s.story.step;
  const play = () => s.dialogue.say(book.dialogues[step.say], () => s.story.finishPerformance(step));
  play(); assert.equal(s.dialogue.line.speaker, undefined);
  input.press('ArrowRight'); input.press('KeyF'); input.press('KeyB');
  assert.equal(input.direction, 0); assert.equal(s.inventory.opened, null); assert.equal(s.travel.riding, false);
  input.press('Enter'); assert.equal(s.dialogue.line.speaker, 'traveller');
  input.press('Enter', true); assert.equal(s.story.index, 0); assert.ok(s.dialogue.line);
  s.dialogue.cancel(); input.press('Enter'); assert.equal(s.story.index, 0);
  play(); input.press('Enter'); input.press('Enter'); input.press('Enter');
  assert.equal(s.story.index, 1); assert.equal(s.dialogue.line, undefined); assert.equal(s.inventory.opened, null);
});

test('configuration errors identify the route, chapter step or dialogue', () => {
  const broken = (edit, message) => {
    const [r, c, b] = structuredClone([basin, treeChapter, book]);
    edit(r, c, b); assert.throws(() => validate(r, c, b), message);
  };
  broken((_r, _c, b) => { delete b.labels['item.wrench']; }, /UI: label item.wrench/);
  broken(r => { r.entities[0].id = r.entities[1].id; }, /dry-basin: entity cycle/);
  broken((_r, c) => { c.steps[3].entity = 'lost'; }, /under-the-tree\[3\]: entity lost/);
  broken((_r, c) => { c.steps[3].wait = 'adopt'; }, /action adopt on cycle/);
  broken((_r, c) => { c.steps[3].entity = 'pup'; }, /action pannier on pup/);
  broken((_r, c) => { c.steps.find(s => s.wait === 'parked').zone = 'missing'; }, /parking zone missing/);
  broken((_r, c) => { c.steps[1].hint = 'missing'; }, /label missing/);
  broken((_r, c) => { c.steps[0] = { say: 'missing' }; }, /dialogue missing/);
  broken((_r, _c, b) => { b.dialogues['example.sign'] = []; }, /example.sign: empty dialogue/);
  broken((_r, _c, b) => { b.dialogues['example.sign'][1].speaker = 'lost'; }, /example.sign: speaker lost/);
});
