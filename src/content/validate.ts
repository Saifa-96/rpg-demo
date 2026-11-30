import { landscape, prefabs, roadWidth, type Action, type Route } from './prefabs.ts';
import { cues, type Chapter } from '../features/story.ts';
import type { TextBook } from '../features/dialogue.ts';

export function validate(route: Route, chapter: Chapter, text: TextBook) {
  const fail = (where: string, why: string): never => { throw new Error(`${where}: ${why}`); };
  const uiLabels = ['title', 'reel', 'start', 'loading', 'world', 'move', 'remount', 'close', 'next', 'bag.pocket', 'bag.pannier', 'bag.pocket.note', 'bag.pannier.note',
    ...Object.values(prefabs).flatMap(p => [...p.actions, ...p.items.map(item => `item.${item}`)])];
  for (const id of uiLabels) if (!text.labels[id]?.trim()) fail('UI', `label ${id}`);
  for (const [id, lines] of Object.entries(text.dialogues)) {
    if (!lines.length) fail(id, 'empty dialogue');
    for (const line of lines) {
      if (!line.text.trim()) fail(id, 'empty line');
      if (line.speaker && !Object.hasOwn(text.speakers, line.speaker)) fail(id, `speaker ${line.speaker}`);
    }
  }
  if (!Object.hasOwn(text.labels, chapter.endLabel)) fail(chapter.id, `label ${chapter.endLabel}`);
  const width = roadWidth(route);
  if (!width || route.tiles.some(t => t !== 'road' && t !== 'gravel')) fail(route.id, 'invalid tiles');
  for (const prop of route.props) if (!Object.hasOwn(landscape, prop.image)) fail(route.id, `prop ${prop.image}`);
  const ids = new Set<string>();
  for (const e of route.entities) {
    if (ids.has(e.id) || !Object.hasOwn(prefabs, e.prefab) || !Number.isFinite(e.x) || e.x < 0 || e.x > width || !Number.isFinite(e.y)) fail(route.id, `entity ${e.id}`);
    ids.add(e.id);
  }
  for (const role of ['traveller', 'touringBike']) if (route.entities.filter(e => e.prefab === role).length !== 1) fail(route.id, `expected one ${role}`);
  for (const [id, [a, b]] of Object.entries(route.zones)) if (!(a >= 0 && a <= b && b <= width)) fail(route.id, `zone ${id}`);
  for (const [i, step] of chapter.steps.entries()) {
    const where = `${chapter.id}[${i}]`;
    if ('say' in step) { if (!Object.hasOwn(text.dialogues, step.say)) fail(where, `dialogue ${step.say}`); continue; }
    const e = route.entities.find(e => e.id === step.entity) ?? fail(where, `entity ${step.entity}`);
    if ('cue' in step) { if (cues[step.cue] !== e.prefab) fail(where, `cue ${step.cue} on ${e.id}`); continue; }
    for (const id of [step.hint, ...(step.nearbyHint ? [step.nearbyHint] : [])]) if (!Object.hasOwn(text.labels, id)) fail(where, `label ${id}`);
    const action = { pocket: 'pocket', pannier: 'pannier', mounted: 'mount', rode: 'mount', parked: 'dismount' } as const;
    if (!(prefabs[e.prefab].actions as readonly Action[]).includes(action[step.wait])) fail(where, `action ${step.wait} on ${e.id}`);
    if ((step.wait === 'parked' || step.zone !== undefined) && (step.wait !== 'parked' || !Object.hasOwn(route.zones, step.zone ?? ''))) fail(where, `parking zone ${step.zone}`);
  }
}
