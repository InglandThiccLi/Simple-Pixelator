import { describe, expect, it } from "vitest";
import { toPngFileName, dedupeFileNames, formatBytes, isAcceptedImage } from "@/features/images/imageUtils";

describe("toPngFileName", () => {
  it("replaces extensions", () => {
    expect(toPngFileName("photo.jpg")).toBe("photo.png");
    expect(toPngFileName("sprite.webp")).toBe("sprite.png");
    expect(toPngFileName("noext")).toBe("noext.png");
    expect(toPngFileName("archive.tar.gz")).toBe("archive.tar.png");
  });
});

describe("dedupeFileNames", () => {
  it("appends counters to duplicates", () => {
    expect(dedupeFileNames(["a.png", "b.png", "a.png", "a.png"])).toEqual([
      "a.png",
      "b.png",
      "a (1).png",
      "a (2).png",
    ]);
  });
});

describe("formatBytes", () => {
  it("formats human-readable sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});

describe("isAcceptedImage", () => {
  it("accepts supported extensions", () => {
    for (const name of ["a.jpg", "b.PNG", "c.heic", "d.tiff", "e.avif", "f.gif"]) {
      expect(isAcceptedImage(new File([], name))).toBe(true);
    }
  });

  it("rejects non-images", () => {
    expect(isAcceptedImage(new File([], "notes.txt"))).toBe(false);
    expect(isAcceptedImage(new File([], "palette.pal"))).toBe(false);
  });
});