import { get, set, del, createStore } from "idb-keyval";
import type { Palette } from "@/types/palette";

/** Custom palettes persist in IndexedDB (metadata + colours together, small). */

const paletteStore = createStore("simple-pixelator-palettes", "palettes");

const INDEX_KEY = "custom-palette-index";

export async function listCustomPalettes(): Promise<Palette[]> {
  const ids = (await get<string[]>(INDEX_KEY, paletteStore)) ?? [];
  const palettes = await Promise.all(ids.map((id) => get<Palette>(id, paletteStore)));
  return palettes.filter((p): p is Palette => Boolean(p));
}

export async function saveCustomPalette(palette: Palette): Promise<void> {
  await set(palette.id, palette, paletteStore);
  const ids = (await get<string[]>(INDEX_KEY, paletteStore)) ?? [];
  if (!ids.includes(palette.id)) {
    await set(INDEX_KEY, [...ids, palette.id], paletteStore);
  }
}

export async function deleteCustomPalette(id: string): Promise<void> {
  await del(id, paletteStore);
  const ids = (await get<string[]>(INDEX_KEY, paletteStore)) ?? [];
  await set(
    INDEX_KEY,
    ids.filter((existing) => existing !== id),
    paletteStore,
  );
}