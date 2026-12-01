import type { RgbColor } from "@/types/palette";

/**
 * Parse .pal files. The extension is shared by multiple formats, so the format
 * is identified by content:
 *  - JASC-PAL: plain text starting with "JASC-PAL"
 *  - RIFF PAL: binary starting with "RIFF" and containing "PAL "
 */

export class PaletteParseError extends Error {}

const MAX_COLORS = 4096;

export function parsePalFile(buffer: ArrayBuffer): RgbColor[] {
  const bytes = new Uint8Array(buffer);
  if (startsWithAscii(bytes, "JASC-PAL")) {
    return parseJascPal(new TextDecoder("utf-8").decode(bytes));
  }
  if (startsWithAscii(bytes, "RIFF") && containsAscii(bytes.subarray(0, 64), "PAL ")) {
    return parseRiffPal(bytes);
  }
  // Some JASC files start with a BOM or leading whitespace.
  const text = new TextDecoder("utf-8").decode(bytes).trimStart().replace(/^\uFEFF/, "");
  if (text.startsWith("JASC-PAL")) {
    return parseJascPal(text);
  }
  throw new PaletteParseError(
    "Unrecognised .pal format. Expected JASC-PAL text or RIFF PAL binary.",
  );
}

function startsWithAscii(bytes: Uint8Array, prefix: string): boolean {
  if (bytes.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[i] !== prefix.charCodeAt(i)) return false;
  }
  return true;
}

function containsAscii(bytes: Uint8Array, needle: string): boolean {
  outer: for (let i = 0; i <= bytes.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (bytes[i + j] !== needle.charCodeAt(j)) continue outer;
    }
    return true;
  }
  return false;
}

function parseJascPal(text: string): RgbColor[] {
  const lines = text
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines[0] !== "JASC-PAL") {
    throw new PaletteParseError("Invalid JASC-PAL header.");
  }
  // lines[1] is the version (usually 0100); lines[2] is the colour count.
  const declaredCount = Number.parseInt(lines[2] ?? "", 10);
  if (!Number.isFinite(declaredCount) || declaredCount <= 0) {
    throw new PaletteParseError("Invalid JASC-PAL colour count.");
  }
  const colors: RgbColor[] = [];
  for (let i = 3; i < lines.length && colors.length < declaredCount; i++) {
    const parts = lines[i].split(/\s+/).map((p) => Number.parseInt(p, 10));
    if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) {
      throw new PaletteParseError(`Invalid colour on line ${i + 1}: "${lines[i]}"`);
    }
    const [r, g, b] = parts;
    if ([r, g, b].some((n) => n < 0 || n > 255)) {
      throw new PaletteParseError(`Colour out of range on line ${i + 1}.`);
    }
    colors.push({ r, g, b });
  }
  if (colors.length === 0) {
    throw new PaletteParseError("Palette contains no colours.");
  }
  return colors.slice(0, MAX_COLORS);
}

function parseRiffPal(bytes: Uint8Array): RgbColor[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // RIFF header: "RIFF" <size:u32> "PAL " then chunks.
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    if (chunkId === "data") {
      // LOGPALETTE: palVersion u16, palNumEntries u16, then RGBQUAD entries (b,g,r,reserved).
      if (dataStart + 4 > bytes.length) {
        throw new PaletteParseError("Truncated RIFF PAL data chunk.");
      }
      const entryCount = view.getUint16(dataStart + 2, true);
      const count = Math.min(entryCount, Math.floor((chunkSize - 4) / 4), MAX_COLORS);
      if (count <= 0) {
        throw new PaletteParseError("RIFF PAL contains no colours.");
      }
      const colors: RgbColor[] = [];
      for (let i = 0; i < count; i++) {
        const base = dataStart + 4 + i * 4;
        if (base + 3 > bytes.length) break;
        colors.push({
          b: bytes[base],
          g: bytes[base + 1],
          r: bytes[base + 2],
        });
      }
      return colors.map(({ r, g, b }) => ({ r, g, b }));
    }
    offset = dataStart + chunkSize + (chunkSize % 2); // chunks are word-aligned
  }
  throw new PaletteParseError("RIFF PAL file has no data chunk.");
}

/** Strip the extension from a file name to use as the palette name. */
export function paletteNameFromFile(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}