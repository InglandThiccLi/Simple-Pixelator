import type { RgbColor } from "@/types/palette";

/**
 * Perceptual colour matching in OKLab space (Björn Ottosson, 2020).
 * d(c1, c2) = sqrt((L1-L2)^2 + (a1-a2)^2 + (b1-b2)^2)
 */

export interface Oklab {
  L: number;
  a: number;
  b: number;
}

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function rgbToOklab(color: RgbColor): Oklab {
  const r = srgbToLinear(color.r);
  const g = srgbToLinear(color.g);
  const b = srgbToLinear(color.b);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabDistanceSquared(x: Oklab, y: Oklab): number {
  const dl = x.L - y.L;
  const da = x.a - y.a;
  const db = x.b - y.b;
  return dl * dl + da * da + db * db;
}

/** Precomputed palette in OKLab space for repeated nearest-colour queries. */
export class PaletteMatcher {
  readonly colors: readonly RgbColor[];
  private readonly lab: Oklab[];

  constructor(colors: readonly RgbColor[]) {
    if (colors.length === 0) {
      throw new Error("PaletteMatcher requires at least one colour.");
    }
    this.colors = colors;
    this.lab = colors.map(rgbToOklab);
  }

  /** Index of the perceptually closest palette entry. */
  nearestIndex(color: RgbColor): number {
    const target = rgbToOklab(color);
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < this.lab.length; i++) {
      const dist = oklabDistanceSquared(target, this.lab[i]);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }

  nearest(color: RgbColor): RgbColor {
    return this.colors[this.nearestIndex(color)];
  }
}