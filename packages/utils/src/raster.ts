import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";

/** Packed unsigned 0xRRGGBBAA, including hidden RGB at zero alpha. */
export type Point = readonly [number, number];

export class Raster {
  readonly width: number;
  readonly height: number;
  readonly data: Buffer;
  constructor(width: number, height: number, data?: Uint8Array) {
    this.width = width;
    this.height = height;
    this.data = data ? Buffer.from(data) : Buffer.alloc(width * height * 4);
    if (this.data.length !== width * height * 4) throw new Error("Unexpected RGBA buffer size");
  }
  static read(file: string) {
    const { width, height, data } = PNG.sync.read(readFileSync(file));
    return new Raster(width, height, data);
  }
  save(file: string) {
    const image = new PNG({ width: this.width, height: this.height });
    image.data = this.data;
    writeFileSync(file, PNG.sync.write(image));
  }
  get(x: number, y: number) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return 0;
    return this.data.readUInt32BE(4 * (y * this.width + x));
  }
  set(x: number, y: number, color: number) {
    if (x >= 0 && x < this.width && y >= 0 && y < this.height)
      this.data.writeUInt32BE(color >>> 0, 4 * (y * this.width + x));
  }
  clone() {
    return new Raster(this.width, this.height, this.data);
  }
  crop(left: number, top: number, width: number, height: number) {
    const out = new Raster(width, height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) out.set(x, y, this.get(left + x, top + y));
    return out;
  }
  mirror() {
    const out = new Raster(this.width, this.height);
    for (let y = 0; y < this.height; y++)
      for (let x = 0; x < this.width; x++) out.set(this.width - 1 - x, y, this.get(x, y));
    return out;
  }
  paste(src: Raster, left = 0, top = 0, blend = true) {
    for (let y = Math.max(0, -top); y < Math.min(src.height, this.height - top); y++) {
      for (let x = Math.max(0, -left); x < Math.min(src.width, this.width - left); x++) {
        const color = src.get(x, y),
          a = color & 255;
        if (!blend || a === 255) this.set(left + x, top + y, color);
        else if (a) {
          const dst = this.get(left + x, top + y),
            b = (dst & 255) * (1 - a / 255),
            alpha = a + b;
          const channel = (shift: number) =>
            Math.round((((color >>> shift) & 255) * a + ((dst >>> shift) & 255) * b) / alpha);
          this.set(
            left + x,
            top + y,
            (channel(24) << 24) | (channel(16) << 16) | (channel(8) << 8) | Math.round(alpha),
          );
        }
      }
    }
  }
}

export function roundEven(value: number) {
  const low = Math.floor(value);
  return value - low === 0.5 ? low + Math.abs(low % 2) : Math.round(value);
}
