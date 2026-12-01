import type { PixelBuffer } from "@/types/image";
import type { RgbColor } from "@/types/palette";

/**
 * Common interface for pixelation algorithms. Keeping algorithms behind this
 * interface lets us swap the PIA implementation (e.g. for a Rust/WASM port)
 * without touching the application.
 */

export interface PixelateRequest {
  image: PixelBuffer;
  /** Length of the shorter side of the low-resolution result. */
  outputShortSide: number;
  /** Fixed palette to snap to, or null for automatic quantization. */
  palette: readonly RgbColor[] | null;
  /** Colour count when palette is null (8–256). */
  colorCount: number;
}

export interface PixelateResult {
  /** Low-resolution pixel art (before upscaling). */
  image: PixelBuffer;
}

export interface PixelationAlgorithmAdapter {
  readonly name: string;
  pixelate(request: PixelateRequest): Promise<PixelateResult>;
}