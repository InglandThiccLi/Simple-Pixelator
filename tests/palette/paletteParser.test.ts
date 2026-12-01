import { describe, expect, it } from "vitest";
import { parsePalFile, PaletteParseError, paletteNameFromFile } from "@/features/palettes/paletteParser";

function textBuffer(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer as ArrayBuffer;
}

describe("JASC-PAL parser", () => {
  it("parses a valid JASC palette", () => {
    const pal = ["JASC-PAL", "0100", "3", "255 0 0", "0 255 0", "0 0 255"].join("\r\n");
    const colors = parsePalFile(textBuffer(pal));
    expect(colors).toEqual([
      { r: 255, g: 0, b: 0 },
      { r: 0, g: 255, b: 0 },
      { r: 0, g: 0, b: 255 },
    ]);
  });

  it("respects the declared colour count", () => {
    const pal = ["JASC-PAL", "0100", "1", "10 20 30", "40 50 60"].join("\n");
    expect(parsePalFile(textBuffer(pal))).toEqual([{ r: 10, g: 20, b: 30 }]);
  });

  it("handles a leading BOM and whitespace", () => {
    const pal = "\uFEFF  JASC-PAL\n0100\n1\n1 2 3\n";
    expect(parsePalFile(textBuffer(pal))).toEqual([{ r: 1, g: 2, b: 3 }]);
  });

  it("rejects out-of-range channels", () => {
    const pal = "JASC-PAL\n0100\n1\n256 0 0\n";
    expect(() => parsePalFile(textBuffer(pal))).toThrow(PaletteParseError);
  });

  it("rejects garbage", () => {
    expect(() => parsePalFile(textBuffer("not a palette"))).toThrow(PaletteParseError);
  });
});

describe("RIFF PAL parser", () => {
  function buildRiffPal(entries: Array<[number, number, number]>): ArrayBuffer {
    const dataSize = 4 + entries.length * 4;
    const totalSize = 4 + 8 + dataSize; // "PAL " + chunk header + data
    const buffer = new ArrayBuffer(12 + 8 + dataSize);
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    const write = (offset: number, text: string) => {
      for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
    };
    write(0, "RIFF");
    view.setUint32(4, totalSize, true);
    write(8, "PAL ");
    write(12, "data");
    view.setUint32(16, dataSize, true);
    view.setUint16(20, 0x0300, true); // version
    view.setUint16(22, entries.length, true);
    entries.forEach(([r, g, b], i) => {
      const base = 24 + i * 4;
      bytes[base] = b; // RGBQUAD order
      bytes[base + 1] = g;
      bytes[base + 2] = r;
      bytes[base + 3] = 0;
    });
    return buffer;
  }

  it("parses a valid RIFF palette with RGBQUAD ordering", () => {
    const colors = parsePalFile(buildRiffPal([[255, 128, 0], [1, 2, 3]]));
    expect(colors).toEqual([
      { r: 255, g: 128, b: 0 },
      { r: 1, g: 2, b: 3 },
    ]);
  });

  it("rejects RIFF without a data chunk", () => {
    const buffer = new ArrayBuffer(20);
    const bytes = new Uint8Array(buffer);
    const write = (offset: number, text: string) => {
      for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
    };
    write(0, "RIFF");
    write(8, "PAL ");
    write(12, "junk");
    expect(() => parsePalFile(buffer)).toThrow(PaletteParseError);
  });
});

describe("paletteNameFromFile", () => {
  it("strips the extension", () => {
    expect(paletteNameFromFile("My Palette.pal")).toBe("My Palette");
    expect(paletteNameFromFile("sprite.png")).toBe("sprite");
    expect(paletteNameFromFile("noext")).toBe("noext");
  });
});