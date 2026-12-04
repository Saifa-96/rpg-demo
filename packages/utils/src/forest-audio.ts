import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { roundEven } from "./raster.ts";
import { SeededRandom } from "./random.ts";

const rate = 32000,
  beat = 60 / 88,
  tau = 2 * Math.PI;

function pcm(file: string, samples: Float64Array, peak: number) {
  let maximum = 0;
  for (const x of samples) maximum = Math.max(maximum, Math.abs(x));
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  const gain = peak / maximum;
  for (const [i, x] of samples.entries()) wav.writeInt16LE(roundEven(x * gain * 32767), 44 + i * 2);
  writeFileSync(file, wav);
}
function pluck(midi: number, beats: number, melody: boolean) {
  const freq = 440 * 2 ** ((midi - 69) / 12),
    duration = Math.min(beats * beat + 0.28, 3),
    release = Math.min(0.22, duration / 3);
  const n = roundEven(duration * rate),
    note = new Float64Array(n);
  for (let harmonic = 1; harmonic <= 7; harmonic++) {
    const damping = (melody ? 0.58 : 0.66) / (1 + 0.3 * (harmonic - 1));
    const step = (tau * freq * harmonic) / rate,
      rotation = 2 * Math.cos(step),
      atten = Math.exp(-1 / (rate * damping));
    let envelope = Math.sin(Math.PI * harmonic * (melody ? 0.29 : 0.19)) / harmonic ** 1.6;
    let prev = -Math.sin(step),
      value = 0;
    for (let i = 0; i < n; i++) {
      note[i] += value * envelope;
      const next = value * rotation - prev;
      prev = value;
      value = next;
      envelope *= atten;
    }
  }
  for (let i = 0; i < n; i++) {
    const attack = Math.min(1, i / (rate * 0.009)),
      tail = Math.min(1, (n - i - 1) / (rate * release));
    note[i] *= attack * tail * tail;
  }
  return note;
}
function roadTheme() {
  const chords = [
    [43, 50, 59, 62],
    [42, 50, 57, 62],
    [40, 47, 55, 62],
    [48, 55, 59, 62],
    [47, 50, 55, 62],
    [45, 50, 57, 62],
    [48, 55, 59, 64],
    [38, 50, 57, 62],
  ];
  const tune = [
    [
      [0.52, 67, 0.9],
      [2.54, 69, 0.42],
      [3.07, 71, 0.74],
    ],
    [
      [0.53, 69, 1.45],
      [2.59, 66, 1.14],
    ],
    [
      [0.51, 67, 1.34],
      [2.06, 64, 1.57],
    ],
    [[1.04, 62, 1.56]],
    [
      [0.53, 67, 1.3],
      [2.55, 69, 0.45],
      [3.06, 71, 0.7],
    ],
    [
      [0.54, 74, 1.33],
      [2.55, 69, 1.0],
    ],
    [
      [0.56, 67, 1.47],
      [2.55, 64, 1.13],
    ],
    [
      [0.54, 66, 1.05],
      [2.08, 62, 1.45],
    ],
  ];
  const rng = new SeededRandom(417),
    n = roundEven(32 * beat * rate),
    track = new Float64Array(n),
    voices = new Map<string, Float64Array>();
  function play(
    bar: number,
    when: number,
    pitch: number,
    length: number,
    gain: number,
    melody = false,
  ) {
    const key = `${pitch}/${length}/${melody}`;
    const voice = voices.get(key) ?? pluck(pitch, length, melody);
    voices.set(key, voice);
    const start = roundEven(((bar * 4 + when) * beat + rng.uniform(0.006, 0.021)) * rate);
    gain *= rng.uniform(0.91, 1.05);
    for (let i = 0; i < voice.length; i++) track[(start + i) % n] += voice[i] * gain;
  }
  for (const [bar, [bass, fifth, mid, high]] of chords.entries()) {
    play(bar, 0, bass, 2.14, 0.76);
    play(bar, 0.97, mid, 1, 0.3);
    play(bar, 1.54, high, 1.15, 0.25);
    play(bar, 2.01, fifth, 1.35, 0.48);
    play(bar, bar % 2 === 0 ? 3.01 : 3.47, mid, 1.05, 0.3);
    for (const [when, pitch, length] of tune[bar]) play(bar, when, pitch, length, 0.67, true);
  }
  const result = track.slice();
  for (const [delay, gain] of [
    [0.025, 0.1],
    [0.043, 0.07],
    [0.102, 0.035],
  ]) {
    const shift = roundEven(delay * rate);
    for (let i = 0; i < n; i++) result[i] += gain * track[(i - shift + n) % n];
  }
  return result;
}
function grain(
  sound: Float64Array,
  start: number,
  length: number,
  level: number,
  hz: number,
  ring: number,
  rng: SeededRandom,
) {
  const offset = roundEven(start * rate),
    n = Math.min(roundEven(length * rate), sound.length - offset);
  let low = 0,
    previous = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    low += (rng.uniform(-1, 1) - low) * 0.35;
    const upper = low - previous * 0.94;
    previous = low;
    const env = Math.sin((Math.min(1, t / 0.0018) * Math.PI) / 2) * Math.exp((-5.4 * i) / n);
    const knock = Math.sin(tau * hz * t) * Math.exp((-8 * i) / n);
    sound[offset + i] += level * env * (0.42 * low + 0.46 * upper + ring * knock);
  }
}
function paws() {
  const rng = new SeededRandom(33),
    sound = new Float64Array(roundEven(0.42 * rate));
  for (const [start, level, pitch] of [
    [0.012, 0.76, 184],
    [0.212, 0.61, 213],
  ]) {
    grain(sound, start, 0.083, level, pitch, 0.46, rng);
    for (let i = 0; i < 6; i++)
      grain(
        sound,
        start + rng.uniform(0.006, 0.058),
        rng.uniform(0.012, 0.037),
        level * rng.uniform(0.1, 0.28),
        rng.uniform(670, 1980),
        0.34,
        rng,
      );
  }
  return sound;
}
function wheel() {
  const rng = new SeededRandom(51),
    sound = new Float64Array(roundEven(0.96 * rate));
  let low = 0,
    old = 0;
  for (let i = 0; i < sound.length; i++) {
    low += 0.095 * (rng.uniform(-1, 1) - low);
    old += 0.019 * (low - old);
    sound[i] = 0.21 * (low - old * 0.68) * Math.sin((Math.PI * i) / (sound.length - 1)) ** 2;
  }
  for (let i = 0; i < 58; i++) {
    const start = rng.uniform(0.04, 0.82);
    grain(
      sound,
      start,
      rng.uniform(0.011, 0.049),
      rng.uniform(0.035, 0.28) * Math.sin((Math.PI * start) / 0.96) ** 2,
      rng.uniform(320, 1730),
      0.42,
      rng,
    );
  }
  return sound;
}
export function buildAudio(out: string) {
  mkdirSync(out, { recursive: true });
  pcm(join(out, "road-theme.wav"), roadTheme(), 0.4);
  pcm(join(out, "paw-gravel.wav"), paws(), 0.24);
  pcm(join(out, "wheel-gravel.wav"), wheel(), 0.24);
}
