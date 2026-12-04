import assert from "node:assert/strict";
import { test } from "node:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { convertPath } from "../src/png-to-pix.ts";
import { Raster } from "../src/raster.ts";
import { directions, readTraveller, buildStory, buildPack, type Rig } from "../src/traveller.ts";
import { buildAudio } from "../src/forest-audio.ts";
import { buildRoadside } from "../src/roadside.ts";
import { roadProps, surfaceShadows, groundCover, type Prop } from "../src/camp-layout.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url)),
  art = join(root, "art"),
  actor = join(art, "actors/traveller");
function withOutput(run: (dir: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), "rpg-assets-"));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
function samePixels(a: Raster, b: Raster, label: string) {
  assert.deepEqual([a.width, a.height], [b.width, b.height], label);
  assert.ok(a.data.equals(b.data), label);
}
function compareDirectory(out: string, expected: string, names: string[]) {
  assert.deepEqual(readdirSync(out).sort(), [...names].sort());
  for (const file of names) {
    if (file.endsWith(".png"))
      samePixels(Raster.read(join(out, file)), Raster.read(join(expected, file)), file);
    else assert.ok(readFileSync(join(out, file)).equals(readFileSync(join(expected, file))), file);
  }
}
function chunk(type: string, data: Buffer) {
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length);
  result.write(type, 4);
  data.copy(result, 8);
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4);
  return result;
}
test("indexed PNG preserves hidden RGB and intermediate alpha; conversion protects edits", () =>
  withOutput((dir) => {
    const input = join(dir, "input", "sub"),
      out = join(dir, "out"),
      pix = join(out, "sub", "indexed.pix");
    mkdirSync(input, { recursive: true });
    const header = Buffer.from("00000004000000010803000000", "hex");
    const png = Buffer.concat([
      Buffer.from("89504e470d0a1a0a", "hex"),
      chunk("IHDR", header),
      chunk("PLTE", Buffer.from([0, 0, 0, 10, 20, 30, 40, 50, 60, 70, 80, 90])),
      chunk("tRNS", Buffer.from([0, 0, 128, 255])),
      chunk("IDAT", deflateSync(Buffer.from([0, 0, 1, 2, 3]))),
      chunk("IEND", Buffer.alloc(0)),
    ]);
    writeFileSync(join(input, "indexed.PNG"), png);
    const convert = (force = false) => convertPath(join(dir, "input"), out, force);
    assert.equal(convert(), 1);
    const text = readFileSync(pix, "utf8");
    for (const s of ["c0 #0a141e00", "c1 #28323c80", "c2 #46505a", "  . c0 c1 c2\n"])
      assert.ok(text.includes(s), s);
    convert();
    writeFileSync(pix, "// edited");
    assert.throws(() => convert(), /edited PIX/);
    assert.equal(readFileSync(pix, "utf8"), "// edited");
    convert(true);
    assert.equal(readFileSync(pix, "utf8"), text);
  }));

