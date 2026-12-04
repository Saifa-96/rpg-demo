import { Raster, roundEven, type Point } from "./raster.ts";
import { SeededRandom } from "./random.ts";
export { Raster } from "./raster.ts";

export const width = 4080,
  start = 880;
const forest = "deck/env/Dungeon/DungeonForest.decks.psd/";
const sand = "deck/env/Greenberg/GreenbergTown.decks.psd/SandGround5";
export interface Prop {
  name: string;
  art: Raster;
  corner: Point;
  root: Point;
  radius: number;
}
export interface LayoutSource {
  left: number;
  top: number;
  deck: (path: string) => Raster;
}

function merge(parts: readonly [Raster, number, number][]) {
  const left = Math.min(...parts.map((p) => p[1])),
    top = Math.min(...parts.map((p) => p[2]));
  const image = new Raster(
    Math.max(...parts.map(([im, x]) => x + im.width)) - left,
    Math.max(...parts.map(([im, , y]) => y + im.height)) - top,
  );
  for (const [part, x, y] of parts) image.paste(part, x - left, y - top);
  return image;
}

const stands = [
  [928, 1115, 38, 151, 9],
  [1168, 1380, 25, 106, 7],
  [1470, 1588, 47, 143, 6],
  [1745, 1972, 33, 152, 11],
  [2048, 2210, 50, 124, 7],
  [2310, 2485, 30, 143, 9],
  [2570, 2695, 18, 102, 5],
  [2848, 2985, 38, 114, 5],
  [3078, 3375, 40, 148, 12],
  [3535, 3685, 22, 124, 7],
  [3790, 4070, 35, 147, 12],
];
const lowerStands = [
  [948, 1140, 4],
  [1305, 1424, 3],
  [1810, 1970, 5],
  [2190, 2370, 4],
  [2450, 2550, 3],
  [2940, 3060, 4],
  [3340, 3500, 4],
  [3670, 3800, 3],
  [3900, 4060, 4],
];
const landmarks: [string, number, number][] = [
  ["LogA", 1066, 184],
  ["StoneB.C", 1114, 183],
  ["SignBusStop", 1405, 172],
  ["Barrel", 1445, 168],
  ["StoneD.E", 1857, 135],
  ["LogB", 2046, 176],
  ["SignHost", 2235, 162],
  ["StoneD.C", 2488, 177],
  ["StoneA.D", 2546, 169],
  ["StoneD.E", 3013, 141],
  ["LogA", 3197, 167],
  ["IronTower", 3433, 159],
  ["Barrel", 3453, 158],
  ["StoneD.B", 3481, 163],
  ["LogC", 3716, 180],
  ["LogB", 1201, 313],
  ["StoneD.C", 1510, 310],
  ["StoneC.C", 1768, 307],
  ["StoneA.F", 2076, 324],
  ["LogA", 2285, 334],
  ["StoneD.E", 2570, 348],
  ["StoneD.B", 2937, 307],
  ["LogB", 3235, 328],
  ["StoneA.F", 3648, 305],
  ["Bush.A", 1170, 175],
  ["Bush.B", 1814, 167],
  ["Bush.B", 2481, 179],
  ["Bush.A", 3185, 179],
  ["Bush.B", 3889, 177],
];
export function roadProps(src: LayoutSource, original: readonly Prop[]) {
  const rng = new SeededRandom(7210),
    props: Prop[] = [];
  const [pine, spruce, dry] = ["GreenBlue", "Green_", "DryYellow"].map((kind) =>
    original.filter(
      (p) => p.name.startsWith("OB_Tree_" + kind) && p.art.height > 90 && p.art.height < 125,
    ),
  );
  function tree(template: Prop, x: number, y: number) {
    const root: Point = [src.left + x, src.top + y];
    props.push({
      ...template,
      root,
      corner: [
        root[0] + template.corner[0] - template.root[0],
        root[1] + template.corner[1] - template.root[1],
      ],
    });
  }
  for (const [i, [left, right, far, near, count]] of stands.entries()) {
    const row = Math.ceil(count / 2);
    for (const depth of [far, near])
      for (let j = 0; j < row; j++) {
        const x = roundEven(left + ((right - left) * j) / (row - 1)) + rng.int(-14, 14),
          y = depth + rng.int(-13, 13);
        const group = i >= 5 && i <= 7 && rng.next() < 0.55 ? dry : rng.pick([spruce, pine, pine]);
        tree(rng.pick(group), x, y);
      }
  }
  for (const [left, right, count] of lowerStands)
    for (let i = 0; i < count; i++) {
      const x = roundEven(left + ((right - left) * i) / (count - 1)) + rng.int(-15, 15);
      tree(rng.pick(i % 3 ? pine : spruce), x, rng.int(366, 403));
    }
  function place(name: string, art: Raster, x: number, y: number) {
    const root: Point = [src.left + x, src.top + y];
    props.push({
      name,
      art,
      root,
      radius: 0,
      corner: [root[0] - Math.floor(art.width / 2), root[1] - art.height + 1],
    });
  }
  const post = src.deck(forest + "FenceWood.B");
  for (const [name, x, y] of landmarks) {
    let art = src.deck(forest + name);
    if (name === "SignHost")
      art = merge([
        [post, Math.floor((art.width - post.width) / 2), art.height - 11],
        [art, 0, 0],
      ]);
    place(name, art, x, y);
  }
  place(
    "FenceWood.HunterHut",
    merge([
      [post, 0, 2],
      [src.deck(forest + "FenceWood.Span"), 9, 5],
      [post, 69, 2],
      [src.deck(forest + "FenceWood.Span_Break").mirror(), 78, 6],
    ]),
    1655,
    273,
  );
  return props;
}

