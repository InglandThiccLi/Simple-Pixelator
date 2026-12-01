import { useCallback, useState } from "react";
import { saveAs } from "file-saver";
import JSZip from "jszip";
import { useAppStore } from "@/stores/useAppStore";
import { getOutputBlob } from "./imageStorage";
import { dedupeFileNames } from "./imageUtils";

/** Individual PNG and ZIP downloads. */
export function useDownloads() {
  const [isZipping, setIsZipping] = useState(false);

  const downloadOne = useCallback(async (id: string) => {
    const output = useAppStore.getState().outputImages.find((image) => image.id === id);
    if (!output) return;
    const blob = await getOutputBlob(id);
    if (blob) saveAs(blob, output.fileName);
  }, []);

  const downloadAllIndividual = useCallback(async () => {
    const outputs = useAppStore.getState().outputImages;
    const names = dedupeFileNames(outputs.map((output) => output.fileName));
    // Sequential with a small gap; browsers may block rapid-fire downloads,
    // which is why ZIP is the recommended bulk option.
    for (let i = 0; i < outputs.length; i++) {
      const blob = await getOutputBlob(outputs[i].id);
      if (blob) {
        saveAs(blob, names[i]);
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
    }
  }, []);

  const downloadZip = useCallback(async () => {
    const outputs = useAppStore.getState().outputImages;
    if (outputs.length === 0) return;
    setIsZipping(true);
    try {
      const zip = new JSZip();
      const names = dedupeFileNames(outputs.map((output) => output.fileName));
      for (let i = 0; i < outputs.length; i++) {
        const blob = await getOutputBlob(outputs[i].id);
        if (blob) zip.file(names[i], blob);
      }
      const archive = await zip.generateAsync({ type: "blob" });
      saveAs(archive, "simple-pixelator-output.zip");
    } finally {
      setIsZipping(false);
    }
  }, []);

  return { downloadOne, downloadAllIndividual, downloadZip, isZipping };
}