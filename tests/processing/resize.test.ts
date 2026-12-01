import { describe, expect, it } from "vitest";
import { upscaleNearest, targetDimensions } from "@/features/processing/resize";
import type { PixelBuffer } from "@/types/image";

describe("upscaleNearest", () => {
  const image: PixelBuffer = {
    width: 2,
    height: 1,
    data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 128]),
  };

  it("factor 1 returns an identical copy", () => {
    const out = upscaleNearest(image, 1);
    expect(out.width).toBe(2);
    expect([...out.data]).toEqual([...image.data]);
    expect(out.data).not.toBe(image.data);
  });

  it("factor 2 replicates each pixel into a 2x2 block", () => {
    const out = upscaleNearest(image, 2);
    expect(out.width).toBe(4);
    expect(out.height).toBe(2);
    // Row 0: red red blue blue
    expect([...out.data.slice(0, 4)]).toEqual([255, 0, 0, 255]);
    expect([...out.data.slice(4, 8)]).toEqual([255, 0, 0, 255]);
    expect([...out.data.slice(8, 12)]).toEqual([0, 0, 255, 128]);
    // Row 1 identical to row 0
    expect([...out.data.slice(16, 32)]).toEqual([...out.data.slice(0, 16)]);
  });

  it("preserves alpha exactly (no interpolation)", () => {
    const out = upscaleNearest(image, 4);
    const alphas = new Set<number>();
    for (let o = 3; o < out.data.length; o += 4) alphas.add(out.data[o]);
    expect([...alphas].sort()).toEqual([128, 255]);
  });

  it("rejects invalid factors", () => {
    expect(() => upscaleNearest(image, 0)).toThrow();
    expect(() => upscaleNearest(image, 1.5)).toThrow();
  });
});

describe("targetDimensions", () => {
  it("sets the shorter side and preserves aspect ratio", () => {
    expect(targetDimensions(1000, 500, 64)).toEqual({ width: 128, height: 64 });
    expect(targetDimensions(500, 1000, 64)).toEqual({ width: 64, height: 128 });
    expect(targetDimensions(100, 100, 32)).toEqual({ width: 32, height: 32 });
  });

  it("never produces a zero side for extreme aspect ratios", () => {
    const dims = targetDimensions(10000, 3, 8);
    expect(dims.height).toBe(8);
    expect(dims.width).toBeGreaterThanOrEqual(1);
  });
});