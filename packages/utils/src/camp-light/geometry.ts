import daylight from "../../../../art/scenes/forest/camp/daylight.json" with { type: "json" };
import type { Raster } from "../raster.ts";

/** Local coordinates: x across the road, h height, z ground depth. Both h and z
 * are expressed in projected pixels. The game camera maps (x,h,z) to (x,z-h). */
export type Vertex = readonly [number, number, number];
export type Surface = Vertex[];
export interface Model {
  name: string;
  surface: Surface;
  x: number;
  y: number;
  lift?: number;
  moving?: boolean;
}
export const { sun, castFrame, maxGroundAlpha } = daylight;
export const verticalScale = Math.SQRT2;

function quad(out: Surface, a: Vertex, b: Vertex, c: Vertex, d: Vertex) {
  out.push(a, b, c, a, c, d);
}

export function box(
  out: Surface,
  left: number,
  right: number,
  bottom: number,
  top: number,
  back: number,
  front: number,
) {
  const a: Vertex = [left, bottom, back],
    b: Vertex = [right, bottom, back],
    c: Vertex = [right, bottom, front],
    d: Vertex = [left, bottom, front],
    e: Vertex = [left, top, back],
    f: Vertex = [right, top, back],
    g: Vertex = [right, top, front],
    h: Vertex = [left, top, front];
  quad(out, a, b, c, d);
  quad(out, e, h, g, f);
  quad(out, a, e, f, b);
  quad(out, b, f, g, c);
  quad(out, c, g, h, d);
  quad(out, d, h, e, a);
}

/** Elliptical sections are also used for the large tree's off-camera fork and
 * crown. The source artwork ends at an open trunk above the northern crop. */
function rings(out: Surface, sections: Vertex[], radii: number[], depth: number, sides = 14) {
  const ring = (k: number, i: number): Vertex => {
    const a = (i * Math.PI * 2) / sides,
      [x, h, z] = sections[k];
    const r = radii[k] * (0.95 + 0.05 * Math.cos(5 * a + k));
    return [x + r * Math.cos(a), h, z + r * depth * Math.sin(a)];
  };
  for (let k = 1; k < sections.length; k++)
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      quad(out, ring(k - 1, j), ring(k - 1, i), ring(k, i), ring(k, j));
    }
}
function tallTree(im: Raster, ay: number): Surface {
  const out: Surface = [];
  const tips = relief(im.crop(0, 69, 54, 92), 54, 80, 5, 2);
  rings(
    out,
    [
      [0, 0, 0],
      [1, 12, 0],
      [1, 103, 0],
      [-1, 198, 0],
      [0, ay, 0],
      [5, ay + 19, 0],
      [12, ay + 48, -2],
    ],
    [29, 27, 24, 25, 25, 15, 0.2],
    0.72,
  );
  for (const [x, h, z, r] of [
    [-43, 167, 0, 28],
    [47, 146, 3, 25],
    [-27, ay + 20, -4, 32],
    [28, ay + 29, 8, 31],
    [4, ay + 49, -8, 36],
  ]) {
    rings(
      out,
      [
        [0, h - 26, 0],
        [x * 0.58, h - 9, z * 0.6],
        [x, h, z],
      ],
      [7, 5, 1],
      0.8,
    );
    // Rotate reliefs of the visible branch tips around the limb. This keeps the
    // actual needle outline and gaps when the sun sees the canopy from behind.
    for (let spray = 0; spray < 5; spray++) {
      const angle = (spray * Math.PI * 2) / 5 + 0.02 * h;
      for (const [u, v, d] of tips) {
        const radial = -u * (r / 54);
        out.push([
          x + radial * Math.cos(angle) - d * Math.sin(angle),
          h - 7 + v * 0.47,
          z + radial * Math.sin(angle) * 0.7 + d * Math.cos(angle),
        ]);
      }
    }
  }
  // The standing trunk has a visible bare base; low broken boughs follow its original silhouette.
  return out;
}
function truck(im: Raster, ax: number, ay: number): Surface {
  const out: Surface = [];
  box(out, -53, 59, 6, 14, -15, 10);
  box(out, -49, -6, 12, 25, -17, 7);
  box(out, -32, -8, 24, 39, -14, 5);
  box(out, -7, 60, 12, 20, -19, 10);
  // Preserve the torn top outline of the cargo body, repeated on the far side.
  const cargo = relief(im.crop(53, 0, im.width - 53, 34), ax - 53, ay, 2);
  for (const [x, h, z] of cargo) out.push([x, h, z + 7]);
  for (const [x, h, z] of cargo) out.push([x, h, z - 15]);
  box(out, -3, 55, 18, 29, -15, 7);
  for (const x of [-35, 18, 38])
    for (const z of [-15, 9]) {
      const wheel: Surface = [];
      rings(
        wheel,
        [
          [0, 0, 0],
          [0, 5, 0],
        ],
        [8, 8],
        1,
        16,
      );
      for (const [u, v, d] of wheel) out.push([x + u, Math.max(0.1, 7 + d), z + v]);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8,
          b = ((i + 1) * Math.PI) / 8;
        out.push(
          [x, 7, z + 5],
          [x + 8 * Math.cos(a), 7 + 7 * Math.sin(a), z + 5],
          [x + 8 * Math.cos(b), 7 + 7 * Math.sin(b), z + 5],
        );
      }
    }
  return out;
}

