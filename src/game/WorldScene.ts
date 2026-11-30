import Phaser from 'phaser';
import { landscape, poses, prefabs, type Pose } from '../content/prefabs.ts';
import { treeCues } from '../content/chapters/treeCues.ts';
import type { Step } from '../features/story.ts';
import { Controls, type Session } from './session.ts';

export const view = { width: 320, height: 186 };
export class WorldScene extends Phaser.Scene {
  readonly session: Session;
  readonly controls: Controls;
  private actors = new Map<string, Phaser.GameObjects.Image>();
  private ambient?: Phaser.Sound.BaseSound;
  private performing?: Step;
  private pose?: Pose;
  private distance = 0;
  private lastClick = -1;
  constructor(session: Session) { super('world'); this.session = session; this.controls = new Controls(session); }
  preload() {
    for (const key of Object.keys(landscape)) this.load.image(key, `assets/environment/act1/${key}.png`);
    for (const key of poses) this.load.image(key, `assets/placeholders/${key}.png`);
    for (const key of ['leaves', 'wings', 'stomach', 'breath', 'chain']) this.load.audio(key, `assets/placeholders/${key}.wav`);
  }
  create() {
    const { route, travel } = this.session;
    const place = (key: keyof typeof landscape, x: number, y: number) => {
      const [ax, ay, depth, scroll] = landscape[key];
      this.add.image(x - ax, y - ay, key).setOrigin(0).setDepth(depth).setScrollFactor(scroll, 1);
    };
    for (let x = 0; x < travel.width; x += 320) place('basin', x, 0);
    route.tiles.forEach((tile, i) => place(tile, i * 96, route.roadY));
    route.props.forEach(p => place(p.image, p.x, p.y));
    for (const e of route.entities) {
      const image = this.session.alertDogs.has(e.id) ? 'dogUp' : prefabs[e.prefab].image;
      this.actors.set(e.id, this.add.image(e.x, e.y, image).setOrigin(.5, 1).setDepth(e.prefab === 'traveller' ? 5.2 : 5));
    }
    this.cameras.main.setBounds(0, 0, travel.width, view.height).setRoundPixels(true);
    this.scene.launch('ui', this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.stop('ui');
      this.controls.held.clear(); this.session.inventory.close(); this.session.dialogue.cancel();
      this.ambient?.destroy(); this.ambient = undefined;
      for (const key of ['wings', 'stomach', 'breath', 'chain']) this.sound.stopByKey(key);
      this.actors.clear(); this.performing = undefined; this.pose = undefined; this.lastClick = -1;
    });
  }
  private perform(step: Exclude<Step, { wait: string }>) {
    this.performing = step;
    this.controls.held.clear();
    const done = () => { this.pose = undefined; this.session.story.finishPerformance(step); this.performing = undefined; };
    if ('say' in step) { this.session.dialogue.say(this.session.text.dialogues[step.say], done); return; }
    const actor = this.actors.get(step.entity)!;
    const { travel } = this.session;
    let bird: Phaser.GameObjects.Image;
    treeCues[step.cue]({
      after: (ms, fn) => { this.time.delayedCall(ms, fn); },
      pose: key => { this.pose = key; }, sound: key => { this.sound.play(key); },
      faceBike: () => { travel.facing = Math.sign(travel.bike.x - travel.player.x) || travel.facing; },
      bird: flight => {
        if (!flight) { bird = this.add.image(actor.x - 3, actor.y - 67, 'bird').setDepth(8); return; }
        this.tweens.add({ targets: bird, x: bird.x + 86, y: bird.y - 55, duration: 660,
          onUpdate: () => bird.setTexture(Math.floor(this.time.now / 80) % 2 ? 'bird' : 'birdWing'), onComplete: () => bird.destroy() });
      },
      drop: () => {
        const drop = this.add.image(actor.x - 2, actor.y - 64, 'drop').setDepth(8);
        this.tweens.add({ targets: drop, y: actor.y - 15, duration: 340, ease: 'Quad.easeIn', onComplete: () => drop.destroy() });
      },
      alertDog: () => { this.session.alertDogs.add(step.entity); actor.setTexture('dogUp').setFlipX(travel.player.x < actor.x); },
    }, done);
  }
  update(_time: number, delta: number) {
    const s = this.session, t = s.travel;
    if (s.started && !this.ambient) { this.ambient = this.sound.add('leaves', { loop: true, volume: .7 }); this.ambient.play(); }
    const step = s.story.step;
    if (s.started && step && !('wait' in step) && !this.performing) this.perform(step);
    const moved = t.move(this.controls.direction, Math.min(delta, 64) / 1000);
    this.distance += moved;
    const phase = Math.floor(this.distance / (t.riding ? 7 : 4));
    if (moved && t.riding) {
      s.story.receive({ kind: 'rode', entity: t.bike.id });
      if (phase !== this.lastClick) { this.sound.play('chain', { volume: .35 }); this.lastClick = phase; }
    } else this.lastClick = -1;
    const actor = this.actors.get(t.player.id)!, bike = this.actors.get(t.bike.id)!;
    const pose = this.pose ?? (!s.started ? 'rest' : t.riding ? (moved && phase % 2 ? 'pedal' : 'ride') :
      s.inventory.opened === 'pocket' ? 'satchel' : s.inventory.opened === 'pannier' ? 'clasp' : moved && phase % 2 ? 'stride' : 'stand');
    actor.setPosition(Math.round(t.player.x), t.riding ? t.bike.y : t.player.y).setTexture(pose).setFlipX(t.facing < 0);
    bike.setPosition(Math.round(t.bike.x), t.bike.y).setFlipX(t.bikeFacing < 0);
    this.cameras.main.setScroll(Math.round(Phaser.Math.Clamp(t.player.x - 105, 0, Math.max(0, t.width - view.width))), 0);
  }
}
