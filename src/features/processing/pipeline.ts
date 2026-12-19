import type { PixelBuffer } from "@/types/image";
import type { ImageClassification, ProcessingSettings } from "@/types/settings";
import type { RgbColor } from "@/types/palette";
import { classifyImage } from "./classifier";
import { recoverGrid, convertToPixelArt } from "@algorithms/xprite/adapter";
import { piaAdapter } from "@algorithms/pia/adapter";
import { snapToPalette, quantizeImage } from "./quantizer";
import { removeBackground } from "./removeBackground";
import { upscaleNearest } from "./resize";

/**
 * Full per-image processing pipeline. Runs inside a Web Worker:
 * classify → select algorithm → pixelate → colour mapping → upscale.
 */

export interface PipelineRequest {
  image: PixelBuffer;
  settings: ProcessingSettings;
  /** Resolved palette colours, or null when paletteId is "none". */
  palette: readonly RgbColor[] | null;
}

export interface PipelineResult {
  /** Final upscaled PNG-ready buffer. */
  image: PixelBuffer;
  pixelWidth: number;
  pixelHeight: number;
  classification: ImageClassification;
  reasons: string[];
}

export async function runPipeline(request: PipelineRequest): Promise<PipelineResult> {
  const { image, settings, palette } = request;
  const { mode, outputSize, colorCount, upscale } = settings;

  let classification: ImageClassification;
  let reasons: string[] = [];
  let lowRes: PixelBuffer;

  if (mode === "general") {
    classification = "general";
    reasons = ["manual mode: general"];
    const result = await piaAdapter.pixelate({
      image,
      outputShortSide: outputSize,
      palette,
      colorCount,
    });
    lowRes = result.image;
  } else {
    // auto or ai-pixel-art: try grid recovery first.
    const detected = await classifyImage(image);
    classification = detected.classification;
    reasons = ["manual mode: AI pixel art", ...detected.reasons];

    if (classification === "recoverable-pixel-art" && detected.grid) {
      try {
        lowRes = await recoverGrid(image, detected.grid, palette, colorCount);
      } catch (error) {
        // Blueprint fallback: general conversion at the selected output size.
        reasons.push(
          `grid recovery failed (${error instanceof Error ? error.message : String(error)}), fell back to conversion`,
        );
        classification = "general";
        const result = await piaAdapter.pixelate({
          image,
          outputShortSide: outputSize,
          palette,
          colorCount,
        });
        lowRes = result.image;
      }
    } else if (classification === "native-pixel-art") {
      // Preserve the logical pixel grid; only apply colour mapping.
      lowRes =
        palette && palette.length > 0
          ? snapToPalette(image, palette)
          : quantizeImage(image, { colors: colorCount });
    } else {
      if (mode === "ai-pixel-art") {
        // Manual AI mode but no recoverable grid: Xprite Convert fallback.
        classification = "converted-pixel-art";
        reasons.push("no reliable grid; using Xprite Convert at selected output size");
        lowRes = await convertToPixelArt(image, outputSize, palette, colorCount);
      } else {
        const result = await piaAdapter.pixelate({
          image,
          outputShortSide: outputSize,
          palette,
          colorCount,
        });
        lowRes = result.image;
      }
    }
  }

  if (settings.backgroundRemoval) {
    lowRes = removeBackground(lowRes, settings.backgroundRemovalMode);
  }

  const final = upscaleNearest(lowRes, upscale);
  return {
    image: final,
    pixelWidth: lowRes.width,
    pixelHeight: lowRes.height,
    classification,
    reasons,
  };
}