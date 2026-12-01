import type { ImageClassification, ProcessingSettings } from "./settings";

export type ImageJobStatus = "queued" | "processing" | "done" | "failed";

/** Metadata for an uploaded image. The blob lives in IndexedDB under `input:{id}`. */
export interface InputImage {
  id: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  byteSize: number;
  addedAt: number;
  status: ImageJobStatus;
  error?: string;
}

/** Metadata for a processed image. The PNG blob lives in IndexedDB under `output:{id}`. */
export interface OutputImage {
  id: string;
  inputId: string;
  fileName: string;
  width: number;
  height: number;
  /** Low-resolution dimensions before upscaling. */
  pixelWidth: number;
  pixelHeight: number;
  byteSize: number;
  createdAt: number;
  classification: ImageClassification;
  settings: ProcessingSettings;
  paletteName: string;
}

export interface ProcessingFailure {
  inputId: string;
  fileName: string;
  reason: string;
}

/** RGBA pixel buffer shared by all processing code (straight alpha, row-major). */
export interface PixelBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}