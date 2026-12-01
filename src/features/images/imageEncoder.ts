import type { PixelBuffer } from "@/types/image";

/** Encode an RGBA buffer as a PNG blob using OffscreenCanvas (worker-safe). */
export async function encodePng(buffer: PixelBuffer): Promise<Blob> {
  const canvas = new OffscreenCanvas(buffer.width, buffer.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not acquire a 2D context for PNG encoding.");
  // Copy into a fresh ArrayBuffer-backed array: ImageData rejects SharedArrayBuffer typing.
  const bytes = new Uint8ClampedArray(buffer.data.length);
  bytes.set(buffer.data);
  const imageData = new ImageData(bytes, buffer.width, buffer.height);
  ctx.putImageData(imageData, 0, 0);
  return canvas.convertToBlob({ type: "image/png" });
}