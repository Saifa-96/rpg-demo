import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { groundCover, roadProps, surfaceShadows } from "./camp-layout.ts";
import { Raster, type Point } from "./raster.ts";

interface LayoutInput {
  left: number;
  top: number;
  ground: string;
  shadow: string;
  decks: Record<string, string>;
  paths: Record<string, string>;
  original: { name: string; image: string; corner: Point; root: Point; radius: number }[];
}

/** File adapter for scene builders that have already prepared the base ground and shadow. */
export function buildCamp(inputFile: string, out: string) {
  const spec: LayoutInput = JSON.parse(readFileSync(inputFile, "utf8"));
  const dir = dirname(inputFile),
    cache = new Map<string, Raster>();
  function load(path: string) {
    const image = cache.get(path) ?? Raster.read(resolve(dir, path));
    cache.set(path, image);
    return image;
  }
  const src = {
    left: spec.left,
    top: spec.top,
    deck: (key: string) => {
      if (!spec.decks[key]) throw new Error(`Missing source deck ${key}`);
      return load(spec.decks[key]);
    },
  };
  const ground = load(spec.ground).clone(),
    shadow = load(spec.shadow).clone();
  if (ground.width !== shadow.width || ground.height !== shadow.height)
    throw new Error("Ground and shadow sizes differ");
  const original = spec.original.map((p) => ({ ...p, art: load(p.image) }));
  const props = roadProps(src, original);
  groundCover(src, ground, spec.paths);
  const base = Uint8Array.from(
    { length: shadow.width * shadow.height },
    (_, i) => shadow.data[i * 4 + 3],
  );
  const alpha = surfaceShadows(src, [...original, ...props], base, shadow.width, shadow.height);
  alpha.forEach((a, i) => {
    shadow.data[i * 4 + 3] = a;
  });
  mkdirSync(join(out, "props"), { recursive: true });
  ground.save(join(out, "ground.png"));
  shadow.save(join(out, "shade.png"));
  const manifest = props.map(({ name, art, root, corner, radius }) => {
    const hash = createHash("sha256")
      .update(`${art.width}x${art.height}:`)
      .update(art.data)
      .digest("hex")
      .slice(0, 16);
    const texture = `object-${hash}.png`;
    art.save(join(out, "props", texture));
    return {
      name,
      texture,
      x: root[0] - src.left,
      y: root[1] - src.top,
      anchorX: root[0] - corner[0],
      anchorY: root[1] - corner[1],
      radius,
    };
  });
  writeFileSync(join(out, "props.json"), JSON.stringify(manifest, null, 2) + "\n");
}
