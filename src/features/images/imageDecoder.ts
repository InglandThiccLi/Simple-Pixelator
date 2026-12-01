import type { PixelBuffer } from "@/types/image";

/**
 * Image decoding. Browser decoders cover JPG/PNG/WebP/AVIF/GIF (first frame).
 * HEIC and TIFF get dedicated decoders (justified exception to the
 * no-extra-dependencies rule, per the blueprint).
 */

export class ImageDecodeError extends Error {}

const HEIC_MIME = /\.(heic|heif)$/i;
const TIFF_MIME = /\.(tif|tiff)$/i;

export interface DecodedImage {
  buffer: PixelBuffer;
  width: number;
  height: number;
}

export async function decodeImageBlob(blob: Blob, fileName: string): Promise<DecodedImage> {
  let source = blob;
  if (HEIC_MIME.test(fileName) || blob.type === "image/heic" || blob.type === "image/heif") {
    source = await decodeHeicToPng(blob);
  } else if (TIFF_MIME.test(fileName) || blob.type === "image/tiff") {
    const buffer = await decodeTiff(await blob.arrayBuffer());
    return { buffer, width: buffer.width, height: buffer.height };
  }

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

async function decodeHeicToPng(blob: Blob): Promise<Blob> {
  try {
    const { default: heic2any } = await import("heic2any");
    const result = await heic2any({ blob, toType: "image/png" });
    return Array.isArray(result) ? result[0] : result;
  } catch (error) {
    throw new ImageDecodeError(
      `HEIC decoding failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

async function decodeTiff(arrayBuffer: ArrayBuffer): Promise<PixelBuffer> {
  try {
    const UTIF = await import("utif");
    const ifds = UTIF.decode(arrayBuffer);
    if (ifds.length === 0) throw new Error("no images in TIFF");
    UTIF.decodeImage(arrayBuffer, ifds[0]);
    const rgba = UTIF.toRGBA8(ifds[0]);
    return {
      width: ifds[0].width,
      height: ifds[0].height,
      data: new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength),
    };
  } catch (error) {
    throw new ImageDecodeError(
      `TIFF decoding failed: ${error instanceof Error ? error.message : String(error)}`,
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