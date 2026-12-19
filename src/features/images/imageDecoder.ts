import type { PixelBuffer } from "@/types/image";

/**
 * Image decoding. Browser decoders cover JPG/PNG/WebP/AVIF/GIF (first frame).
 */

export class ImageDecodeError extends Error {}


export interface DecodedImage {
  buffer: PixelBuffer;
  width: number;
  height: number;
}

export async function decodeImageBlob(blob: Blob, fileName: string): Promise<DecodedImage> {
  let source = blob;

  try {
    const bitmap = await createImageBitmap(source);
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new ImageDecodeError("Could not acquire a 2D context.");
      ctx.drawImage(bitmap, 0, 0);
      const imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      return {
        buffer: {
          width: imageData.width,
          height: imageData.height,
          data: imageData.data,
        },
        width: bitmap.width,
        height: bitmap.height,
      };
    } finally {
      bitmap.close();
    }
  } catch (error) {
    if (error instanceof ImageDecodeError) throw error;
    throw new ImageDecodeError(
      `Browser could not decode "${fileName}". The format may be unsupported.`,
    );
  }
}

/** Probe dimensions without keeping pixel data (used at upload time). */
export async function probeImageDimensions(
  blob: Blob,
  fileName: string,
): Promise<{ width: number; height: number }> {
  const decoded = await decodeImageBlob(blob, fileName);
  return { width: decoded.width, height: decoded.height };
}