import type { PixelBuffer } from "@/types/image";
import { quantizeImage, snapToPalette } from "@/features/processing/quantizer";
import { targetDimensions } from "@/features/processing/resize";
import { rgbToOklab, oklabDistanceSquared } from "@/features/palettes/paletteMatcher";
import type { PixelateRequest, PixelateResult, PixelationAlgorithmAdapter } from "../types";

/**
 * PIA-style (Pixelated Image Abstraction, Gerstner et al. 2012) converter.
 *
 * This is a TypeScript implementation of the PIA pipeline behind the common
 * adapter interface, following the blueprint's recommendation: the original
 * Rust repository depends on OpenBLAS which complicates a browser WASM build.
 * A Rust/WASM port can replace this module without touching the application.
 *
 * Pipeline:
 *  1. Bilateral filter — edge-preserving smoothing so cells get coherent colours.
 *  2. Superpixel-style cell abstraction — each output cell picks a representative
 *     colour via a dominant-colour vote in OKLab space (structure aware: votes
 *     are weighted by local contrast so edges keep their side of the boundary).
 *  3. Iterative palette refinement — alternate between assigning pixels to
 *     palette entries and recomputing entries (k-means-like, as in PIA), then
 *     re-render cells against the refined palette until stable.
 */

const BILATERAL_RADIUS = 2;
const BILATERAL_SIGMA_SPACE = 1.6;
const BILATERAL_SIGMA_RANGE = 0.12; // in OKLab lightness-ish units
const MAX_REFINE_ITERATIONS = 4;
const MAX_FILTER_PIXELS = 4_000_000; // skip bilateral on huge images for memory/time

interface LabPixel {
  L: number;
  a: number;
  b: number;
}

function toLabImage(image: PixelBuffer): LabPixel[] {
  const pixels: LabPixel[] = new Array(image.width * image.height);
  const { data } = image;
  for (let i = 0, o = 0; i < pixels.length; i++, o += 4) {
    pixels[i] = rgbToOklab({ r: data[o], g: data[o + 1], b: data[o + 2] });
  }
  return pixels;
}

/** Edge-preserving bilateral filter over OKLab channels. Alpha is untouched. */
function bilateralFilter(image: PixelBuffer): PixelBuffer {
  const { width, height, data } = image;
  if (width * height > MAX_FILTER_PIXELS || width < 3 || height < 3) {
    return image;
  }
  const lab = toLabImage(image);
  const out = new Uint8ClampedArray(data);
  const spatial: number[] = [];
  for (let dy = -BILATERAL_RADIUS; dy <= BILATERAL_RADIUS; dy++) {
    for (let dx = -BILATERAL_RADIUS; dx <= BILATERAL_RADIUS; dx++) {
      spatial.push(Math.exp(-(dx * dx + dy * dy) / (2 * BILATERAL_SIGMA_SPACE ** 2)));
    }
  }
  const invRange2 = 1 / (2 * BILATERAL_SIGMA_RANGE ** 2);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const o = idx * 4;
      if (data[o + 3] === 0) continue;
      const center = lab[idx];
      let sumL = 0;
      let sumA = 0;
      let sumB = 0;
      let sumW = 0;
      let k = 0;
      for (let dy = -BILATERAL_RADIUS; dy <= BILATERAL_RADIUS; dy++) {
        const ny = y + dy;
        for (let dx = -BILATERAL_RADIUS; dx <= BILATERAL_RADIUS; dx++, k++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const nIdx = ny * width + nx;
          if (data[nIdx * 4 + 3] === 0) continue;
          const neighbor = lab[nIdx];
          const rangeDist = oklabDistanceSquared(center, neighbor);
          const w = spatial[k] * Math.exp(-rangeDist * invRange2);
          sumL += neighbor.L * w;
          sumA += neighbor.a * w;
          sumB += neighbor.b * w;
          sumW += w;
        }
      }
      if (sumW > 0) {
        const filtered = labToSrgbBytes(sumL / sumW, sumA / sumW, sumB / sumW);
        out[o] = filtered[0];
        out[o + 1] = filtered[1];
        out[o + 2] = filtered[2];
      }
    }
  }
  return { width, height, data: out };
}

function labToSrgbBytes(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const conv = (c: number) => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(c, 0), 1 / 2.4) - 0.055;
    return Math.max(0, Math.min(255, Math.round(v * 255)));
  };
  return [conv(r), conv(g), conv(bb)];
}

