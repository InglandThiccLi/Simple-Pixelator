import type { PixelBuffer } from "@/types/image";

/** Nearest-neighbour upscale by an integer factor. Returns a new buffer. */
export function upscaleNearest(image: PixelBuffer, factor: number): PixelBuffer {
  if (!Number.isInteger(factor) || factor < 1) {
    throw new Error(`Invalid upscale factor: ${factor}`);
  }
  if (factor === 1) {
    return { width: image.width, height: image.height, data: new Uint8ClampedArray(image.data) };
  }
  const { width, height, data } = image;
  const outWidth = width * factor;
  const outHeight = height * factor;
  const out = new Uint8ClampedArray(outWidth * outHeight * 4);
  for (let y = 0; y < outHeight; y++) {
    const srcRow = Math.floor(y / factor) * width * 4;
    const dstRow = y * outWidth * 4;
    for (let x = 0; x < outWidth; x++) {
      const src = srcRow + Math.floor(x / factor) * 4;
      const dst = dstRow + x * 4;
      out[dst] = data[src];
      out[dst + 1] = data[src + 1];
      out[dst + 2] = data[src + 2];
      out[dst + 3] = data[src + 3];
    }
  }
  return { width: outWidth, height: outHeight, data: out };
}

/**
 * Compute output dimensions where the shorter side equals `shortSide`,
 * preserving aspect ratio. Both sides are at least 1.
 */
export function targetDimensions(
  width: number,
  height: number,
  shortSide: number,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) throw new Error("Invalid image dimensions.");
  if (width <= height) {
    return {
      width: shortSide,
      height: Math.max(1, Math.round((height / width) * shortSide)),
    };
  }
  return {
    width: Math.max(1, Math.round((width / height) * shortSide)),
    height: shortSide,
  };
}