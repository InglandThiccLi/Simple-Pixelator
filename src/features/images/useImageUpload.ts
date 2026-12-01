import { useCallback, useState } from "react";
import { useAppStore } from "@/stores/useAppStore";
import type { InputImage } from "@/types/image";
import { saveInputBlob } from "./imageStorage";
import { probeImageDimensions } from "./imageDecoder";
import { createId, isAcceptedImage } from "./imageUtils";

/** Shared upload logic for the dropzone and the browse button. */
export function useImageUpload() {
  const addInputImages = useAppStore((state) => state.addInputImages);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setIsUploading(true);
      const errors: string[] = [];
      const accepted: InputImage[] = [];

      await Promise.all(
        files.map(async (file) => {
          if (!isAcceptedImage(file)) {
            errors.push(`"${file.name}" is not a supported image format.`);
            return;
          }
          try {
            const { width, height } = await probeImageDimensions(file, file.name);
            const id = createId();
            await saveInputBlob(id, file);
            accepted.push({
              id,
              fileName: file.name,
              mimeType: file.type || "application/octet-stream",
              width,
              height,
              byteSize: file.size,
              addedAt: Date.now(),
              status: "queued",
            });
          } catch (error) {
            errors.push(
              `"${file.name}": ${error instanceof Error ? error.message : "could not be read."}`,
            );
          }
        }),
      );

      // Keep the user's file order (Promise.all resolves in order of the array).
      if (accepted.length > 0) addInputImages(accepted);
      setUploadErrors(errors);
      setIsUploading(false);
    },
    [addInputImages],
  );

  const clearUploadErrors = useCallback(() => setUploadErrors([]), []);

  return { uploadFiles, uploadErrors, clearUploadErrors, isUploading };
}