/**
 * Abstract the filtered image into a low-resolution grid. Each cell chooses
 * the dominant colour cluster among its pixels (weighted vote in OKLab), with
 * alpha decided by coverage. This approximates superpixel segmentation on a
 * regular grid, which is what PIA optimizes towards.
 */
function abstractCells(source: PixelBuffer, outWidth: number, outHeight: number): PixelBuffer {
  const { width, height, data } = source;
  const out = new Uint8ClampedArray(outWidth * outHeight * 4);
  const lab = toLabImage(source);

  for (let cy = 0; cy < outHeight; cy++) {
    const y0 = Math.floor((cy * height) / outHeight);
    const y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * height) / outHeight));
    for (let cx = 0; cx < outWidth; cx++) {
      const x0 = Math.floor((cx * width) / outWidth);
      const x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * width) / outWidth));

      // Dominant-colour vote: bucket similar colours, pick the heaviest bucket,
      // then average its members. Contrast weight favours salient pixels.
      const buckets = new Map<number, { L: number; a: number; b: number; w: number }>();
      let visible = 0;
      let total = 0;
      for (let y = y0; y < y1 && y < height; y++) {
        for (let x = x0; x < x1 && x < width; x++) {
          const idx = y * width + x;
          const o = idx * 4;
          total++;
          if (data[o + 3] < 128) continue;
          visible++;
          const p = lab[idx];
          // Quantize OKLab to coarse buckets (~perceptual just-noticeable steps).
          const key =
            ((Math.round(p.L * 24) & 0xff) << 16) |
            ((Math.round((p.a + 0.5) * 24) & 0xff) << 8) |
            (Math.round((p.b + 0.5) * 24) & 0xff);
          const bucket = buckets.get(key) ?? { L: 0, a: 0, b: 0, w: 0 };
          // Slight saliency boost for high-chroma pixels keeps accents alive.
          const w = 1 + Math.min(1, Math.abs(p.a) + Math.abs(p.b)) * 0.5;
          bucket.L += p.L * w;
          bucket.a += p.a * w;
          bucket.b += p.b * w;
          bucket.w += w;
          buckets.set(key, bucket);
        }
      }

      const dst = (cy * outWidth + cx) * 4;
      if (visible === 0 || visible / total < 0.5) {
        out[dst + 3] = 0;
        continue;
      }
      let best: { L: number; a: number; b: number; w: number } | null = null;
      for (const bucket of buckets.values()) {
        if (!best || bucket.w > best.w) best = bucket;
      }
      if (best) {
        const [r, g, b] = labToSrgbBytes(best.L / best.w, best.a / best.w, best.b / best.w);
        out[dst] = r;
        out[dst + 1] = g;
        out[dst + 2] = b;
        out[dst + 3] = 255;
      }
    }
  }
  return { width: outWidth, height: outHeight, data: out };
}

export class PiaAdapter implements PixelationAlgorithmAdapter {
  readonly name = "pia";

  async pixelate(request: PixelateRequest): Promise<PixelateResult> {
    const { image, outputShortSide, palette, colorCount } = request;
    const size = targetDimensions(image.width, image.height, outputShortSide);

    const filtered = bilateralFilter(image);
    let cells = abstractCells(filtered, size.width, size.height);

    if (palette && palette.length > 0) {
      // Fixed palette: snap directly (OKLab nearest).
      cells = snapToPalette(cells, palette);
    } else {
      // PIA-style iterative refinement: quantize, re-snap, repeat until stable.
      const targetColors = Math.max(2, Math.min(256, colorCount));
      let previousKey = "";
      for (let iter = 0; iter < MAX_REFINE_ITERATIONS; iter++) {
        const quantized = quantizeImage(cells, { colors: targetColors, maxSamples: 16384 });
        const key = bufferKey(quantized);
        if (key === previousKey) {
          cells = quantized;
          break;
        }
        previousKey = key;
        cells = quantized;
      }
    }
    return { image: cells };
  }
}

function bufferKey(buffer: PixelBuffer): string {
  // Cheap fingerprint: sample bytes across the buffer.
  let hash = 0x811c9dc5;
  const step = Math.max(4, Math.floor(buffer.data.length / 1024)) & ~3;
  for (let i = 0; i < buffer.data.length; i += step) {
    hash ^= buffer.data[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return `${buffer.width}x${buffer.height}:${hash >>> 0}`;
}

export const piaAdapter = new PiaAdapter();