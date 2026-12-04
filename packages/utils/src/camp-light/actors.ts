import { join } from "node:path";
import { readFileSync } from "node:fs";
import { Raster } from "../raster.ts";
import { buffer, project, relief, sun, castFrame, type Model } from "./geometry.ts";
import { writeAtlas } from "./atlas.ts";

export function actorModels(art: string, camp: string) {
  const cells = new Map<string, Raster>(),
    models = new Map<string, Model>();
  const sheet = (
    key: string,
    path: string,
    w: number,
    h: number,
    ax: number,
    ay: number,
    thickness: number,
    mirror = false,
  ) => {
    const src = Raster.read(join(art, path));
    let frame = 0;
    for (let top = 0; top < src.height; top += h)
      for (let left = 0; left < src.width; left += w, frame++) {
        const m: Model = {
          name: key,
          surface: relief(src.crop(left, top, w, h), ax, ay, thickness),
          x: 0,
          y: 0,
          moving: true,
        };
        if (frame === 0) models.set(key, m);
        for (const flip of mirror ? [false, true] : [false]) {
          const b = buffer(castFrame.width * 2, castFrame.height * 2),
            im = new Raster(castFrame.width, castFrame.height);
          project(
            b,
            { ...m, x: castFrame.anchorX, y: castFrame.anchorY },
            0,
            sun.run,
            sun.drop,
            2,
            flip,
          );
          for (let y = 0; y < im.height; y++)
            for (let x = 0; x < im.width; x++) {
              const k = 2 * y * b.width + 2 * x;
              const hit = [k, k + 1, k + b.width, k + b.width + 1].filter(
                (i) => b.owners[i] >= 0,
              ).length;
              if (hit) im.set(x, y, 0x36344900 + Math.round((110 * hit) / 4));
            }
          cells.set(key + "/" + frame + (flip ? "-flip" : ""), im);
        }
      }
  };
  const base = "actors/traveller/";
  sheet("rider", base + "traveller.png", 33, 59, 16, 54, 4);
  sheet("traveller-pack", base + "pocket/pack.png", 33, 59, 16, 54, 4);
  const { clips } = JSON.parse(readFileSync(join(art, base, "story/poses.json"), "utf8"));
  for (const [name, clip] of Object.entries<{ bike: boolean }>(clips)) {
    for (const right of clip.bike ? [false, true] : [false]) {
      const key = name + (right ? "-right" : "");
      sheet(key, base + "story/" + key + ".png", 96, 80, clip.bike ? (right ? 51 : 45) : 46, 69, 4);
    }
  }
  for (const side of ["left", "right"])
    sheet("cycle-" + side, "vehicles/bicycle/side-mount-" + side + ".png", 50, 37, 25, 35, 3);
  for (const key of [
    "dog-rest",
    "dog-up",
    "dog-walk-left",
    "dog-run-right",
    "dog-feed",
    "stray-feed-slate",
    "stray-feed-umber",
  ]) {
    sheet(key, "actors/roadside/" + key + ".png", 64, 48, 32, 36, 4, true);
  }
  sheet("sparrow", "actors/roadside/sparrow.png", 48, 48, 24, 24, 2);
  const body = Raster.read(join(art, "actors/roadside/roadside-body.png"));
  sheet("roadside-body", "actors/roadside/roadside-body.png", body.width, body.height, 40, 36, 4);
  writeAtlas(join(camp, "cast-actors"), cells);
  return models;
}
