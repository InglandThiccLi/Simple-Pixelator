import {
  CellColorPicker,
  PixelationMode,
  detectWithAlgorithm,
  PixelationAlgorithm,
  pixelateImage,
  preloadWasm,
  type PixelGridAnalysis,
} from "@xprite/pixelate";
import type { PixelBuffer } from "@/types/image";
import type { RgbColor } from "@/types/palette";
import { targetDimensions } from "@/features/processing/resize";
import { snapToPalette, quantizeImage } from "@/features/processing/quantizer";

/**
 * Adapter around @xprite/pixelate (MIT, TypeScript + WebAssembly).
 * Two paths:
 *  - RecoverGrid: restore the true pixel grid of enlarged/AI pixel art.
 *  - Convert: turn a general image into pixel art at a chosen size (fallback).
 */

let wasmReady: Promise<void> | null = null;

export function ensureXpriteWasm(): Promise<void> {
  if (!wasmReady) {
    wasmReady = preloadWasm().catch((error: unknown) => {
      wasmReady = null;
      throw error;
    });
  }
  return wasmReady;
}

export async function detectGrid(image: PixelBuffer): Promise<PixelGridAnalysis> {
  await ensureXpriteWasm();
  return detectWithAlgorithm(image, PixelationAlgorithm.Auto);
}

function applyColors(
  image: PixelBuffer,
  palette: readonly RgbColor[] | null,
  colorCount: number,
): PixelBuffer {
  if (palette && palette.length > 0) {
    return snapToPalette(image, palette);
  }
  return quantizeImage(image, { colors: colorCount });
}

/** Recover the native pixel grid. Throws when the grid is not reliable. */
export async function recoverGrid(
  image: PixelBuffer,
  grid: PixelGridAnalysis,
  palette: readonly RgbColor[] | null,
  colorCount: number,
): Promise<PixelBuffer> {
  await ensureXpriteWasm();
  const art = pixelateImage(image, {
    mode: PixelationMode.RecoverGrid,
    grid,
    colorPicker: CellColorPicker.TwoStage,
    paletteSnap: { adaptive: true },
  });
  return applyColors(art, palette, colorCount);
}

/** Convert any image to pixel art at the requested short-side size. */
export async function convertToPixelArt(
  image: PixelBuffer,
  outputShortSide: number,
  palette: readonly RgbColor[] | null,
  colorCount: number,
): Promise<PixelBuffer> {
  await ensureXpriteWasm();
  const size = targetDimensions(image.width, image.height, outputShortSide);
  const art = pixelateImage(image, {
    mode: PixelationMode.Convert,
    targetSize: size,
    colorPicker: CellColorPicker.TwoStage,
  });
  return applyColors(art, palette, colorCount);
}