export function groundCover(
  src: LayoutSource,
  ground: Raster,
  paths: Readonly<Record<string, string>>,
) {
  const rng = new SeededRandom(31871);
  const grass = [
    "GrassLi",
    "GrassTexture1",
    "GrassTexture2",
    "GrassTexture3",
    "Ground01.D",
    "Ground01.H",
    "Ground02.B",
    "Ground02.G",
  ];
  const tile = (names: string[]) => src.deck(paths[rng.pick(names)]);
  for (const band of [0, 1]) {
    let x = start;
    while (x < width) {
      const span = rng.int(58, 146),
        center = band === 0 ? rng.int(12, 157) : rng.int(297, 385),
        count = rng.int(14, 30);
      for (let i = 0; i < count; i++) {
        const art = tile(grass),
          left = x + rng.int(0, span),
          y = center + rng.int(-28, 28);
        if (left > 2640 && left < 2950 && y + art.height > 154 && y < 207) continue;
        if (y + art.height <= 201 || y >= 264) ground.paste(art, left, y);
      }
      x += span + rng.int(3, 42);
    }
  }
  for (let x = 902; x < width - 25; x += 59) {
    const left = x + rng.int(-16, 16),
      north = rng.next() < 0.52;
    if (left > 2610 && left < 2930 && north) continue;
    const art = tile(grass);
    ground.paste(art, left, north ? 204 - art.height - rng.int(0, 11) : 260 + rng.int(0, 13));
  }
  for (let x = 906; x < width - 30; x += 138) {
    const offset = rng.pick([-8, 0, 22, 32]);
    ground.paste(src.deck(sand), x + rng.int(-20, 28), 204 + offset);
  }
  for (let x = 893; x < 1220; x += 12) {
    const art = tile(["Pebble.A", "Pebble.C", "Pebble.E"]);
    if (x < 993 || rng.next() < (1220 - x) / 360) ground.paste(art, x, 204 + rng.int(8, 43));
  }
}

/** Add the extension's projected shadows to an existing 8-bit ground shadow mask. */
export function surfaceShadows(
  src: Pick<LayoutSource, "left" | "top">,
  props: readonly Prop[],
  base: Uint8Array,
  w: number,
  h: number,
) {
  if (base.length !== w * h) throw new Error("Wrong base shadow dimensions");
  let mask = new Uint8Array(w * h);
  for (const { name, art, corner, root } of props) {
    if (root[0] - src.left < start || name.startsWith("OB_Tree")) continue;
    for (let row = 0; row < art.height; row++) {
      const above = Math.max(0, root[1] - corner[1] - row);
      const left = corner[0] - src.left + roundEven(0.48 * above),
        y = root[1] - src.top + roundEven(0.49 * above);
      if (y < 0 || y >= h) continue;
      for (let x = Math.max(0, -left); x < Math.min(art.width, w - left); x++) {
        const a = art.get(x, row) & 255,
          i = y * w + left + x;
        mask[i] = Math.round((135 * a + mask[i] * (255 - a)) / 255);
      }
    }
  }
  // Three extended box passes per axis approximate the authored 0.85-pixel Gaussian.
  // At this radius the kernel spans exactly three samples.
  const variance = 0.85 ** 2 / 3,
    radius = variance / (2 * (1 - variance));
  const centerWeight = Math.floor(2 ** 24 / (1 + 2 * radius)),
    edgeWeight = Math.floor((2 ** 24 - centerWeight) / 2);
  for (const horizontal of [true, false])
    for (let pass = 0; pass < 3; pass++) {
      const blurred = new Uint8Array(mask.length);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x,
            prev = horizontal ? i - Number(x > 0) : i - w * Number(y > 0),
            next = horizontal ? i + Number(x + 1 < w) : i + w * Number(y + 1 < h);
          blurred[i] = Math.floor(
            (mask[i] * centerWeight + (mask[prev] + mask[next]) * edgeWeight + 2 ** 23) / 2 ** 24,
          );
        }
      mask = blurred;
    }
  return mask.map((v, i) => Math.max(v, base[i]));
}
