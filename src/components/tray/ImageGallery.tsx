import { useAppStore } from "@/stores/useAppStore";
import type { OutputImage } from "@/types/image";
import { getOutputBlob } from "@/features/images/imageStorage";
import { useDownloads } from "@/features/images/useDownloads";
import { formatBytes } from "@/features/images/imageUtils";
import { ImageCard } from "./ImageCard";
import { useBlobUrl } from "./useBlobUrl";

const CLASSIFICATION_LABEL: Record<OutputImage["classification"], string> = {
  "recoverable-pixel-art": "AI pixel art · grid recovered",
  "converted-pixel-art": "AI pixel art · converted",
  "native-pixel-art": "Native pixel art · preserved",
  general: "General · converted",
};

function OutputCard({ image }: { image: OutputImage }) {
  const removeOutputImage = useAppStore((state) => state.removeOutputImage);
  const openGallery = useAppStore((state) => state.openGallery);
  const { downloadOne } = useDownloads();
  const url = useBlobUrl(() => getOutputBlob(image.id), image.id);

  return (
    <ImageCard
      url={url}
      alt={image.fileName}
      title={image.fileName}
      subtitle={`${image.pixelWidth}×${image.pixelHeight} → ${image.width}×${image.height} · ${formatBytes(image.byteSize)}`}
      pixelated
      onClick={() => openGallery(image.id, "output")}
      onRemove={() => removeOutputImage(image.id)}
      badge={
        <span className="rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
          {CLASSIFICATION_LABEL[image.classification]}
        </span>
      }
      actions={
        <button
          type="button"
          className="btn-ghost shrink-0 p-1.5"
          title="Download PNG"
          aria-label={`Download ${image.fileName}`}
          onClick={() => void downloadOne(image.id)}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M8 2V10M8 10L5 7M8 10L11 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M2 11V13C2 13.5523 2.44772 14 3 14H13C13.5523 14 14 13.5523 14 13V11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      }
    />
  );
}

export function ImageGallery() {
  const outputImages = useAppStore((state) => state.outputImages);

  return (
    <section className="panel" aria-labelledby="output-heading">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 id="output-heading" className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
          Output images
        </h2>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-ink-faint">
            {outputImages.length} image{outputImages.length === 1 ? "" : "s"}
          </span>
          <button
            type="button"
            onClick={() => useAppStore.getState().removeAllOutputImages()}
            className={"text-xs text-ink-faint " + (outputImages.length > 0 ? "hover:text-ink" : "")}
            disabled={outputImages.length === 0}
          >
            Clear
          </button>
        </div>
      </div>
      {outputImages.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-xl border-2 border-dashed border-white/10 py-10 text-center">
          <span className="text-sm font-medium text-ink-muted">No outputs yet</span>
          <span className="text-xs text-ink-faint">Processed images will appear here</span>
        </div>
      ) : (
        <div className="overflow-y-auto max-h-[360px] grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {outputImages.map((image) => (
            <OutputCard key={image.id} image={image} />
          ))}
        </div>
      )}
    </section>
  );
}