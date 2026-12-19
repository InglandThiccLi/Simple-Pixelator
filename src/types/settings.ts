export type ProcessingMode = "ai-pixel-art" | "general";
export type BackgroundRemovalMode = "connected" | "all";

export const OUTPUT_SIZES = [8, 16, 32, 64, 128, 256, 512] as const;
export type OutputSize = (typeof OUTPUT_SIZES)[number];

export const UPSCALE_FACTORS = [1, 2, 4, 8] as const;
export type UpscaleFactor = (typeof UPSCALE_FACTORS)[number];

export interface ProcessingSettings {
  mode: ProcessingMode;
  backgroundRemoval: boolean;
  backgroundRemovalMode: BackgroundRemovalMode;
  /** Palette id, or NO_PALETTE_ID for automatic quantization. */
  paletteId: string;
  /** Colour count for automatic quantization when paletteId is "none" (8–256). */
  colorCount: number;
  /** Length of the shorter side of the low-resolution output. */
  outputSize: OutputSize;
  upscale: UpscaleFactor;
}

export const DEFAULT_SETTINGS: ProcessingSettings = {
  mode: "ai-pixel-art",
  backgroundRemoval: false,
  backgroundRemovalMode: "connected",
  paletteId: "none",
  colorCount: 32,
  outputSize: 64,
  upscale: 1,
};

/** How an image was classified by the auto detector. */
export type ImageClassification =
  | "converted-pixel-art"
  | "recoverable-pixel-art"
  | "native-pixel-art"
  | "general";