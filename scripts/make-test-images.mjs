// Generates synthetic test images (no external deps): writes PNGs using zlib.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

const OUT = process.argv[2] ?? ".";
mkdirSync(OUT, { recursive: true });

function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let crc = -1;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// 1) Fake AI pixel art: 16x16 sprite upscaled ~13x with jitter + anti-aliasing-ish noise.
{
  const grid = 16;
  const palette = [
    [0, 0, 0, 0],
    [40, 40, 60, 255],
    [220, 60, 60, 255],
    [240, 200, 120, 255],
    [80, 160, 220, 255],
    [250, 250, 250, 255],
  ];
  // Simple symmetric creature.
  const sprite = [];
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let y = 0; y < grid; y++) {
    const row = [];
    for (let x = 0; x < grid / 2; x++) {
      const dx = x - grid / 4;
      const dy = y - grid / 2;
      const inside = dx * dx * 0.8 + dy * dy < 30;
      let c = 0;
      if (inside) {
        c = 2;
        if (y < 5) c = 4;
        if (y === 6 && (x === 2 || x === 3)) c = 5;
        if (y === 7 && (x === 2 || x === 3)) c = 1;
        if (rand() < 0.15) c = 3;
      }
      row.push(c);
    }
    sprite.push([...row, ...row.slice().reverse()]);
  }
  const scale = 13;
  const size = grid * scale;
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Slight wobble to mimic AI inconsistency.
      const wob = Math.round(Math.sin(y / 17) * 1.5);
      const gx = Math.min(grid - 1, Math.max(0, Math.floor((x + wob) / scale)));
      const gy = Math.min(grid - 1, Math.floor(y / scale));
      let [r, g, b, a] = palette[sprite[gy][gx]];
      // Blend near cell borders (fake anti-aliasing).
      const fx = ((x + wob) % scale) / scale;
      const fy = (y % scale) / scale;
      if (fx < 0.12 || fy < 0.12) {
        const nx = Math.min(grid - 1, gx + (fx < 0.12 ? -1 : 0));
        const ny = Math.min(grid - 1, gy + (fy < 0.12 ? -1 : 0));
        const [nr, ng, nb, na] = palette[sprite[Math.max(0, ny)][Math.max(0, nx)]];
        r = (r + nr) >> 1; g = (g + ng) >> 1; b = (b + nb) >> 1; a = (a + na) >> 1;
      }
      const o = (y * size + x) * 4;
      rgba[o] = r; rgba[o + 1] = g; rgba[o + 2] = b; rgba[o + 3] = a;
    }
  }
  writeFileSync(`${OUT}/fake-ai-sprite.png`, encodePng(size, size, rgba));
}

// 2) General image: smooth gradient landscape with sun and hills.
{
  const w = 320, h = 200;
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = y / h;
      let r = Math.round(30 + 180 * (1 - t));
      let g = Math.round(90 + 120 * (1 - t));
      let b = Math.round(180 + 60 * t);
      // Sun
      const dx = x - 240, dy = y - 50;
      if (dx * dx + dy * dy < 900) { r = 255; g = 230; b = 120; }
      // Hills
      const hill = 140 + Math.sin(x / 40) * 18;
      if (y > hill) { r = 40; g = Math.round(110 + 30 * Math.sin(x / 25)); b = 60; }
      const hill2 = 170 + Math.cos(x / 30) * 10;
      if (y > hill2) { r = 25; g = 80; b = 45; }
      const o = (y * w + x) * 4;
      rgba[o] = r; rgba[o + 1] = g; rgba[o + 2] = b; rgba[o + 3] = 255;
    }
  }
  writeFileSync(`${OUT}/general-landscape.png`, encodePng(w, h, rgba));
}

// 3) Native pixel art: crisp 24x24, few colours.
{
  const grid = 24;
  const rgba = Buffer.alloc(grid * grid * 4);
  const cols = [[18, 18, 26], [230, 80, 60], [250, 210, 100], [90, 180, 120]];
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const border = x === 0 || y === 0 || x === grid - 1 || y === grid - 1;
      const checker = ((x >> 2) + (y >> 2)) % 2;
      const c = border ? cols[0] : cols[1 + checker];
      const o = (y * grid + x) * 4;
      rgba[o] = c[0]; rgba[o + 1] = c[1]; rgba[o + 2] = c[2]; rgba[o + 3] = 255;
    }
  }
  writeFileSync(`${OUT}/native-pixel.png`, encodePng(grid, grid, rgba));
}

console.log("test images written to", OUT);