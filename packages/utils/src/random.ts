import { MersenneTwister19937 } from "random-js";

/** Preserve the original 32-bit seed sequence, 53-bit doubles and rejection-sampled picks. */
export class SeededRandom {
  private readonly engine: MersenneTwister19937;
  constructor(seed: number) {
    this.engine = MersenneTwister19937.seedWithArray([seed]);
  }
  next() {
    return ((this.engine.next() >>> 5) * 67108864 + (this.engine.next() >>> 6)) / 9007199254740992;
  }
  uniform(min: number, max: number) {
    return min + (max - min) * this.next();
  }
  int(min: number, max: number) {
    const count = max - min + 1;
    if (count <= 0) throw new Error("Empty random range");
    const bits = 32 - Math.clz32(count);
    let sample: number;
    do {
      sample = this.engine.next() >>> (32 - bits);
    } while (sample >= count);
    return min + sample;
  }
  pick<T>(values: readonly T[]) {
    return values[this.int(0, values.length - 1)];
  }
}
