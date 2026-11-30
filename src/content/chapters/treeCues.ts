import type { Cue } from '../../features/story.ts';
import type { Pose } from '../prefabs.ts';

export interface Stage {
  after(ms: number, fn: () => void): void;
  pose(key: Pose): void;
  faceBike(): void;
  bird(showFlight: boolean): void;
  drop(): void;
  sound(key: 'wings' | 'stomach' | 'breath'): void;
  alertDog(): void;
}
export const treeCues: Record<Cue, (stage: Stage, done: () => void) => void> = {
  wake(s, done) {
    s.pose('rest'); s.bird(false);
    s.after(640, () => s.drop());
    s.after(985, () => s.pose('awake'));
    s.after(1170, () => { s.sound('wings'); s.bird(true); });
    s.after(1540, () => s.pose('wipe'));
    s.after(2150, () => { s.sound('stomach'); s.pose('satchel'); });
    s.after(2870, done);
  },
  glance(s, done) { s.faceBike(); s.pose('stand'); s.after(260, done); },
  sigh(s, done) {
    s.faceBike(); s.pose('clasp');
    s.after(530, () => { s.pose('sigh'); s.sound('breath'); });
    s.after(1190, done);
  },
  ears(s, done) { s.after(260, () => s.alertDog()); s.after(740, done); },
};
