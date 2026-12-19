import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { useAppStore } from "@/stores/useAppStore";
import type { InputImage } from "@/types/image";
import { getInputBlob } from "@/features/images/imageStorage";
import { useImageUpload } from "@/features/images/useImageUpload";
import { formatBytes } from "@/features/images/imageUtils";
import { ImageCard } from "./ImageCard";
import { useBlobUrl } from "./useBlobUrl";

const STATUS_LABEL: Record<InputImage["status"], string> = {
  queued: "Queued",
  processing: "Processing…",
  done: "Done",
  failed: "Failed",
};

function StatusBadge({ status }: { status: InputImage["status"] }) {
  if (status === "queued") return null;
  const styles =
    status === "processing"
      ? "bg-accent/80 text-white"
      : status === "done"
        ? "bg-emerald-600/80 text-white"
        : "bg-red-600/80 text-white";
  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${styles}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

function InputCard({ image }: { image: InputImage }) {
  const removeInputImage = useAppStore((state) => state.removeInputImage);
  const openGallery = useAppStore((state) => state.openGallery);
  const url = useBlobUrl(() => getInputBlob(image.id), image.id);

  return (
    <ImageCard
      url={url}
      alt={image.fileName}
      title={image.fileName}
      subtitle={`${image.width}×${image.height} · ${formatBytes(image.byteSize)}`}
      onClick={() => openGallery(image.id, "input")}
      onRemove={() => removeInputImage(image.id)}
      badge={<StatusBadge status={image.status} />}
    />
  );
}

export function ImageTray() {
  const inputImages = useAppStore((state) => state.inputImages);
  const isProcessing = useAppStore((state) => state.isProcessing);
  const { uploadFiles, uploadErrors, clearUploadErrors } = useImageUpload();

  const onDrop = useCallback(
    (files: File[]) => {
      void uploadFiles(files);
    },
    [uploadFiles],
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    noClick: true,
    noKeyboard: true,
    disabled: isProcessing,
  });

  return (
    <section className="panel" aria-labelledby="input-heading">
      <div className="mb-4 flex justify-between">
        <div className="flex items-baseline gap-2">
          <h2 id="input-heading" className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
            Input images
          </h2>
            <button
              type="button"
              onClick={open}
              className="text-xl text-ink-faint hover:text-ink"
            >
            +
          </button>
          
          
        </div>
        
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-ink-faint">
            {inputImages.length} image{inputImages.length === 1 ? "" : "s"}
          </span>
          <button
            type="button"
            onClick={() => useAppStore.getState().removeAllInputImages()}
            className={"text-xs text-ink-faint " + (inputImages.length > 0 ? "hover:text-ink" : "")}
            disabled={isProcessing || inputImages.length === 0}
          >
            Clear
          </button>
        </div>
      </div>

      {uploadErrors.length > 0 && (
        <div role="alert" className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">
          <ul className="list-inside list-disc space-y-0.5">
            {uploadErrors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
          <button type="button" className="mt-1 text-xs underline" onClick={clearUploadErrors}>
            Dismiss
          </button>
        </div>
      )}

      <div
        {...getRootProps()}
        className={`overflow-y-auto max-h-[360px] rounded-xl border-2 border-dashed p-3 transition-colors ${
          isDragActive ? "border-accent bg-accent-soft/40" : "border-white/10"
        }`}
      >
        <input {...getInputProps()} aria-label="Drop images here" />
        {inputImages.length === 0 ? (
          <button
            type="button"
            onClick={open}
            className="flex w-full flex-col items-center gap-1 py-10 text-center"
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden className="text-ink-faint">
              <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="9" cy="9" r="2" stroke="currentColor" strokeWidth="1.5" />
              <path d="M3 17L9 12L13 15L17 11L21 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-sm font-medium">{isDragActive ? "Drop to add" : "Drop images here"}</span>
            <span className="text-xs text-ink-faint">Or click to browse your device</span>
            <span className="text-xs text-ink-faint">(JPG, PNG, WebP, AVIF, GIF (first frame))</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {inputImages.map((image) => (
              <InputCard key={image.id} image={image} />
            ))}
          </div>
        )}
      </div>
      {
        inputImages.length !== 0 ? (
          <button
            type="button"
            onClick={open}
            className="mt-3 w-full rounded-lg border border-dashed border-white/10 py-2 text-xs text-ink-faint hover:border-accent hover:text-ink"
          >
            {isDragActive ? "Drop to add more (JPG, PNG, WebP, AVIF, GIF (first frame))" : "+ Drop or click to add more images (JPG, PNG, WebP, AVIF, GIF (first frame))"}
          </button>
        ) : (<></>)
      }
      
    </section>
  );
}