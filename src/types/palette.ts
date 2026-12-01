/** An RGB colour with byte channels. */
export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export type PaletteSource = "built-in" | "pal-file" | "png-extract";

export interface Palette {
  id: string;
  name: string;
  author?: string;
  source: PaletteSource;
  colors: RgbColor[];
  /** Creation timestamp for custom palettes (ms since epoch). */
  createdAt?: number;
}

/** Sentinel palette id meaning "no fixed palette, quantize automatically". */
export const NO_PALETTE_ID = "none";