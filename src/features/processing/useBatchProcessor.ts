import { useCallback } from "react";
import { useAppStore, selectActivePalette } from "@/stores/useAppStore";
import type { OutputImage, ProcessingFailure } from "@/types/image";
import { getInputBlob, saveOutputBlob } from "@/features/images/imageStorage";
import { createId, toPngFileName } from "@/features/images/imageUtils";
import { getWorkerPool } from "@/workers/workerPool";

/** Orchestrates batch processing across the worker pool. */
export function useBatchProcessor() {
  const startProcessing = useCallback(async () => {
    const state = useAppStore.getState();
    if (state.isProcessing) return;
    const inputs = state.inputImages;
    if (inputs.length === 0) return;

    const settings = { ...state.settings };
    const palette = selectActivePalette(state);
    const paletteColors = palette ? palette.colors : null;
    const paletteName = palette ? palette.name : `Auto (${settings.colorCount} colours)`;

    state.setProcessing(true, inputs.length);
    for (const input of inputs) {
      state.updateInputImage(input.id, { status: "queued", error: undefined });
    }

    const pool = getWorkerPool();
    const failures: ProcessingFailure[] = [];

    await Promise.all(
      inputs.map(async (input) => {
        useAppStore.getState().updateInputImage(input.id, { status: "processing" });
        try {
          const blob = await getInputBlob(input.id);
          if (!blob) throw new Error("Input image data is missing from storage.");

          const response = await pool.run((api) =>
            api.process({
              blob,
              fileName: input.fileName,
              settings,
              palette: paletteColors,
            }),
          );

          const outputId = createId();
          await saveOutputBlob(outputId, response.png);
          const output: OutputImage = {
            id: outputId,
            inputId: input.id,
            fileName: toPngFileName(input.fileName),
            width: response.width,
            height: response.height,
            pixelWidth: response.pixelWidth,
            pixelHeight: response.pixelHeight,
            byteSize: response.png.size,
            createdAt: Date.now(),
            classification: response.classification,
            settings,
            paletteName,
          };
          const store = useAppStore.getState();
          store.addOutputImages([output]);
          store.updateInputImage(input.id, { status: "done" });
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          failures.push({ inputId: input.id, fileName: input.fileName, reason });
          useAppStore.getState().updateInputImage(input.id, {
            status: "failed",
            error: reason,
          });
        } finally {
          useAppStore.getState().incrementProgress();
        }
      }),
    );

    const store = useAppStore.getState();
    store.setProcessing(false);
    if (failures.length > 0) {
      store.addFailures(failures);
    }
  }, []);

  return { startProcessing };
}