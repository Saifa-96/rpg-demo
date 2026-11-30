import type { Route } from '../prefabs.ts';

export const basin: Route = {
  id: 'dry-basin', roadY: 134,
  tiles: ['road', 'road', 'road', 'road', 'gravel', 'gravel', 'road', 'road'],
  props: [
    { image: 'cloud', x: 120, y: 14 }, { image: 'windpump', x: 263, y: 112 },
    { image: 'pullout', x: 478, y: 172 }, { image: 'shade', x: 64, y: 164 },
    { image: 'tree', x: 64, y: 164 }, { image: 'bough', x: 64, y: 164 },
    { image: 'grass', x: 39, y: 165 }, { image: 'grass', x: 221, y: 181 },
    { image: 'grass', x: 598, y: 184 },
  ],
  entities: [
    { id: 'walker', prefab: 'traveller', x: 74, y: 166 },
    { id: 'cycle', prefab: 'touringBike', x: 151, y: 166 },
    { id: 'pup', prefab: 'strayDog', x: 518, y: 169 },
  ],
  zones: { shoulder: [428, 520] },
};
