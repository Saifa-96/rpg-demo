import { prefabs, type Item } from '../content/prefabs.ts';
import type { Travel } from './travel.ts';

export type Bag = 'pocket' | 'pannier';
export class Inventory {
  readonly contents: Record<Bag, Item[]> = { pocket: [...prefabs.traveller.items], pannier: [...prefabs.touringBike.items] };
  opened: Bag | null = null;
  canOpen(bag: Bag, travel: Travel) {
    return !this.opened && (bag === 'pocket' || (!travel.riding && travel.besideBike));
  }
  open(bag: Bag, travel: Travel) {
    if (!this.canOpen(bag, travel)) return false;
    this.opened = bag;
    return true;
  }
  store(bag: Bag, item: Item) {
    if (this.opened !== bag || (bag === 'pocket' && item === 'wrench')) return false;
    this.contents[bag].push(item);
    return true;
  }
  close() { const bag = this.opened; this.opened = null; return bag; }
}
