import { useCallback, useEffect } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useAppStore } from "@/stores/useAppStore";
import { getInputBlob, getOutputBlob } from "@/features/images/imageStorage";
import { useDownloads } from "@/features/images/useDownloads";
import { useBlobUrl } from "./../tray/useBlobUrl";

/** Full-size image viewer with prev/next navigation within the same tray. */
export function GalleryModal() {
  const selectedImageId = useAppStore((state) => state.selectedImageId);
  const selectedImageKind = useAppStore((state) => state.selectedImageKind);
  const inputImages = useAppStore((state) => state.inputImages);
  const outputImages = useAppStore((state) => state.outputImages);
  const openGallery = useAppStore((state) => state.openGallery);
  const closeGallery = useAppStore((state) => state.closeGallery);
  const { downloadOne } = useDownloads();

  const images = selectedImageKind === "output" ? outputImages : inputImages;
  const index = images.findIndex((image) => image.id === selectedImageId);
  const current = index >= 0 ? images[index] : null;

  const url = useBlobUrl(
    () =>
      selectedImageKind === "output"
        ? getOutputBlob(selectedImageId ?? "")
        : getInputBlob(selectedImageId ?? ""),
    `${selectedImageKind}:${selectedImageId}`,
  );

  const step = useCallback(
    (delta: number) => {
      if (!current || images.length < 2 || !selectedImageKind) return;
      const next = (index + delta + images.length) % images.length;
      openGallery(images[next].id, selectedImageKind);
    },
    [current, images, index, openGallery, selectedImageKind],
  );

  useEffect(() => {
    if (!current) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [current, step]);

  const isOutput = selectedImageKind === "output";
  const subtitle = current
    ? isOutput && "pixelWidth" in current
      ? `${current.pixelWidth}×${current.pixelHeight} pixels → ${current.width}×${current.height} px`
      : `${current.width}×${current.height} px`
    : "";

  return (
    <Dialog.Root open={Boolean(current)} onOpenChange={(open) => !open && closeGallery()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-2 z-50 flex flex-col rounded-xl border border-white/10 bg-surface-raised p-3 sm:inset-6 sm:p-4">
          <div className="flex items-center justify-between gap-3 pb-3">
            <div className="min-w-0">
              <Dialog.Title className="truncate text-sm font-semibold">
                {current?.fileName ?? ""}
              </Dialog.Title>
              <Dialog.Description className="text-xs text-ink-faint">
                {subtitle}
                {images.length > 1 && ` · ${index + 1} of ${images.length}`}
              </Dialog.Description>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {isOutput && current && (
                <button
                  type="button"
                  className="btn-secondary px-3 py-1.5 text-xs"
                  onClick={() => void downloadOne(current.id)}
                >
                  Download PNG
                </button>
              )}
              <Dialog.Close className="btn-ghost p-2" aria-label="Close gallery">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </Dialog.Close>
            </div>
          </div>

          <div className="checkerboard relative min-h-0 flex-1 overflow-hidden rounded-lg">
            {url && (
              <img
                src={url}
                alt={current?.fileName ?? ""}
                className={`absolute inset-0 h-full w-full object-contain p-2 ${isOutput ? "pixelated" : ""}`}
              />
            )}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                  onClick={() => step(-1)}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                    <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                  onClick={() => step(1)}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                    <path d="M6 3L11 8L6 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}