import { prefabs, type Action, type Route } from '../content/prefabs.ts';
import type { Inventory } from './inventory.ts';
import type { Travel } from './travel.ts';
import type { StoryEvent } from './story.ts';

export class Interaction {
  private readonly actions;
  readonly travel: Travel;
  readonly inventory: Inventory;
  constructor(route: Route, travel: Travel, inventory: Inventory) {
    this.travel = travel;
    this.inventory = inventory;
    this.actions = route.entities.flatMap(entity => prefabs[entity.prefab].actions.map(action => ({ entity: entity.id, action })));
  }
  available() {
    const { travel, inventory } = this;
    return this.actions.filter(({ action }) => {
      if (inventory.opened) return false;
      switch (action) {
        case 'pocket': case 'pannier': return inventory.canOpen(action, travel);
        case 'mount': return !travel.riding && travel.besideBike;
        case 'dismount': return travel.riding;
      }
    });
  }
  execute(action: Action): StoryEvent | undefined {
    const target = this.available().find(a => a.action === action);
    if (!target) return;
    const { entity } = target;
    if (action === 'pocket' || action === 'pannier') this.inventory.open(action, this.travel);
    if (action === 'mount' && this.travel.mount()) return { kind: 'mounted', entity };
    if (action === 'dismount' && this.travel.dismount()) return { kind: 'parked', entity, x: this.travel.bike.x };
  }
  close(): StoryEvent | undefined {
    const action = this.inventory.close();
    if (action) return { kind: 'closed', action, entity: action === 'pocket' ? this.travel.player.id : this.travel.bike.id };
  }
}
