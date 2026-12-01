import type { PixelBuffer } from "@/types/image";
import type { RgbColor } from "@/types/palette";
import { PaletteMatcher, rgbToOklab, oklabDistanceSquared, type Oklab } from "@/features/palettes/paletteMatcher";

/**
 * Colour quantization (k-means in OKLab space) and palette snapping.
 * Fully transparent pixels are excluded from clustering and left untouched.
 */

const ALPHA_VISIBLE_THRESHOLD = 8;

interface Sample {
  lab: Oklab;
  weight: number;
}

function collectSamples(image: PixelBuffer, maxSamples: number): Sample[] {
  const { data, width, height } = image;
  const total = width * height;
  const stride = Math.max(1, Math.floor(total / maxSamples));
  const samples: Sample[] = [];
  for (let i = 0; i < total; i += stride) {
    const o = i * 4;
    if (data[o + 3] < ALPHA_VISIBLE_THRESHOLD) continue;
    samples.push({
      lab: rgbToOklab({ r: data[o], g: data[o + 1], b: data[o + 2] }),
      weight: 1,
    });
  }
  return samples;
}

/** Deterministic k-means++ seeding over OKLab samples. */
function seedCentroids(samples: Sample[], k: number): Oklab[] {
  const centroids: Oklab[] = [{ ...samples[0].lab }];
  const distances = new Float64Array(samples.length).fill(Infinity);
  let seed = 0x9e3779b9;
  const rand = () => {
    // xorshift32 for deterministic behaviour across runs
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0xffffffff;
  };
  while (centroids.length < k) {
    let totalWeight = 0;
    const last = centroids[centroids.length - 1];
    for (let i = 0; i < samples.length; i++) {
      const d = oklabDistanceSquared(samples[i].lab, last) * samples[i].weight;
      if (d < distances[i]) distances[i] = d;
      totalWeight += distances[i];
    }
    if (totalWeight <= 0) break; // all samples identical
    let target = rand() * totalWeight;
    let chosen = samples.length - 1;
    for (let i = 0; i < samples.length; i++) {
      target -= distances[i];
      if (target <= 0) {
        chosen = i;
        break;
      }
    }
    centroids.push({ ...samples[chosen].lab });
  }
  return centroids;
}

function labToRgb(lab: Oklab): RgbColor {
  const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  const toSrgb = (c: number) => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(c, 0), 1 / 2.4) - 0.055;
    return Math.max(0, Math.min(255, Math.round(v * 255)));
  };
  return { r: toSrgb(r), g: toSrgb(g), b: toSrgb(b) };
}

export interface QuantizeOptions {
  /** Target colour count (2–256). */
  colors: number;
  /** Maximum k-means iterations. */
  maxIterations?: number;
  /** Cap on sampled pixels for centroid fitting. */
  maxSamples?: number;
}

/** Reduce an image to at most `colors` colours via OKLab k-means. Returns a new buffer. */
export function quantizeImage(image: PixelBuffer, options: QuantizeOptions): PixelBuffer {
  const k = Math.max(2, Math.min(256, Math.round(options.colors)));
  const samples = collectSamples(image, options.maxSamples ?? 20000);
  const out = new Uint8ClampedArray(image.data); // copy, keeps alpha
  if (samples.length === 0) {
    return { width: image.width, height: image.height, data: out };
  }

  const effectiveK = Math.min(k, samples.length);
  let centroids = seedCentroids(samples, effectiveK);
  const maxIterations = options.maxIterations ?? 16;

  const assignments = new Int32Array(samples.length);
  for (let iter = 0; iter < maxIterations; iter++) {
    let changed = false;
    // assign
    for (let i = 0; i < samples.length; i++) {
      let best = 0;
      let bestDist = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = oklabDistanceSquared(samples[i].lab, centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
      if (assignments[i] !== best) {
        assignments[i] = best;
        changed = true;
      }
    }
    if (!changed && iter > 0) break;
    // update
    const sums = centroids.map(() => ({ L: 0, a: 0, b: 0, w: 0 }));
    for (let i = 0; i < samples.length; i++) {
      const acc = sums[assignments[i]];
      const { lab, weight } = samples[i];
      acc.L += lab.L * weight;
      acc.a += lab.a * weight;
      acc.b += lab.b * weight;
      acc.w += weight;
    }
    centroids = sums.map((acc, c) =>
      acc.w > 0
        ? { L: acc.L / acc.w, a: acc.a / acc.w, b: acc.b / acc.w }
        : centroids[c],
    );
  }

  const palette = centroids.map(labToRgb);
  return snapToPalette(image, palette);
}

/** Snap every visible pixel to the perceptually nearest palette colour. Returns a new buffer. */
export function snapToPalette(image: PixelBuffer, palette: readonly RgbColor[]): PixelBuffer {
  const matcher = new PaletteMatcher(palette);
  const out = new Uint8ClampedArray(image.data.length);
  const { data } = image;
  // Cache mappings for repeated colours — pixel art has few unique colours.
  const cache = new Map<number, RgbColor>();
  for (let o = 0; o < data.length; o += 4) {
    const alpha = data[o + 3];
    out[o + 3] = alpha;
    if (alpha < ALPHA_VISIBLE_THRESHOLD) {
      out[o] = 0;
      out[o + 1] = 0;
      out[o + 2] = 0;
      continue;
    }
    const key = (data[o] << 16) | (data[o + 1] << 8) | data[o + 2];
    let mapped = cache.get(key);
    if (!mapped) {
      mapped = matcher.nearest({ r: data[o], g: data[o + 1], b: data[o + 2] });
      cache.set(key, mapped);
    }
    out[o] = mapped.r;
    out[o + 1] = mapped.g;
    out[o + 2] = mapped.b;
  }
  return { width: image.width, height: image.height, data: out };
}

/** Count distinct visible RGB colours (ignores fully transparent pixels). */
export function countVisibleColors(image: PixelBuffer, cap = Infinity): number {
  const seen = new Set<number>();
  const { data } = image;
  for (let o = 0; o < data.length; o += 4) {
    if (data[o + 3] === 0) continue;
    seen.add((data[o] << 16) | (data[o + 1] << 8) | data[o + 2]);
    if (seen.size >= cap) return seen.size;
  }
  return seen.size;
}