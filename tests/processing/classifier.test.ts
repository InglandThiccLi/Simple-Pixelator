import { describe, expect, it } from "vitest";
import type { PixelBuffer } from "@/types/image";
import { looksLikeNativePixelArt } from "@/features/processing/classifier";

/** Build a solid-block image from a small grid scaled by `scale`. */
function blockImage(grid: number[][], scale: number): PixelBuffer {
  const gh = grid.length;
  const gw = grid[0].length;
  const width = gw * scale;
  const height = gh * scale;
  const data = new Uint8ClampedArray(width * height * 4);
  const colors = [
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 255],
    [255, 255, 0],
  ];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = colors[grid[Math.floor(y / scale)][Math.floor(x / scale)]];
      const o = (y * width + x) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    }
  }
  return { width, height, data };
}

function noiseImage(width: number, height: number): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  let seed = 12345;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let o = 0; o < data.length; o += 4) {
    data[o] = Math.floor(rand() * 256);
    data[o + 1] = Math.floor(rand() * 256);
    data[o + 2] = Math.floor(rand() * 256);
    data[o + 3] = 255;
  }
  return { width, height, data };
}

describe("looksLikeNativePixelArt", () => {
  it("accepts a small flat-colour image", () => {
    const grid = [
      [0, 0, 0, 0, 1, 1, 1, 1],
      [0, 0, 0, 0, 1, 1, 1, 1],
      [0, 0, 0, 0, 1, 1, 1, 1],
      [0, 0, 0, 0, 1, 1, 1, 1],
      [2, 2, 2, 2, 3, 3, 3, 3],
      [2, 2, 2, 2, 3, 3, 3, 3],
      [2, 2, 2, 2, 3, 3, 3, 3],
      [2, 2, 2, 2, 3, 3, 3, 3],
    ];
    const result = looksLikeNativePixelArt(blockImage(grid, 1));
    expect(result.yes).toBe(true);
  });

  it("rejects photographic noise", () => {
    const result = looksLikeNativePixelArt(noiseImage(64, 64));
    expect(result.yes).toBe(false);
  });
});