function pine(im: Raster, ax: number, ay: number): Surface {
  const out: Surface = [];
  const sides = 18;
  let last: Vertex[] | undefined;
  for (let row = 0; row <= ay; row += 2) {
    let l = im.width,
      r = -1;
    for (let x = 0; x < im.width; x++)
      if ((im.get(x, row) & 255) >= 128) {
        l = Math.min(l, x);
        r = x;
      }
    if (r < l) continue;
    const radius = (r - l + 1) / 2,
      centre = (l + r) / 2 - ax;
    const ring: Vertex[] = [];
    for (let i = 0; i < sides; i++) {
      const angle = (i * 2 * Math.PI) / sides;
      // Successive boughs narrow, flare and droop. Keep the width sampled from the sprite.
      const bough = (1 - Math.cos(angle * 6 + 0.09 * row)) * 0.5;
      const radial = radius * (1 - 0.19 * bough);
      ring.push([
        centre + radial * Math.cos(angle),
        Math.max(0, ay - row - 1.2 * bough),
        radial * 0.64 * Math.sin(angle),
      ]);
    }
    if (last)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        quad(out, last[i], last[j], ring[j], ring[i]);
      }
    else
      for (let i = 0; i < sides; i++)
        out.push([centre, ay - row + 1, 0], ring[(i + 1) % sides], ring[i]);
    last = ring;
  }
  box(out, -2.5, 2.5, 0, Math.min(ay, 15), -2, 2);
  return out;
}

/** Closed, variable-depth bands preserve holes between spokes, legs, truss members
 * and fence rails. No sprite colour or alpha is used when rendering the model. */
export function relief(im: Raster, ax: number, ay: number, thickness: number, step = 1): Surface {
  const out: Surface = [];
  for (let y = 0; y < im.height; y += step) {
    let left = -1;
    for (let x = 0; x <= im.width; x++) {
      const filled = x < im.width && (im.get(x, y) & 255) >= 128;
      if (filled && left === -1) left = x;
      if (filled || left === -1) continue;
      const depth = Math.min(thickness, Math.max(0.65, (x - left) * 0.32));
      // Rows visibly below the anchor lie forward on the ground, not underground.
      const low = ay - y - step,
        high = ay - y;
      const front = Math.max(0, -low);
      box(out, left - ax, x - ax, Math.max(0, low), Math.max(0.55, high), front - depth, front);
      left = -1;
    }
  }
  return out;
}

/** The fallen fork lies across the shoulder. Its image rows include ground
 * depth as well as elevation. Preserve each opaque run on the tilted surface. */
function fallenBranch(im: Raster, ax: number, ay: number): Surface {
  const surface: Surface = [];
  const point = (x: number, y: number): Vertex => {
    const height = Math.max(0, ay - y) * 0.25;
    return [x - ax, height, y - ay + height];
  };
  for (let y = 0; y < im.height; y++) {
    let x = 0;
    while (x < im.width) {
      const left = x;
      while (x < im.width && (im.get(x, y) & 255) >= 128) x++;
      if (x > left)
        quad(surface, point(left, y), point(x, y), point(x, y + 1), point(left, y + 1));
      x++;
    }
  }
  return surface;
}

