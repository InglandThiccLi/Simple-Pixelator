import type { PixelBuffer } from "@/types/image";
import type { ImageClassification } from "@/types/settings";
import { detectGrid } from "@algorithms/xprite/adapter";
import { countVisibleColors } from "./quantizer";

/**
 * Automatic image classification
 *  - recoverable-pixel-art: a consistent enlarged pixel grid was detected.
 *  - native-pixel-art: no reliable grid, but few colours and blocky structure.
 */

export interface ClassificationResult {
  classification: ImageClassification;
  /** Detected grid when classification is recoverable-pixel-art. */
  grid?: Awaited<ReturnType<typeof detectGrid>>;
  reasons: string[];
}

/** Fraction of horizontally adjacent pixel pairs with exactly equal colour. */
export function flatNeighborRatio(image: PixelBuffer): number {
  const { data, width, height } = image;
  const pixels = width * height;
  let same = 0;
  let compared = 0;
  const step = Math.max(1, Math.floor(pixels / 100_000));
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width - 1; x += step) {
      const o = (y * width + x) * 4;
      const n = o + 4;
      if (data[o + 3] === 0 || data[n + 3] === 0) continue;
      compared++;
      if (data[o] === data[n] && data[o + 1] === data[n + 1] && data[o + 2] === data[n + 2]) {
        same++;
      }
    }
  }
  return compared > 0 ? same / compared : 0;
}

/** Detect whether an ungridded image still looks like native (1x) pixel art. */
export function looksLikeNativePixelArt(image: PixelBuffer): { yes: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const pixels = image.width * image.height;
  const colorCap = Math.max(64, Math.min(256, Math.floor(pixels * 0.02)));
  const colors = countVisibleColors(image, colorCap + 1);
  const fewColors = colors <= colorCap;
  if (fewColors) reasons.push(`only ${colors} distinct colours`);

  // Pixel art has long flat runs and sharp edges; photos have gradients.
  const flatRatio = flatNeighborRatio(image);
  const blocky = flatRatio >= 0.7;
  if (blocky) reasons.push(`${Math.round(flatRatio * 100)}% flat horizontal neighbours`);

  return { yes: fewColors && blocky, reasons };
}

export async function classifyImage(image: PixelBuffer): Promise<ClassificationResult> {
  const grid = await detectGrid(image);
  const native = looksLikeNativePixelArt(image);

  if (grid.reliable) {
    // A reliable grid whose cells are ~1 source pixel means the image is
    // already native pixel art — preserve it instead of "recovering" it.
    const cellArea = grid.cellWidth * grid.cellHeight;
    const coversImage = grid.width * grid.height >= image.width * image.height * 0.8;
    if (cellArea <= 2.5 || coversImage) {
      return {
        classification: "native-pixel-art",
        reasons: ["detected grid is already ~1×"],
      };
    }
    // Guard against spurious fine grids on smooth images: a genuine enlarged
    // grid has few colours per cell and a plausible cell size (≥ 2px).
    if (grid.cellWidth >= 2 && grid.cellHeight >= 2) {
      return {
        classification: "recoverable-pixel-art",
        grid,
        reasons: [
          `consistent ${grid.width}×${grid.height} grid (cell ≈ ${grid.cellWidth.toFixed(1)}×${grid.cellHeight.toFixed(1)} px)`,
        ],
      };
    }
  }
  return { classification: "native-pixel-art", reasons: native.reasons };
}