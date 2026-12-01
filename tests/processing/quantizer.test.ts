import { describe, expect, it } from "vitest";
import type { PixelBuffer } from "@/types/image";
import { quantizeImage, snapToPalette, countVisibleColors } from "@/features/processing/quantizer";

function makeImage(pixels: Array<[number, number, number, number]>): PixelBuffer {
  const width = pixels.length;
  const data = new Uint8ClampedArray(width * 4);
  pixels.forEach(([r, g, b, a], i) => {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = a;
  });
  return { width, height: 1, data };
}

describe("snapToPalette", () => {
  it("maps colours to nearest palette entries and keeps alpha", () => {
    const image = makeImage([
      [250, 5, 5, 255],
      [5, 250, 5, 128],
      [0, 0, 0, 0],
    ]);
    const snapped = snapToPalette(image, [
      { r: 255, g: 0, b: 0 },
      { r: 0, g: 255, b: 0 },
    ]);
    expect([...snapped.data.slice(0, 4)]).toEqual([255, 0, 0, 255]);
    expect([...snapped.data.slice(4, 8)]).toEqual([0, 255, 0, 128]);
    expect(snapped.data[11]).toBe(0); // transparent stays transparent
  });

  it("does not mutate the source", () => {
    const image = makeImage([[10, 200, 10, 255]]);
    const before = [...image.data];
    snapToPalette(image, [{ r: 0, g: 0, b: 0 }]);
    expect([...image.data]).toEqual(before);
  });
});

describe("quantizeImage", () => {
  it("reduces a gradient to at most k colours", () => {
    const pixels: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 256; i++) pixels.push([i, i, i, 255]);
    const image = makeImage(pixels);
    const quantized = quantizeImage(image, { colors: 4 });
    expect(countVisibleColors(quantized)).toBeLessThanOrEqual(4);
  });

  it("keeps distinct well-separated clusters", () => {
    const pixels: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 50; i++) {
      pixels.push([255, 0, 0, 255], [0, 0, 255, 255]);
    }
    const quantized = quantizeImage(makeImage(pixels), { colors: 2 });
    expect(countVisibleColors(quantized)).toBe(2);
  });

  it("handles fully transparent images", () => {
    const image = makeImage([[0, 0, 0, 0], [0, 0, 0, 0]]);
    const quantized = quantizeImage(image, { colors: 8 });
    expect(quantized.data.every((byte) => byte === 0)).toBe(true);
  });

  it("is deterministic", () => {
    const pixels: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 128; i++) pixels.push([i * 2, 255 - i, i, 255]);
    const image = makeImage(pixels);
    const a = quantizeImage(image, { colors: 8 });
    const b = quantizeImage(image, { colors: 8 });
    expect([...a.data]).toEqual([...b.data]);
  });
});

describe("countVisibleColors", () => {
  it("ignores transparent pixels and respects the cap", () => {
    const image = makeImage([
      [1, 1, 1, 255],
      [1, 1, 1, 255],
      [2, 2, 2, 255],
      [9, 9, 9, 0],
    ]);
    expect(countVisibleColors(image)).toBe(2);
    expect(countVisibleColors(image, 1)).toBe(1);
  });
});