/** The dark backing inside the tower's bottom grille is opaque in the colour
 * atlas. Keep its crossed wires and feet in the caster, with open cells. */
function tower(im: Raster, ax: number, ay: number): Surface {
  const grilleTop = 135;
  const upper = relief(im.crop(0, 0, im.width, grilleTop), ax, ay, 4, 2);
  const grille = im.crop(0, grilleTop, im.width, im.height - grilleTop);
  for (let y = 0; y < grille.height - 1; y++)
    for (let x = 8; x <= 18; x++)
      if (grille.get(x, y) === 0x3a1f5dff) grille.set(x, y, 0);
  return upper.concat(relief(grille, ax, ay - grilleTop, 0.65));
}

/** StoneA.D is assembled from a level cap spanning 12 depth pixels and
 * a vertical front quad. The first opaque row of the front UV at each
 * column assigns the three rows where the source quads overlap. */
function stoneAD(im: Raster, ax: number, ay: number): Surface {
  const frontRow = [12, 11, 10, 9, 9, 9, 10, 10, 10, 11, 12, 12, 12, 12, 11, 10, 10, 10, 10, 10, 10, 10, 9, 9];
  const out: Surface = [];
  for (let x = 0; x < im.width; x++) {
    for (let y = 0; y < im.height; y++) {
      if ((im.get(x, y) & 255) < 128) continue;
      const cap = y < frontRow[x];
      const point = (u: number, v: number): Vertex => {
        const height = cap ? ay - 12 : Math.max(0, ay - v);
        return [u - ax, height, v - ay + height];
      };
      quad(out, point(x, y), point(x + 1, y), point(x + 1, y + 1), point(x, y + 1));
    }
  }
  return out;
}

export function propSurface(name: string, im: Raster, ax: number, ay: number): Surface {
  if (name === "StoneA.D") return stoneAD(im, ax, ay);
  if (name === "LogB") return fallenBranch(im, ax, ay);
  if (name === "IronTower") return tower(im, ax, ay);
  if (name.startsWith("OB_BigTree_A")) return tallTree(im, ay);
  if (name.includes("TruckWhole")) return truck(im, ax, ay);
  if (/^OB_Tree_(Green|DryYellow|Little)/.test(name)) return pine(im, ax, ay);
  const thickness = /BigTree|Truck/.test(name)
    ? 27
    : /Stone|Bush|Log|Barrel|Leaves/.test(name)
      ? 10
      : 4;
  return relief(im, ax, ay, thickness, im.height > 100 ? 2 : 1);
}

export interface CastBuffer {
  width: number;
  height: number;
  heights: Float32Array;
  owners: Int32Array;
}
export function buffer(width: number, height: number): CastBuffer {
  return {
    width,
    height,
    heights: new Float32Array(width * height).fill(-Infinity),
    owners: new Int32Array(width * height).fill(-1),
  };
}

/** Orthographic depth rasterizer. For sunlight, (x+run*h,z+drop*h) identifies
 * a ray; the greatest h on that ray is the blocker closest to the sun. */
export function project(
  target: CastBuffer,
  model: Model,
  owner: number,
  run: number,
  drop: number,
  scale = 1,
  flip = false,
  excludeOwners?: Int32Array,
) {
  const vertices = model.surface;
  for (let i = 0; i < vertices.length; i += 3) {
    const [a, b, c] = [vertices[i], vertices[i + 1], vertices[i + 2]].map(([x, h, z]) => {
      const elevation = h + (model.lift ?? 0);
      return [
        (model.x + (flip ? -x : x) + run * elevation) * scale,
        (model.y + z + drop * elevation) * scale,
        elevation,
      ];
    });
    const dx1 = b[0] - a[0],
      dy1 = b[1] - a[1],
      dx2 = c[0] - a[0],
      dy2 = c[1] - a[1];
    const det = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(det) < 1e-8) continue;
    const right = Math.min(target.width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const bottom = Math.min(target.height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const left = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        const u = ((x + 0.5 - a[0]) * dy2 - (y + 0.5 - a[1]) * dx2) / det;
        const v = (dx1 * (y + 0.5 - a[1]) - dy1 * (x + 0.5 - a[0])) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const h = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]),
          k = y * target.width + x;
        if (excludeOwners?.[k] !== owner && h > target.heights[k]) {
          target.heights[k] = h;
          target.owners[k] = owner;
        }
      }
  }
}
