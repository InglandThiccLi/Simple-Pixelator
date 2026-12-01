import { describe, expect, it } from "vitest";
import type { PixelBuffer } from "@/types/image";
import { piaAdapter } from "@algorithms/pia/adapter";
import { countVisibleColors } from "@/features/processing/quantizer";

function gradientImage(width: number, height: number): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      data[o] = Math.round((x / width) * 255);
      data[o + 1] = Math.round((y / height) * 255);
      data[o + 2] = 128;
      data[o + 3] = 255;
    }
  }
  return { width, height, data };
}

describe("PiaAdapter", () => {
  it("produces the requested short-side dimensions", async () => {
    const result = await piaAdapter.pixelate({
      image: gradientImage(200, 100),
      outputShortSide: 16,
      palette: null,
      colorCount: 8,
    });
    expect(result.image.height).toBe(16);
    expect(result.image.width).toBe(32);
  });

  it("limits colours with automatic quantization", async () => {
    const result = await piaAdapter.pixelate({
      image: gradientImage(128, 128),
      outputShortSide: 32,
      palette: null,
      colorCount: 8,
    });
    expect(countVisibleColors(result.image)).toBeLessThanOrEqual(8);
  });

  it("snaps to a fixed palette", async () => {
    const palette = [
      { r: 0, g: 0, b: 0 },
      { r: 255, g: 255, b: 255 },
    ];
    const result = await piaAdapter.pixelate({
      image: gradientImage(96, 96),
      outputShortSide: 16,
      palette,
      colorCount: 32,
    });
    const { data } = result.image;
    for (let o = 0; o < data.length; o += 4) {
      if (data[o + 3] === 0) continue;
      const isBlack = data[o] === 0 && data[o + 1] === 0 && data[o + 2] === 0;
      const isWhite = data[o] === 255 && data[o + 1] === 255 && data[o + 2] === 255;
      expect(isBlack || isWhite).toBe(true);
    }
  });

  it("keeps transparent regions transparent", async () => {
    const image = gradientImage(64, 64);
    // Make the left half fully transparent.
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 32; x++) {
        image.data[(y * 64 + x) * 4 + 3] = 0;
      }
    }
    const result = await piaAdapter.pixelate({
      image,
      outputShortSide: 16,
      palette: null,
      colorCount: 8,
    });
    // Left-half output cells should be transparent.
    let transparentCells = 0;
    for (let y = 0; y < result.image.height; y++) {
      const o = (y * result.image.width + 2) * 4;
      if (result.image.data[o + 3] === 0) transparentCells++;
    }
    expect(transparentCells).toBe(result.image.height);
  });
});