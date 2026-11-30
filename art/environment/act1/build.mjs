import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse, render } from '@pixel-dsl/core';
import { PNG } from 'pngjs';

const source = new URL('./', import.meta.url);
const output = new URL('../../../public/assets/environment/act1/', source);
const check = process.argv.includes('--check');
// key: [width, height, anchorX, anchorY], in native pixels from the top left.
const specs = {
  basin: [320, 134, 0, 0], cloud: [128, 18, 0, 0], windpump: [30, 46, 14, 45],
  road: [96, 52, 0, 0], gravel: [96, 52, 0, 0], pullout: [144, 30, 72, 17],
  shade: [148, 27, 25, 13], tree: [154, 136, 54, 136],
  bough: [154, 136, 54, 136], grass: [22, 14, 11, 14],
};
const colors = readFileSync(new URL('colors.pix', source), 'utf8');
const allowed = new Set([0, ...Array.from(colors.matchAll(/#([0-9a-f]{8}|[0-9a-f]{6})\b/g), ([, hex]) => parseInt(hex.padEnd(8, 'f'), 16))]);
const images = {};
const products = new Map();
for (const [key, [w, h]] of Object.entries(specs)) {
  const { ast, errors } = parse(`${colors}\n${readFileSync(new URL(`${key}.pix`, source), 'utf8')}`);
  assert.deepEqual(errors, [], `${key}: ${JSON.stringify(errors)}`);
  const bytes = Buffer.from(render(ast, { spriteName: key }));
  const image = PNG.sync.read(bytes);
  assert.deepEqual([image.width, image.height], [w, h], `${key}: wrong canvas`);
  let clear = 0, opaque = 0;
  for (let i = 0; i < image.data.length; i += 4) {
    assert(allowed.has(image.data.readUInt32BE(i)), `${key}: pixel ${i / 4} outside colors.pix`);
    if (image.data[i + 3] === 0) clear++;
    if (image.data[i + 3] === 255) opaque++;
  }
  const ground = ['road', 'gravel', 'basin'].includes(key);
  assert(ground ? opaque === w * h : clear > 0 && clear < w * h, `${key}: missing background or silhouette`);
  images[key] = image;
  products.set(new URL(`${key}.png`, output), bytes);
}

function checkJoint(left, right) {
  const a = images[left], b = images[right];
  for (let y = 0; y < a.height; y++) {
    assert.equal(a.data.readUInt32BE(((y + 1) * a.width - 1) * 4), b.data.readUInt32BE(y * b.width * 4), `${left} → ${right}: seam at y=${y}`);
  }
}
checkJoint('basin', 'basin');
for (const a of ['road', 'gravel']) for (const b of ['road', 'gravel']) checkJoint(a, b);

// One opaque review plate. Composite the exports, never read concepts or studies.
const plate = new PNG({ width: 480, height: 186 });
function place(key, worldX, worldY) {
  const { width, height, data } = images[key];
  const [, , ax, ay] = specs[key];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const dx = worldX - ax + x, dy = worldY - ay + y;
    if (dx < 0 || dy < 0 || dx >= plate.width || dy >= plate.height) continue;
    const i = (y * width + x) * 4, j = (dy * plate.width + dx) * 4;
    const alpha = data[i + 3] / 255;
    if (!alpha) continue;
    for (let c = 0; c < 3; c++) plate.data[j + c] = Math.round(data[i + c] * alpha + plate.data[j + c] * (1 - alpha));
    plate.data[j + 3] = 255;
  }
}
place('basin', 0, 0); place('basin', 320, 0);
place('cloud', 315, 22); place('windpump', 285, 112);
for (let x = 0; x < plate.width; x += 96) place(x < 288 ? 'road' : 'gravel', x, 134);
place('pullout', 397, 172);
place('shade', 73, 155); place('tree', 73, 155);
place('grass', 51, 155); place('bough', 73, 155);
for (const [x, y] of [[5, 185], [14, 188], [231, 181], [463, 184], [475, 188]]) place('grass', x, y);
products.set(new URL('preview.png', source), PNG.sync.write(plate));
if (!check) mkdirSync(output, { recursive: true });
for (const [file, bytes] of products) {
  if (check) assert(bytes.equals(readFileSync(file)), `${file.pathname} differs; rebuild with pnpm art:act1`);
  else writeFileSync(file, bytes);
}
console.log(`${check ? 'Verified' : 'Built'} ${Object.keys(specs).length} sprites + preview; palette, dimensions, transparency and five horizontal joins OK.`);
