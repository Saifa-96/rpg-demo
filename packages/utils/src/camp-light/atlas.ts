import { writeFileSync } from "node:fs";
import { Raster } from "../raster.ts";

export function writeAtlas(out: string, cells: Map<string, Raster>) {
  const width = 1024,
    positions = new Map<string, [number, number]>();
  let x = 0,
    y = 0,
    row = 0;
  for (const [name, im] of cells) {
    if (x + im.width > width) {
      x = 0;
      y += row;
      row = 0;
    }
    positions.set(name, [x, y]);
    row = Math.max(row, im.height + 1);
    x += im.width + 1;
  }
  const atlas = new Raster(width, y + row);
  const frames = Object.fromEntries(
    Array.from(cells, ([name, im]) => {
      const pos = positions.get(name);
      if (!pos) throw Error("Unpacked frame " + name);
      const [left, top] = pos;
      atlas.paste(im, left, top, false);
      return [
        name,
        {
          frame: { x: left, y: top, w: im.width, h: im.height },
          rotated: false,
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: im.width, h: im.height },
          sourceSize: { w: im.width, h: im.height },
        },
      ];
    }),
  );
  atlas.save(out + ".png");
  writeFileSync(
    out + ".json",
    JSON.stringify({ frames, meta: { size: { w: width, h: atlas.height } } }),
  );
}
