import type { RgbColor } from "@/types/palette";
import { decodeImageBlob } from "@/features/images/imageDecoder";
import { quantizeImage, countVisibleColors } from "@/features/processing/quantizer";

/**
 * Extract a palette from a PNG (or any decodable image):
 * collect unique visible colours; if more than 256, reduce via quantization.
 */

const MAX_PALETTE_COLORS = 256;

export interface ExtractedPalette {
  colors: RgbColor[];
  /** True when the source had >256 colours and was reduced. */
  reduced: boolean;
  originalColorCount: number;
}

export async function extractPaletteFromImage(
  blob: Blob,
  fileName: string,
): Promise<ExtractedPalette> {
  const decoded = await decodeImageBlob(blob, fileName);
  const { data } = decoded.buffer;

  const seen = new Map<number, RgbColor>();
  let capped = false;
  for (let o = 0; o < data.length; o += 4) {
    if (data[o + 3] === 0) continue; // ignore fully transparent pixels
    const key = (data[o] << 16) | (data[o + 1] << 8) | data[o + 2];
    if (!seen.has(key)) {
      if (seen.size >= MAX_PALETTE_COLORS + 1) {
        capped = true;
        break;
      }
      seen.set(key, { r: data[o], g: data[o + 1], b: data[o + 2] });
    }
  }

  if (!capped && seen.size <= MAX_PALETTE_COLORS) {
    if (seen.size === 0) {
      throw new Error("The image has no visible colours to extract.");
    }
    return {
      colors: [...seen.values()],
      reduced: false,
      originalColorCount: seen.size,
    };
  }

  // Too many colours: quantize down to 256 and take the resulting palette.
  const totalColors = countVisibleColors(decoded.buffer);
  const quantized = quantizeImage(decoded.buffer, {
    colors: MAX_PALETTE_COLORS,
    maxSamples: 30000,
  });
  const reducedSeen = new Map<number, RgbColor>();
  const q = quantized.data;
  for (let o = 0; o < q.length; o += 4) {
    if (q[o + 3] === 0) continue;
    const key = (q[o] << 16) | (q[o + 1] << 8) | q[o + 2];
    if (!reducedSeen.has(key)) {
      reducedSeen.set(key, { r: q[o], g: q[o + 1], b: q[o + 2] });
    }
  }
  return {
    colors: [...reducedSeen.values()].slice(0, MAX_PALETTE_COLORS),
    reduced: true,
    originalColorCount: totalColors,
  };
}