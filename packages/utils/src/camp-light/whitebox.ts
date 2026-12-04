import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { Object3D, Vector3 } from "three";
import { box, sun, verticalScale, type Model, type Surface } from "./geometry.ts";

interface Road {
  top: number;
  parking: { left: number; right: number; depth: number };
}

export function exportWhitebox(dir: string, w: number, h: number, road: Road, models: Model[]) {
  const terrain: Model[] = [];
  function slab(name: string, x: number, right: number, z: number, front: number, height: number) {
    const surface: Surface = [];
    box(surface, x, right, -2, height, z, front);
    terrain.push({ name, x: 0, y: 0, surface });
  }
  slab("Ground", 0, w, 0, h, -0.45);
  slab("Road", 0, w, road.top, road.top + 56, -0.18);
  slab(
    "Parking shoulder",
    road.parking.left,
    road.parking.right,
    road.top - road.parking.depth,
    road.top,
    -0.18,
  );
  const chunks: Buffer[] = [],
    views: { buffer: number; byteOffset: number; byteLength: number }[] = [],
    accessors: {
      bufferView: number;
      componentType: number;
      count: number;
      type: string;
      min?: number[];
      max?: number[];
    }[] = [];
  const meshes: {
    primitives: { attributes: { POSITION: number }; indices: number; material: number }[];
  }[] = [];
  interface Node {
    name: string;
    mesh?: number;
    translation?: number[];
    camera?: number;
    rotation?: number[];
    extensions?: object;
  }
  const nodes: Node[] = [],
    geometries = new Map<string, number>();
  let bytes = 0;
  function data(array: Float32Array | Uint32Array, type: string, min?: number[], max?: number[]) {
    const blob = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    chunks.push(blob);
    views.push({ buffer: 0, byteOffset: bytes, byteLength: blob.length });
    bytes += blob.length;
    return (
      accessors.push({
        bufferView: views.length - 1,
        componentType: type === "SCALAR" ? 5125 : 5126,
        count: array.length / (type === "SCALAR" ? 1 : 3),
        type,
        min,
        max,
      }) - 1
    );
  }
  for (const m of [...terrain, ...models]) {
    const positions: number[] = [],
      indices: number[] = [],
      unique = new Map<string, number>();
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (const [x, h, z] of m.surface) {
      const v = [x, h * verticalScale, z * verticalScale],
        key = v.map((n) => n.toFixed(3)).join(",");
      let i = unique.get(key);
      if (i === undefined) {
        i = positions.length / 3;
        unique.set(key, i);
        positions.push(...v);
        v.forEach((n, j) => {
          min[j] = Math.min(min[j], n);
          max[j] = Math.max(max[j], n);
        });
      }
      indices.push(i);
    }
    if (!indices.length) throw Error("Empty geometry: " + m.name);
    const verts = new Float32Array(positions),
      faces = new Uint32Array(indices);
    const material = terrain.includes(m) && m !== terrain[0] ? 1 : 0;
    const digest = createHash("sha256")
      .update(Buffer.from(verts.buffer))
      .update(Buffer.from(faces.buffer))
      .update(String(material))
      .digest("hex");
    let mesh = geometries.get(digest);
    if (mesh === undefined) {
      mesh =
        meshes.push({
          primitives: [
            {
              attributes: { POSITION: data(verts, "VEC3", min, max) },
              indices: data(faces, "SCALAR"),
              material,
            },
          ],
        }) - 1;
      geometries.set(digest, mesh);
    }
    nodes.push({
      name: m.name,
      mesh,
      translation: [m.x, (m.lift ?? 0) * verticalScale, m.y * verticalScale],
    });
  }
  function look(x: number, y: number, z: number) {
    const obj = new Object3D();
    obj.position.set(x, y, z);
    obj.lookAt(new Vector3(x * 2, y * 2, z * 2));
    return obj.quaternion.toArray();
  }
  nodes.push({
    name: "Game camera",
    camera: 0,
    translation: [256, 800, 160 * verticalScale + 800],
    rotation: look(0, 1, 1),
  });
  nodes.push({
    name: "Daylight",
    rotation: look(-sun.run, verticalScale, -sun.drop * verticalScale),
    extensions: { KHR_lights_punctual: { light: 0 } },
  });
  const doc = {
    asset: { version: "2.0", generator: "@rpg/utils camp-light" },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials: [0.76, 0.87].map((k) => ({
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorFactor: [k, k, k, 1],
        roughnessFactor: 1,
        metallicFactor: 0,
      },
    })),
    cameras: [
      { type: "orthographic", orthographic: { xmag: 256, ymag: 160, znear: 1, zfar: 4000 } },
    ],
    extensionsUsed: ["KHR_lights_punctual"],
    extensions: {
      KHR_lights_punctual: { lights: [{ type: "directional", color: [1, 1, 1], intensity: 2.2 }] },
    },
    buffers: [{ byteLength: bytes }],
    bufferViews: views,
    accessors,
  };
  const raw = Buffer.from(JSON.stringify(doc)),
    json = Buffer.alloc(Math.ceil(raw.length / 4) * 4, 32);
  raw.copy(json);
  const header = Buffer.alloc(20),
    binaryHeader = Buffer.alloc(8);
  header.write("glTF");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + json.length + bytes, 8);
  header.writeUInt32LE(json.length, 12);
  header.write("JSON", 16);
  binaryHeader.writeUInt32LE(bytes);
  binaryHeader.writeUInt32LE(0x004e4942, 4);
  const glb = Buffer.concat([header, json, binaryHeader, ...chunks]);
  writeFileSync(join(dir, "第一幕白模.glb"), glb);
  const three = readFileSync(
    join(dirname(createRequire(import.meta.url).resolve("three")), "three.min.js"),
    "utf8",
  );
  const ui = readFileSync(new URL("./viewer.js", import.meta.url), "utf8");
  writeFileSync(
    join(dir, "第一幕白模.html"),
    '<!doctype html><html lang="zh"><meta charset="utf-8"><title>第一幕白模</title><style>body{margin:20px auto;background:#262a2c;color:#f4f4f4;font:16px system-ui;max-width:1100px}canvas{display:block;width:100%;height:auto;touch-action:none}button,input{margin:4px;font:inherit}</style><h1>第一幕白模</h1><canvas></canvas><p><button id="start">树下</button><button id="dog">遇狗</button><button id="end">出口</button><button id="all">全房间</button><button id="angle">斜侧面</button><button id="shadow">固定物件地影</button><label>沿路移动<input id="pos" type="range" min="0" max="' +
      w +
      '" value="256"></label></p><p>拖动旋转，滚轮缩放。下载同目录 GLB 可在三维软件中查看每个物件。</p><script>' +
      three +
      '</script><script>const packed="' +
      glb.toString("base64") +
      '";const sun=' +
      JSON.stringify(sun) +
      ";" +
      ui +
      "</script></html>",
  );
}
