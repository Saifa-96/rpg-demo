import type { Bag } from './inventory.ts';
import type { Route } from '../content/prefabs.ts';

export type StoryEvent = { kind: 'closed'; action: Bag; entity: string } | { kind: 'mounted' | 'rode'; entity: string } | { kind: 'parked'; entity: string; x: number };
export const cues = { wake: 'traveller', glance: 'traveller', sigh: 'traveller', ears: 'strayDog' } as const;
export type Cue = keyof typeof cues;
export type Step = { cue: Cue; entity: string } | { say: string } | {
  hint: string; nearbyHint?: string; entity: string;
  wait: 'pocket' | 'pannier' | 'mounted' | 'rode' | 'parked'; zone?: string;
};
export type Chapter = { id: string; endLabel: string; steps: Step[] };
export class Story {
  private readonly chapter: Chapter;
  private readonly route: Route;
  index = 0;
  constructor(chapter: Chapter, route: Route) { this.chapter = chapter; this.route = route; }
  get step(): Step | undefined { return this.chapter.steps[this.index]; }
  finishPerformance(step: Step) {
    if (this.step === step && ('cue' in step || 'say' in step)) this.index++;
  }
  receive(event?: StoryEvent) {
    const step = this.step;
    if (!event || !step || !('wait' in step) || event.entity !== step.entity) return;
    if (step.wait !== (event.kind === 'closed' ? event.action : event.kind)) return;
    if (step.zone) {
      const [left, right] = this.route.zones[step.zone];
      if (event.kind !== 'parked' || event.x < left || event.x > right) return;
    }
    this.index++;
  }
}
