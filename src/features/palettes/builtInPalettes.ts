import type { Palette, RgbColor } from "@/types/palette";

/**
 * Built-in palettes bundled locally (downloaded from lospec.com during development).
 * The JSON files live in public/palettes/built-in and are fetched once, then cached.
 */

interface LospecJson {
  name: string;
  author: string;
  colors: string[];
}

export const BUILT_IN_PALETTE_SLUGS = [
  "resurrect-64",
  "apollo",
  "endesga-32",
  "lospec500",
  "endesga-64",
  "cc-29",
  "slso8",
  "aap-64",
  "pear36",
  "oil-6",
  "vinik24",
] as const;

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid hex colour: ${hex}`);
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function rgbToHex(color: RgbColor): string {
  const to2 = (n: number) => n.toString(16).padStart(2, "0");
  return `${to2(color.r)}${to2(color.g)}${to2(color.b)}`;
}

let cache: Promise<Palette[]> | null = null;

export function loadBuiltInPalettes(): Promise<Palette[]> {
  if (!cache) {
    cache = Promise.all(
      BUILT_IN_PALETTE_SLUGS.map(async (slug) => {
        const url = `${import.meta.env.BASE_URL}palettes/built-in/${slug}.json`;
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`Failed to load built-in palette "${slug}" (${response.status})`);
        }
        const json = (await response.json()) as LospecJson;
        return {
          id: `builtin:${slug}`,
          name: json.name,
          author: json.author || undefined,
          source: "built-in",
          colors: json.colors.map(hexToRgb),
        } satisfies Palette;
      }),
    ).catch((error: unknown) => {
      cache = null;
      throw error;
    });
  }
  return cache;
}