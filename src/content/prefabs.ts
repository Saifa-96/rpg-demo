export type Action = 'pocket' | 'pannier' | 'mount' | 'dismount';
export type Item = 'kerchief' | 'wrench';
export const prefabs = {
  traveller: { image: 'stand', actions: ['pocket'], items: ['kerchief'] },
  touringBike: { image: 'bike', actions: ['pannier', 'mount', 'dismount'], items: ['wrench'] },
  strayDog: { image: 'dogRest', actions: [], items: [] },
} as const satisfies Record<string, { image: string; actions: readonly Action[]; items: readonly Item[] }>;
export type Entity = { id: string; prefab: keyof typeof prefabs; x: number; y: number };

// Anchors are native pixels measured from the top left; depth 5 is the actor plane.
export const landscape = {
  basin: [0, 0, 0, 0.22], cloud: [0, 0, 1, 0.12], windpump: [14, 45, 1, 0.45],
  road: [0, 0, 2, 1], gravel: [0, 0, 2, 1], pullout: [72, 17, 3, 1],
  shade: [25, 13, 4, 1], tree: [54, 136, 4, 1], bough: [54, 136, 7, 1], grass: [11, 14, 6, 1],
} as const;
export const poses = ['stand', 'stride', 'rest', 'awake', 'wipe', 'satchel', 'clasp', 'sigh', 'ride', 'pedal', 'bike', 'dogRest', 'dogUp', 'bird', 'birdWing', 'drop'] as const;
export type Pose = typeof poses[number];
export type Route = {
  id: string; roadY: number; tiles: ('road' | 'gravel')[];
  props: { image: keyof typeof landscape; x: number; y: number }[];
  entities: Entity[]; zones: Record<string, readonly [number, number]>;
};
export const roadWidth = (route: Route) => route.tiles.length * 96;
