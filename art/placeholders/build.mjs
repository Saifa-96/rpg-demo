import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse, render } from '@pixel-dsl/core';
import { PNG } from 'pngjs';
import { poses } from '../../src/content/prefabs.ts';

const here = new URL('./', import.meta.url);
const out = new URL('../../public/assets/placeholders/', here);
const check = process.argv.includes('--check');
if (!check) mkdirSync(out, { recursive: true });
function publish(name, bytes) {
  const path = new URL(name, out);
  if (check) assert.deepEqual(bytes, readFileSync(path), `rebuild ${name}`);
  else writeFileSync(path, bytes);
}
const { ast, errors } = parse(['../environment/act1/colors.pix', 'actors.pix'].map(f => readFileSync(new URL(f, here), 'utf8')).join('\n'));
assert.deepEqual(errors, []);
const image = name => PNG.sync.read(Buffer.from(render(ast, { spriteName: name })));
const coat = image('coat');
const placement = { stand: [7, 5], stride: [7, 5], rest: [1, 13], awake: [1, 13], wipe: [2, 12], satchel: [7, 5], clasp: [8, 7], sigh: [7, 7], ride: [6, 1], pedal: [6, 1] };
for (const pose of poses) {
  const png = image(pose);
  if (placement[pose]) {
    assert.deepEqual([png.width, png.height], [28, 32], pose);
    const [x, y] = placement[pose];
    for (let cy = 0; cy < coat.height; cy++) for (let cx = 0; cx < coat.width; cx++) {
      const i = (cy * coat.width + cx) * 4, j = ((cy + y) * png.width + cx + x) * 4;
      if (!png.data[j + 3]) coat.data.copy(png.data, j, i, i + 4);
    }
  }
  publish(`${pose}.png`, PNG.sync.write(png));
}

// Original mono Foley sketches: filtered air, short wing beats, stomach and freewheel.
const rate = 11025;
for (const [name, duration] of Object.entries({ leaves: 3, wings: 0.48, stomach: 0.62, breath: 0.65, chain: 0.15 })) {
  const n = Math.round(rate * duration), wav = Buffer.alloc(44 + n * 2);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
  let seed = 42, air = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, phase = i / n;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2 ** 31 - 1;
    air = air * .86 + noise * .14;
    const signal = name === 'leaves' ? air * (.35 + .25 * Math.cos(phase * Math.PI * 4)) :
      name === 'wings' ? air * (1 + Math.cos(t * 54)) : name === 'breath' ? air :
      name === 'chain' ? noise * .4 * Math.max(0, Math.cos(t * 128)) ** 8 :
      .26 * Math.sin(2 * Math.PI * (85 * t - 21 * t * t) + Math.sin(t * 34));
    wav.writeInt16LE(Math.round(signal * Math.sin(Math.PI * phase) * 26000), 44 + i * 2);
  }
  publish(`${name}.wav`, wav);
}
console.log(`${check ? 'Verified' : 'Built'} ${poses.length} original blocking sprites and 5 Foley clips.`);
