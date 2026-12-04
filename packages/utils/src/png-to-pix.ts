import {
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, extname, join, parse, relative } from "node:path";
import { PNG } from "pngjs";

function pixels(file: string) {
  const bytes = readFileSync(file);
  if (bytes.length < 33 || bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")
    throw new Error(`${file}: expected PNG`);
  if (bytes[24] === 16) throw new Error(`${file}: 16-bit channels are unsupported`);
  // pngjs clears RGB for tRNS key colors. Decode the key separately to keep those editable pixels.
  let key: Buffer | undefined;
  const chunks = [bytes.subarray(0, 8)];
  for (let i = 8; i < bytes.length; ) {
    const end = i + 12 + bytes.readUInt32BE(i),
      type = bytes.toString("ascii", i + 4, i + 8);
    if (end > bytes.length) throw new Error(`${file}: truncated PNG`);
    if (type === "acTL" && bytes.readUInt32BE(i + 8) > 1)
      throw new Error("Export animated PNG frames individually");
    if (type === "tRNS" && (bytes[25] === 0 || bytes[25] === 2))
      key = bytes.subarray(i + 8, end - 4);
    else chunks.push(bytes.subarray(i, end));
    i = end;
  }
  const png = PNG.sync.read(key ? Buffer.concat(chunks) : bytes);
  if (key) {
    const samples = Array.from({ length: key.length / 2 }, (_, i) => key.readUInt16BE(i * 2));
    const rgb =
      samples.length === 1
        ? Array(3).fill(Math.round((samples[0] * 255) / (2 ** bytes[24] - 1)))
        : samples;
    for (let i = 0; i < png.data.length; i += 4)
      if (rgb.every((v, c) => png.data[i + c] === v)) png.data[i + 3] = 0;
  }
  return png;
}

export function convertPng(source: string, target: string, force = false) {
  const image = pixels(source),
    counts = new Map<number, number>();
  for (let i = 0; i < image.data.length; i += 4) {
    const value = image.data.readUInt32BE(i);
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const colors = [...counts].sort(([a, ac], [b, bc]) => bc - ac || a - b);
  const names = new Map([[0, "."]]);
  const palette = colors.map(([color], i) => {
    const hex = color
      .toString(16)
      .padStart(8, "0")
      .slice(0, (color & 255) === 255 ? 6 : 8);
    names.set(color, `c${i}`);
    return `  rgba_${hex} c${i} #${hex}`;
  });
  const rows = [
    "palette colors {",
    ...(palette.length ? palette : ["  clear c0 #00000000"]),
    "}",
    "",
    `sprite img_${parse(source).name.replace(/[^a-zA-Z0-9_]/gu, "_")} ${image.width}x${image.height} palette=colors {`,
  ];
  for (let y = 0; y < image.height; y++)
    rows.push(
      "  " +
        Array.from({ length: image.width }, (_, x) =>
          names.get(image.data.readUInt32BE(4 * (y * image.width + x))),
        ).join(" "),
    );
  const content = rows.concat("}", "").join("\n");
  mkdirSync(dirname(target), { recursive: true });
  const tmp = mkdtempSync(join(dirname(target), ".pix-")),
    file = join(tmp, "output");
  try {
    writeFileSync(file, content);
    if (force) renameSync(file, target);
    else
      try {
        linkSync(file, target);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        if (readFileSync(target, "utf8") !== content)
          throw new Error(`${target}: edited PIX exists (use --force to replace)`);
      }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

export function convertPath(source: string, target: string, force = false) {
  if (!statSync(source).isDirectory()) {
    if (extname(target).toLowerCase() !== ".pix")
      throw new Error("Single-file output must end in .pix");
    convertPng(source, target, force);
    return 1;
  }
  const files = readdirSync(source, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && extname(f.name).toLowerCase() === ".png")
    .map((f) => join(f.parentPath, f.name))
    .sort();
  if (!files.length) throw new Error(`${source}: no PNG files`);
  for (const file of files)
    convertPng(
      file,
      join(target, relative(source, dirname(file)), basename(file, extname(file)) + ".pix"),
      force,
    );
  return files.length;
}