test("all pocket frames retain the approved face and feet in each direction", () => {
  const hero = readTraveller(actor),
    sheet = Raster.read(join(actor, "pocket/pack.png"));
  const { frameWidth: w, frameHeight: h } = hero.meta;
  assert.deepEqual([sheet.width, sheet.height], [5 * w, 4 * h]);
  for (const [row, direction] of directions.entries()) {
    const idle = hero.idle(direction),
      unique = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const frame = sheet.crop(i * w, row * h, w, h);
      if (!i) samePixels(idle, frame, direction);
      unique.add(frame.data.toString("hex"));
      const jawLeft = direction === "right" ? 15 : 0,
        jawRight = direction === "left" ? w - 15 : w;
      for (const [x, y, width, height] of [
        [0, 0, w, 19],
        [jawLeft, 19, jawRight - jawLeft, 3],
        [0, 47, w, h - 47],
      ] as const)
        samePixels(frame.crop(x, y, width, height), idle.crop(x, y, width, height), direction);
    }
    assert.equal(unique.size, 5);
  }
});
function upperFace(frame: Raster) {
  for (let y = 0; y < frame.height; y++)
    for (let x = 0; x < frame.width; x++)
      if (frame.get(x, y) & 255) return frame.crop(x - 13, y, 28, 17);
  throw new Error("Empty actor frame");
}
test("walking and every visible story face match the approved idle pose", () => {
  const hero = readTraveller(actor);
  for (const [key, clip] of Object.entries(hero.meta.clips)) {
    const rest = upperFace(hero.idle(key.split("-")[1]));
    for (const i of clip.frames) samePixels(upperFace(hero.frame(i)), rest, key);
  }
  const idle = hero.idle("right"),
    rig: Rig = JSON.parse(readFileSync(join(actor, "story/poses.json"), "utf8"));
  for (const [name, clip] of Object.entries(rig.clips))
    for (const side of clip.bike ? ["left", "right"] : ["right"]) {
      const key = name + (clip.bike && side === "right" ? "-right" : "");
      const strip = Raster.read(join(actor, "story", key + ".png"));
      assert.deepEqual([strip.width, strip.height], [96 * clip.frames.length, 80]);
      for (const [i, pose] of clip.frames.entries()) {
        const cell = strip.crop(96 * i, 0, 96, 80),
          frame = side === "left" ? cell.mirror() : cell;
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < idle.width; x++) {
            const lid = (y === 11 && x >= 23 && x <= 25) || (y === 12 && x >= 23 && x <= 24);
            if (idle.get(x, y) & 255 && !(pose.closed && lid))
              assert.equal(
                frame.get(pose.neck[0] - 21 + x, pose.neck[1] - 21 + y),
                idle.get(x, y),
                key,
              );
          }
      }
    }
});
test("PIX layer and WAV generators reproduce the shipped masters", () =>
  withOutput((dir) => {
    buildPack(actor, join(dir, "pack"));
    compareDirectory(join(dir, "pack"), join(actor, "pocket"), ["pack.png"]);
    buildStory(art, join(dir, "story"));
    compareDirectory(
      join(dir, "story"),
      join(actor, "story"),
      readdirSync(join(actor, "story")).filter((f) => f.endsWith(".png")),
    );
    buildAudio(join(dir, "audio"));
    compareDirectory(join(dir, "audio"), join(art, "audio/forest"), [
      "paw-gravel.wav",
      "road-theme.wav",
      "wheel-gravel.wav",
    ]);
  }));
const refs = join(root, ".local-references/eastward/资源/anim/npc");
test("roadside strips and clip catalog match the shipped actors", { skip: !existsSync(refs) }, () =>
  withOutput((dir) => {
    buildRoadside(refs, dir);
    const expected = join(art, "actors/roadside");
    compareDirectory(
      dir,
      expected,
      readdirSync(expected).filter((f) => f.endsWith(".png") || f === "clips-source.json"),
    );
  }),
);

test("camp extension places landmarks at shipped footpoints and projects contact below them", () => {
  const tree = new Raster(12, 105),
    tile = new Raster(12, 12);
  tile.data.fill(255);
  const src = { left: 379, top: 398, deck: () => tile };
  const templates: Prop[] = ["OB_Tree_GreenBlue", "OB_Tree_Green_", "OB_Tree_DryYellow"].map(
    (name) => ({ art: tree, name, corner: [1, 2], root: [5, 9], radius: 3 }),
  );
  const props = roadProps(src, templates);
  const scene: { props: { name: string; x: number; y: number }[] } = JSON.parse(
    readFileSync(join(art, "scenes/forest/camp/scene.json"), "utf8"),
  );
  const landmarks = props.filter((p) => !p.name.startsWith("OB_Tree"));
  assert.equal(landmarks.length, 30);
  for (const p of landmarks)
    assert.ok(
      scene.props.some(
        (s) => s.name === p.name && s.x === p.root[0] - src.left && s.y === p.root[1] - src.top,
      ),
      p.name,
    );
  const mask = surfaceShadows(src, landmarks, new Uint8Array(4080 * 400), 4080, 400);
  assert.ok(mask[184 * 4080 + 1066] > 0);
  const ground = new Raster(4080, 400);
  groundCover(src, ground, {});
  assert.ok(ground.data.some((v) => v !== 0));
  assert.ok(ground.crop(0, 0, 880, 400).data.every((v) => v === 0));
});
