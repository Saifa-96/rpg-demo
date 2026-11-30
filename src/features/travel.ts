import { roadWidth, type Route } from '../content/prefabs.ts';

export class Travel {
  readonly player;
  readonly bike;
  readonly width;
  riding = false;
  facing = 1;
  bikeFacing = 1;
  constructor(route: Route) {
    this.player = { ...route.entities.find(e => e.prefab === 'traveller')! };
    this.bike = { ...route.entities.find(e => e.prefab === 'touringBike')!, routeId: route.id };
    this.width = roadWidth(route);
  }
  get besideBike() { return Math.abs(this.player.x - this.bike.x) <= 20; }
  mount() {
    if (this.riding || !this.besideBike) return false;
    this.riding = true;
    this.player.x = this.bike.x;
    this.facing = this.bikeFacing;
    return true;
  }
  dismount() {
    if (!this.riding) return false;
    this.riding = false;
    this.player.x = this.clamp(this.bike.x - 13 * this.bikeFacing);
    return true;
  }
  private clamp(x: number) { return Math.min(this.width - 16, Math.max(16, x)); }
  move(direction: number, seconds: number) {
    const x = this.clamp(this.player.x + direction * seconds * (this.riding ? 82 : 35));
    const distance = x - this.player.x;
    if (!distance) return 0;
    this.facing = Math.sign(distance);
    this.player.x = x;
    if (this.riding) { this.bike.x = x; this.bikeFacing = this.facing; }
    return Math.abs(distance);
  }
}
