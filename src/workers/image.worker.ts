import * as Comlink from "comlink";
import type { ProcessingSettings } from "@/types/settings";
import type { RgbColor } from "@/types/palette";
import type { ImageClassification } from "@/types/settings";
import { decodeImageBlob } from "@/features/images/imageDecoder";
import { encodePng } from "@/features/images/imageEncoder";
import { runPipeline } from "@/features/processing/pipeline";
import { ensureXpriteWasm } from "@algorithms/xprite/adapter";

/**
 * Image worker: decode → classify → pixelate → colour-map → upscale → encode.
 * Knows nothing about React, galleries or downloads.
 */

export interface WorkerProcessRequest {
  blob: Blob;
  fileName: string;
  settings: ProcessingSettings;
  palette: readonly RgbColor[] | null;
}

export interface WorkerProcessResponse {
  png: Blob;
  width: number;
  height: number;
  pixelWidth: number;
  pixelHeight: number;
  classification: ImageClassification;
  reasons: string[];
}

const api = {
  async warmup(): Promise<void> {
    await ensureXpriteWasm();
  },

  async process(request: WorkerProcessRequest): Promise<WorkerProcessResponse> {
    const decoded = await decodeImageBlob(request.blob, request.fileName);
    const result = await runPipeline({
      image: decoded.buffer,
      settings: request.settings,
      palette: request.palette,
    });
    const png = await encodePng(result.image);
    return {
      png,
      width: result.image.width,
      height: result.image.height,
      pixelWidth: result.pixelWidth,
      pixelHeight: result.pixelHeight,
      classification: result.classification,
      reasons: result.reasons,
    };
  },
};

export type ImageWorkerApi = typeof api;

Comlink.expose(api);