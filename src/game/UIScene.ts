import Phaser from 'phaser';
import { view, type WorldScene } from './WorldScene.ts';

const el = (id: string) => document.getElementById(id)!;
function text(id: string, value: string) { const node = el(id); if (node.textContent !== value) node.textContent = value; }
export class UIScene extends Phaser.Scene {
  private world!: WorldScene;
  constructor() { super('ui'); }
  create(world: WorldScene) {
    this.world = world;
    const keyboard = this.input.keyboard!, controls = world.controls;
    const keys = [13, 27, 37, 39, 66, 69, 70];
    const down = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.metaKey && !e.altKey) controls.press(e.code, e.repeat); };
    const up = (e: KeyboardEvent) => controls.held.delete(e.code);
    const clear = () => controls.held.clear();
    const confirm = () => { controls.press('Enter'); this.update(); };
    keyboard.addCapture(keys).on('keydown', down).on('keyup', up);
    window.addEventListener('blur', clear);
    const button = el('confirm');
    const buttonKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      e.stopPropagation(); // The focused button confirms via its native click, not Phaser.
      if (e.repeat) e.preventDefault();
    };
    button.addEventListener('keydown', buttonKey);
    button.addEventListener('click', confirm);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard.off('keydown', down).off('keyup', up).removeCapture(keys);
      window.removeEventListener('blur', clear);
      button.removeEventListener('keydown', buttonKey); button.removeEventListener('click', confirm);
      clear(); el('panel').hidden = true; el('pin').hidden = true; text('hint', ''); text('actions', '');
    });
    this.update();
  }
  update() {
    const s = this.world.session, labels = s.text.labels, bag = s.inventory.opened, line = s.dialogue.line;
    const modal = !s.started || !!bag || !!line;
    const panel = el('panel');
    if (modal) {
      text('heading', !s.started ? labels.title : bag ? labels[`bag.${bag}`] : line?.speaker ? s.text.speakers[line.speaker] : '');
      text('body', bag ? s.inventory.contents[bag].map(item => labels[`item.${item}`]).join(' · ') : line?.text ?? '');
      text('note', bag ? labels[`bag.${bag}.note`] : '');
      text('confirm', !s.started ? labels.start : bag ? labels.close : labels.next);
      panel.dataset.kind = bag ?? 'story';
      if (panel.hidden) { panel.hidden = false; el('confirm').focus({ preventScroll: true }); }
    } else if (!panel.hidden) { panel.hidden = true; el('world').focus({ preventScroll: true }); }
    const step = s.story.step, actions = s.controllable ? s.interaction.available().map(a => a.action) : [];
    const nearby = step && 'wait' in step && step.nearbyHint && actions.includes('pannier');
    const remount = step && 'wait' in step && !s.travel.riding && (step.wait === 'rode' || step.wait === 'parked');
    const hint = !s.controllable ? '' : !step ? labels[s.chapter.endLabel] : remount ? labels.remount :
      'hint' in step ? labels[nearby ? step.nearbyHint! : step.hint] : '';
    text('hint', hint);
    text('actions', s.controllable ? [labels.move, ...actions.map(a => labels[a])].join('　/　') : '');
    const pin = el('pin');
    const saddle = step && 'wait' in step && step.wait === 'mounted' && actions.includes('mount');
    pin.hidden = !(s.controllable && (nearby || saddle));
    if (!pin.hidden) {
      const bike = s.travel.bike;
      text('pin', hint);
      pin.style.left = `${(bike.x - this.world.cameras.main.scrollX - (saddle ? 5 : 13) * s.travel.bikeFacing) / view.width * 100}%`;
      pin.style.top = `${(bike.y - (saddle ? 19 : 13)) / view.height * 100}%`;
    }
  }
}
