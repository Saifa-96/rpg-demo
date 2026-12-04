import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Raster, roundEven, type Point } from "./raster.ts";

type Catalog = {
  frames: Record<string, { origin: Point; layers: Record<string, string> }>;
  actions: Record<string, { name: string; seq: [string, ...unknown[]][] }>;
};
type Coat = ReadonlyMap<number, number>;
const coats: Record<string, Coat> = {
  "dog-feed": new Map(),
  "stray-feed-umber": new Map([
    [0xf9e9a5, 0xb58b58],
    [0xad944e, 0x775b41],
    [0xd36d45, 0x8b613e],
    [0x915335, 0x745036],
    [0xd53c3a, 0x7c5b3c],
  ]),
  "stray-feed-slate": new Map([
    [0xf9e9a5, 0x969d94],
    [0xad944e, 0x626d6a],
    [0xd36d45, 0x676f6a],
    [0x915335, 0x565c58],
    [0xd53c3a, 0x686f6a],
    [0x5b3711, 0x42433c],
  ]),
};
function recolor(im: Raster, coat: Coat) {
  for (let i = 0; i < im.data.length; i += 4) {
    const rgb = im.data.readUIntBE(i, 3);
    const replacement = coat.get(rgb);
    if (replacement !== undefined) im.data.writeUIntBE(replacement, i, 3);
  }
}
// Inclusive scan lines, with horizontal edges painted on the integer pixel grid.
function polygon(image: Raster, points: Point[], rgb: number) {
  const fill = (rgb * 256 + 255) >>> 0;
  const maxY = Math.max(...points.map((p) => p[1]));
  for (let y = Math.min(...points.map((p) => p[1])); y <= maxY; y++) {
    const intersections: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i],
        [x2, y2] = points[(i + 1) % points.length];
      if (y1 === y2 && y === y1)
        for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) image.set(x, y, fill);
      if (y1 === y2 || y < Math.min(y1, y2) || y > Math.max(y1, y2)) continue;
      const intersection = x1 + ((y - y1) * (x2 - x1)) / (y2 - y1);
      intersections.push(intersection);
      if (y === Math.max(y1, y2) && y !== maxY) intersections.push(intersection);
    }
    intersections.sort((a, b) => a - b);
    for (let i = 1; i < intersections.length; i += 2)
      for (
        let x = Math.floor(intersections[i - 1] + 0.5);
        x <= Math.ceil(intersections[i] - 0.5);
        x++
      )
        image.set(x, y, fill);
  }
}
export function buildRoadside(ref: string, out: string) {
  const folder = (actor: string) => join(ref, actor + ".msprite");
  const catalogs = new Map<string, Catalog>();
  function catalog(actor: string) {
    const cached = catalogs.get(actor);
    if (cached) return cached;
    const result: Catalog = JSON.parse(readFileSync(join(folder(actor), "动作表.json"), "utf8"));
    catalogs.set(actor, result);
    return result;
  }
  function frame(actor: string, id: number | string) {
    const f = catalog(actor).frames[id];
    return { image: Raster.read(join(folder(actor), f.layers[0])), origin: f.origin };
  }
  const anchor: Point = [32, 36];
  function cell(actor: string, id: number | string, w: number, h: number, anchor: Point) {
    const { image, origin } = frame(actor, id),
      result = new Raster(w, h);
    result.paste(image, anchor[0] + origin[0], anchor[1] + origin[1]);
    return result;
  }
  function walk(i: number) {
    const { image, origin } = frame("DogJohn", 8194),
      src = image.clone();
    for (let y = 17; y < 23; y++) for (let x = 19; x < 39; x++) image.set(x, y, 0);
    const [far, near] = [
      [0, 0],
      [-1, 1],
      [-2, 2],
      [0, 0],
      [1, -1],
      [2, -2],
    ][i];
    for (const [left, right, swing] of [
      [19, 23, far],
      [28, 33, near],
      [23, 28, near],
      [33, 38, far],
    ])
      for (let y = 17; y < 23; y++)
        for (let x = left; x < right; x++) {
          const pixel = src.get(x, y);
          if (pixel & 255) image.set(x + roundEven((swing * (y - 16)) / 6), y, pixel);
        }
    const result = new Raster(64, 48);
    result.paste(image, 32 + origin[0], 36 + origin[1]);
    return result;
  }
  function feed(angle: number, coat: Coat, variation: number) {
    const { image, origin } = frame("DogJohn", 8194),
      head = new Raster(image.width, image.height);
    const left = 32 + origin[0],
      top = 36 + origin[1];
    for (const [y, edge] of [
      20, 20, 20, 21, 21, 21, 22, 23, 23, 24, 24, 23, 23, 22, 21, 19, 15,
    ].entries())
      for (let x = 0; x < edge; x++) {
        head.set(x, y, image.get(x, y));
        image.set(x, y, 0);
      }
    const result = new Raster(64, 48);
    result.paste(image, left, top);
    polygon(
      result,
      [
        [18, 15],
        [20, 10],
        [24, 8],
        [28, 11],
        [25, 17],
        [22, 17],
      ].map(([x, y]) => [left + x, top + y]),
      0xad944e,
    );
    const rad = (angle * Math.PI) / 180,
      c = Math.cos(rad),
      s = Math.sin(rad);
    const turned = new Raster(64, 48);
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 64; x++) {
        const dx = x + 0.5 - left - 23,
          dy = y + 0.5 - top - 12;
        turned.set(
          x,
          y,
          head.get(Math.floor(23 + c * dx - s * dy), Math.floor(12 + s * dx + c * dy)),
        );
      }
    result.paste(turned);
    const patches =
      variation === 1
        ? [
            [25, 12],
            [29, 12],
            [30, 13],
            [33, 13],
            [36, 15],
            [35, 16],
          ]
        : [
            [28, 14],
            [30, 14],
            [33, 15],
            [33, 16],
          ];
    if (variation)
      for (const [x, y] of patches)
        if (result.get(left + x, top + y) >>> 8 === 0xf9e9a5) {
          result.set(left + x, top + y, 0xad944eff);
          result.set(left + x + 1, top + y, 0xad944eff);
        }
    recolor(result, coat);
    return result;
  }
  function roadsideBody() {
    const { image } = frame("npc_john", 8993);
    recolor(
      image,
      new Map([
        [0xf55536, 0x576d72],
        [0xf79452, 0x7c8f8b],
        [0x925b22, 0x424f4f],
        [0x849c46, 0x857a5a],
        [0x607a59, 0x63634d],
        [0x596f7a, 0x545865],
      ]),
    );
    const result = new Raster(80, 48);
    result.paste(image, 11, 8);
    function paint(points: Point[], rgb: number) {
      polygon(
        result,
        points.map(([x, y]) => [x + 11, y + 8]),
        rgb,
      );
    }
    paint(
      [
        [25, 21],
        [31, 20],
        [34, 22],
        [32, 26],
        [30, 28],
        [28, 30],
        [25, 33],
        [21, 33],
        [19, 32],
        [20, 30],
        [22, 28],
        [24, 26],
      ],
      0x281913,
    );
    paint(
      [
        [25, 21],
        [31, 21],
        [32, 23],
        [29, 27],
        [26, 29],
        [23, 27],
      ],
      0x576d72,
    );
    paint(
      [
        [26, 21],
        [30, 21],
        [29, 23],
        [26, 26],
        [25, 25],
      ],
      0x7c8f8b,
    );
    paint(
      [
        [23, 27],
        [26, 29],
        [25, 30],
        [22, 29],
      ],
      0x424f4f,
    );
    paint(
      [
        [22, 29],
        [25, 30],
        [23, 32],
        [20, 32],
        [20, 31],
      ],
      0xd16b46,
    );
    paint(
      [
        [22, 29],
        [24, 30],
        [22, 31],
        [20, 31],
      ],
      0xfad589,
    );
    return result;
  }
  mkdirSync(out, { recursive: true });
  const manifest: Record<string, unknown> = {};
  function strip(key: string, cells: Raster[], origin: Point, frameRate: number, source: string) {
    const { width, height } = cells[0],
      image = new Raster(width * cells.length, height);
    for (const [i, f] of cells.entries()) image.paste(f, i * width, 0);
    image.save(join(out, key + ".png"));
    manifest[key] = {
      frameWidth: width,
      frameHeight: height,
      frames: cells.length,
      origin,
      frameRate,
      source,
    };
  }
  for (const [key, actor, action] of [
    ["dog-rest", "DogJohn", "z:sleeping"],
    ["dog-up", "DogJohn", "all:idle"],
    ["sparrow", "Sparrow", "all:fly"],
  ]) {
    const seq = Object.values(catalog(actor).actions).find((a) => a.name === action)?.seq;
    if (!seq?.length) throw new Error(`Missing action ${actor} ${action}`);
    const bird = actor === "Sparrow",
      origin: Point = bird ? [24, 24] : anchor;
    strip(
      key,
      seq.map(([id]) => cell(actor, id, bird ? 48 : 64, 48, origin)),
      origin,
      bird ? 16 : 5,
      `${actor}.msprite ${action}`,
    );
  }
  strip(
    "dog-walk-left",
    Array.from({ length: 6 }, (_, i) => walk(i)),
    anchor,
    6,
    "DogJohn.msprite #8194，上半身原色，短步足端逐帧调整",
  );
  strip(
    "dog-run-right",
    Array.from({ length: 6 }, (_, i) => cell("DogJohn", 8204 + i, 64, 48, anchor).mirror()),
    anchor,
    1000 / 86,
    "DogJohn.msprite all:run，8204–8209，原作每帧86ms，以画布中心水平镜像",
  );
  for (const [variation, [key, coat]] of Object.entries(coats).entries()) {
    const angles = [
      [39, 45, 49, 43],
      [46, 50, 43, 37],
      [34, 41, 47, 40],
    ][variation];
    strip(
      key,
      angles.map((a) => feed(a, coat, variation)),
      anchor,
      5,
      "DogJohn.msprite #8194，原脚位固定，低头动作、毛色与背斑按本分镜适配",
    );
  }
  strip(
    "roadside-body",
    [roadsideBody()],
    [40, 36],
    0,
    "npc_john.msprite E:recline #8993，横卧轮廓，衣色、近侧下垂袖口和手作本场适配",
  );
  writeFileSync(join(out, "clips-source.json"), JSON.stringify(manifest, null, 2) + "\n");
}
