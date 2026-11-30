import type { Route } from '../content/prefabs.ts';
import { validate } from '../content/validate.ts';
import { Dialogue, type TextBook } from '../features/dialogue.ts';
import { Inventory } from '../features/inventory.ts';
import { Interaction } from '../features/interaction.ts';
import { Story, type Chapter } from '../features/story.ts';
import { Travel } from '../features/travel.ts';

export class Session {
  readonly inventory = new Inventory();
  readonly dialogue = new Dialogue();
  readonly travel;
  readonly interaction;
  readonly story;
  readonly route: Route;
  readonly chapter: Chapter;
  readonly text: TextBook;
  readonly alertDogs = new Set<string>();
  started = false;
  constructor(route: Route, chapter: Chapter, text: TextBook) {
    validate(route, chapter, text);
    this.route = route; this.chapter = chapter; this.text = text;
    this.story = new Story(chapter, route);
    this.travel = new Travel(route);
    this.interaction = new Interaction(route, this.travel, this.inventory);
  }
  get controllable() {
    const step = this.story.step;
    return this.started && !this.inventory.opened && !this.dialogue.line && (!step || 'wait' in step);
  }
}

// One input owner. A key that closes a modal never gets a second dispatch to the world.
export class Controls {
  readonly held = new Set<string>();
  readonly session: Session;
  constructor(session: Session) { this.session = session; }
  press(code: string, repeat = false) {
    if (repeat) return;
    const s = this.session;
    if (!s.started) { if (code === 'Enter') s.started = true; return; }
    if (s.dialogue.line) { if (code === 'Enter') s.dialogue.confirm(); return; }
    if (s.inventory.opened) {
      if (code === 'Escape' || code === 'Enter' || code === (s.inventory.opened === 'pocket' ? 'KeyB' : 'KeyE')) s.story.receive(s.interaction.close());
      return;
    }
    if (!s.controllable) return;
    if (code === 'ArrowLeft' || code === 'ArrowRight') this.held.add(code);
    const action = code === 'KeyB' ? 'pocket' : code === 'KeyE' ? 'pannier' : code === 'KeyF' ? (s.travel.riding ? 'dismount' : 'mount') : undefined;
    if (action) {
      s.story.receive(s.interaction.execute(action));
      if (!s.controllable || action === 'mount' || action === 'dismount') this.held.clear();
    }
  }
  get direction() { return this.session.controllable ? Number(this.held.has('ArrowRight')) - Number(this.held.has('ArrowLeft')) : 0; }
}
