import { readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { Raster } from "../raster.ts";
import { buffer, project, propSurface, sun, maxGroundAlpha, type Model } from "./geometry.ts";
import { writeAtlas } from "./atlas.ts";
import { actorModels } from "./actors.ts";
import { exportWhitebox } from "./whitebox.ts";

interface Prop {
  name: string;
  texture: string;
  x: number;
  y: number;
  anchorX: number;
  anchorY: number;
}
const filter = [51, 46, 107],
  haze = [37, 47, 65];
export function buildCampLight(art: string, review: string) {
  const camp = join(art, "scenes/forest/camp"),
    source = join(camp, "source");
  const room = JSON.parse(readFileSync(join(camp, "scene.json"), "utf8"));
  const road = JSON.parse(readFileSync(join(camp, "../road.json"), "utf8"));
  const meta: Record<string, number[]> = JSON.parse(
    readFileSync(join(source, "objects.json"), "utf8"),
  );
  const sprites = Raster.read(join(source, "objects.png")),
    base = Raster.read(join(source, "day-ground.png"));
  const w = base.width,
    h = base.height;
  const statics: Model[] = [],
    colours = new Map<string, Raster>();
  for (const p of room.props as Prop[]) {
    const record = meta[p.texture];
    if (!record) throw Error("Missing caster master: " + p.texture);
    const [x, y, w, h, ax, ay] = record;
    const sprite = sprites.crop(x, y, w, h);
    colours.set(p.texture, sprite);
    statics.push({ name: p.name, x: p.x, y: p.y, surface: propSurface(p.name, sprite, ax, ay) });
  }
  const light = buffer(w * 2, h * 2);
  for (const [id, m] of statics.entries()) project(light, m, id, sun.run, sun.drop, 2);
  // A receiver can occupy the first depth layer while another caster still
  // blocks sunlight above the visible pixel. Keep the next distinct caster.
  const behind = buffer(light.width, light.height);
  for (const [id, model] of statics.entries())
    project(behind, model, id, sun.run, sun.drop, 2, false, light.owners);
  function sample(x: number, y: number, height: number, skip: number, useBehind = false) {
    const sx = Math.floor((x + height * sun.run) * 2),
      sy = Math.floor((y + height * (1 + sun.drop)) * 2);
    const centreIndex = sy * light.width + sx;
    const centre = useBehind && light.owners[centreIndex] === skip
      ? behind.heights[centreIndex]
      : light.heights[centreIndex];
    const spread = Number.isFinite(centre)
      ? Math.min(4, 1 + Math.floor((centre - height) / 65))
      : 2;
    let hits = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const px = sx + i * spread,
          py = sy + j * spread;
        if (px < 0 || py < 0 || px >= light.width || py >= light.height) continue;
        const k = py * light.width + px;
        const layer = useBehind && light.owners[k] === skip ? behind : light;
        if (layer.owners[k] !== skip && layer.heights[k] > height - 0.1) hits++;
      }
    return hits / 9;
  }
  const shade = new Raster(w, h);
  for (let y = 0; y < h; y++) {
    const fog = Math.round(143 * Math.max(0, Math.min(1, (192 - y) / 105))) / 255;
    for (let x = 0; x < w; x++) {
      const a = Math.round(maxGroundAlpha * sample(x, y, 0, -1)),
        k = (y * w + x) * 4;
      shade.set(x, y, 0x332e6b00 + a);
      for (let c = 0; c < 3; c++) {
        const original = base.data[k + c];
        const lit = original * (1 - (a / 255) * (1 - filter[c] / 255));
        base.data[k + c] = Math.round(lit * (1 - fog) + haze[c] * fog);
      }
    }
  }
  shade.save(join(camp, "shade.png"));
  base.save(join(camp, "ground.png"));
  const lit = new Map<string, Raster>();
  for (const [id, p] of (room.props as Prop[]).entries()) {
    const [, , , , , , left, top, right, bottom] = meta[p.texture];
    const master = colours.get(p.texture);
    if (!master) throw Error("Missing colour master " + p.texture);
    const sprite = master.crop(left, top, right - left, bottom - top);
    const useBehind = p.name === "Bush.B" || p.name === "StoneA.D";
    const camera = buffer(sprite.width, sprite.height);
    project(camera, { ...statics[id], x: p.anchorX, y: p.anchorY }, id, 0, -1);
    for (let y = 0; y < sprite.height; y++)
      for (let x = 0; x < sprite.width; x++) {
        const k = y * sprite.width + x;
        if (!sprite.data[k * 4 + 3]) continue;
        const elevation = Number.isFinite(camera.heights[k])
          ? camera.heights[k]
          : Math.max(0, p.anchorY - y);
        const a = 0.4 * sample(p.x - p.anchorX + x, p.y - p.anchorY + y, elevation, id, useBehind);
        for (let c = 0; c < 3; c++)
          sprite.data[k * 4 + c] = Math.round(
            sprite.data[k * 4 + c] * (1 - a * (1 - filter[c] / 255)),
          );
      }
    lit.set(p.texture + "@" + p.x + "," + p.y, sprite);
  }
  writeAtlas(join(camp, "lit-objects"), lit);
  const actors = actorModels(art, camp);
  const at = (name: string, x: number, y: number, lift = 0, flip = false): Model => {
    const m = actors.get(name);
    if (!m) throw Error("Missing actor " + name);
    return {
      ...m,
      x,
      y,
      lift,
      surface: flip ? m.surface.map(([u, h, v]) => [-u, h, v]) : m.surface,
    };
  };
  // Story entry has its own sleeping position. Later encounters already occupy this room.
  const cast = [
    at("nap", 164, 198),
    at("cycle-left", room.bike.x, room.bike.y),
    at("dog-rest", 780, 232),
    at("sparrow", 165, 198, 72),
    at("roadside-body", 2770, 187),
    at("stray-feed-umber", 2753, 190, 0, true),
    at("stray-feed-slate", 2790, 185),
  ];
  mkdirSync(review, { recursive: true });
  exportWhitebox(review, w, h, road, [...statics, ...cast]);
}
