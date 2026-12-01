import { describe, expect, it } from "vitest";
import { PaletteMatcher, rgbToOklab, oklabDistanceSquared } from "@/features/palettes/paletteMatcher";

describe("OKLab conversion", () => {
  it("maps white near L=1, a=b=0", () => {
    const white = rgbToOklab({ r: 255, g: 255, b: 255 });
    expect(white.L).toBeCloseTo(1, 2);
    expect(Math.abs(white.a)).toBeLessThan(0.001);
    expect(Math.abs(white.b)).toBeLessThan(0.001);
  });

  it("maps black to zero", () => {
    const black = rgbToOklab({ r: 0, g: 0, b: 0 });
    expect(black.L).toBeCloseTo(0, 5);
  });

  it("distance is symmetric and zero for identical colours", () => {
    const red = rgbToOklab({ r: 200, g: 30, b: 30 });
    expect(oklabDistanceSquared(red, red)).toBe(0);
    const blue = rgbToOklab({ r: 30, g: 30, b: 200 });
    expect(oklabDistanceSquared(red, blue)).toBeCloseTo(oklabDistanceSquared(blue, red), 10);
  });
});

describe("PaletteMatcher", () => {
  const palette = [
    { r: 0, g: 0, b: 0 },
    { r: 255, g: 255, b: 255 },
    { r: 255, g: 0, b: 0 },
    { r: 0, g: 255, b: 0 },
    { r: 0, g: 0, b: 255 },
  ];

  it("snaps exact colours to themselves", () => {
    const matcher = new PaletteMatcher(palette);
    expect(matcher.nearest({ r: 255, g: 0, b: 0 })).toEqual({ r: 255, g: 0, b: 0 });
    expect(matcher.nearestIndex({ r: 0, g: 0, b: 0 })).toBe(0);
  });

  it("snaps near colours perceptually", () => {
    const matcher = new PaletteMatcher(palette);
    expect(matcher.nearest({ r: 250, g: 248, b: 252 })).toEqual({ r: 255, g: 255, b: 255 });
    expect(matcher.nearest({ r: 200, g: 20, b: 25 })).toEqual({ r: 255, g: 0, b: 0 });
    expect(matcher.nearest({ r: 10, g: 12, b: 8 })).toEqual({ r: 0, g: 0, b: 0 });
  });

  it("prefers perceptually close greys over saturated colours", () => {
    const matcher = new PaletteMatcher([
      { r: 128, g: 128, b: 128 },
      { r: 255, g: 0, b: 0 },
    ]);
    expect(matcher.nearest({ r: 130, g: 129, b: 127 })).toEqual({ r: 128, g: 128, b: 128 });
  });

  it("throws on empty palette", () => {
    expect(() => new PaletteMatcher([])).toThrow();
  });
});