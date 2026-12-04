import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse, renderPixels } from "@pixel-dsl/core";
import { Raster, type Point } from "./raster.ts";

export const directions = ["right", "down", "left", "up"] as const;
export function readTraveller(dir: string) {
  const sheet = Raster.read(join(dir, "traveller.png"));
  const meta: {
    frameWidth: number;
    frameHeight: number;
    clips: Record<string, { frames: number[] }>;
  } = JSON.parse(readFileSync(join(dir, "traveller.json"), "utf8"));
  function frame(index: number) {
    const { frameWidth: w, frameHeight: h } = meta,
      cols = sheet.width / w;
    return sheet.crop((index % cols) * w, Math.floor(index / cols) * h, w, h);
  }
  return {
    meta,
    frame,
    idle: (direction: string) => frame(meta.clips[`idle-${direction}`].frames[0]),
  };
}
function compile(file: string) {
  const { ast, errors } = parse(readFileSync(file, "utf8"));
  if (!ast || errors.length) throw new Error(`${file}: ${errors.map((e) => e.message).join("\n")}`);
  const { width, height, data } = renderPixels(ast, { scale: 1 });
  return new Raster(width, height, data);
}
export function buildPack(dir: string, out: string) {
  const actor = readTraveller(dir),
    { frameWidth: w, frameHeight: h } = actor.meta;
  const layers = ["underlay", "bag", "arms"].map((name) =>
    compile(join(dir, "pocket", name + ".pix")),
  );
  const strip = new Raster(w * 5, h * 4);
  for (const [row, direction] of directions.entries()) {
    const rest = actor.idle(direction),
      body = rest.clone(),
      sourceRow = [0, 1, 0, 2][row];
    function layer(sheet: Raster, frame: number) {
      const part = sheet.crop(frame * w, sourceRow * 28, w, 28);
      return direction === "left" ? part.mirror() : part;
    }
    const [underlay, bag, arms] = layers.map((sheet) => layer(sheet, 0));
    for (let y = 0; y < 28; y++)
      for (let x = 0; x < w; x++) {
        const alpha = Math.max(bag.get(x, y) & 255, arms.get(x, y) & 255);
        if (alpha) {
          const offset = ((19 + y) * w + x) * 4;
          for (let c = 0; c < 4; c++)
            body.data[offset + c] = Math.round((body.data[offset + c] * (255 - alpha)) / 255);
        }
      }
    body.paste(underlay, 0, 19);
    for (let i = 0; i < 5; i++) {
      const pose = body.clone();
      pose.paste(layer(layers[1], i), 0, 19);
      pose.paste(layer(layers[2], i), 0, 19);
      if (i === 0 && !pose.data.equals(rest.data))
        throw new Error(`${direction}: rest layers do not match idle`);
      strip.paste(pose, w * i, h * row, false);
    }
  }
  mkdirSync(out, { recursive: true });
  strip.save(join(out, "pack.png"));
}

export interface Rig {
  layerBox: [number, number, number, number];
  clips: Record<string, { bike: boolean; frames: { neck: Point; closed: boolean }[] }>;
}
function faces(idle: Raster) {
  const head = idle.crop(0, 0, idle.width, 24);
  for (const [row, end] of [13, 14, 15, 19, 22].entries())
    for (let x = 0; x < end; x++) head.set(x, 19 + row, 0);
  const sleeping = head.clone();
  for (const [x, y] of [
    [23, 11],
    [24, 11],
    [25, 11],
    [23, 12],
    [24, 12],
  ])
    sleeping.set(x, y, head.get(23, 13));
  for (const [x, y] of [
    [23, 12],
    [24, 12],
    [25, 11],
  ])
    sleeping.set(x, y, head.get(25, 10));
  return [head, sleeping];
}
export function buildStory(art: string, out: string) {
  const dir = join(art, "actors/traveller"),
    story = join(dir, "story");
  const rig: Rig = JSON.parse(readFileSync(join(story, "poses.json"), "utf8"));
  const [x, y, right, bottom] = rig.layerBox,
    w = right - x,
    h = bottom - y;
  const layers = compile(join(story, "body-layers.pix"));
  const total = Object.values(rig.clips).reduce((n, c) => n + c.frames.length, 0);
  if (layers.width !== total * w || layers.height !== 3 * h)
    throw new Error("Pose frame count and layer sheet disagree");
  const heads = faces(readTraveller(dir).idle("right"));
  const bike = (side: string) =>
    Raster.read(join(art, "vehicles/bicycle", `side-mount-${side}.png`));
  const bikes = { right: bike("right"), left: bike("left") };
  mkdirSync(out, { recursive: true });
  let column = 0;
  for (const [action, clip] of Object.entries(rig.clips)) {
    for (const side of clip.bike ? (["right", "left"] as const) : (["right"] as const)) {
      const strip = new Raster(96 * clip.frames.length, 80);
      for (const [i, frame] of clip.frames.entries()) {
        const [far, body, arm] = [0, 1, 2].map((row) => {
          const plane = new Raster(96, 80);
          plane.paste(layers.crop((column + i) * w, row * h, w, h), x, y, false);
          if (row === 1)
            plane.paste(heads[Number(frame.closed)], frame.neck[0] - 21, frame.neck[1] - 21);
          return side === "left" ? plane.mirror() : plane;
        });
        if (clip.bike) far.paste(bikes[side], side === "left" ? 20 : 26, 34);
        far.paste(body);
        far.paste(arm);
        strip.paste(far, 96 * i, 0, false);
      }
      strip.save(join(out, action + (clip.bike && side === "right" ? "-right" : "") + ".png"));
    }
    column += clip.frames.length;
  }
}
