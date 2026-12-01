import { useEffect } from "react";
import { useAppStore } from "@/stores/useAppStore";
import { getWorkerPool } from "@/workers/workerPool";
import { Header } from "@/components/layout/Header";
import { ActionBar } from "@/components/layout/ActionBar";
import { ConfigurationPanel } from "@/components/configuration/ConfigurationPanel";
import { ImageTray } from "@/components/tray/ImageTray";
import { ImageGallery } from "@/components/tray/ImageGallery";
import { GalleryModal } from "@/components/dialogs/GalleryModal";
import { FailureDialog } from "@/components/dialogs/FailureDialog";

export default function App() {
  const loadPalettes = useAppStore((state) => state.loadPalettes);
  const paletteLoadError = useAppStore((state) => state.paletteLoadError);

  useEffect(() => {
    void loadPalettes();
    // Warm the worker pool (loads Xprite WASM) so the first batch is fast.
    void getWorkerPool().warmup();
  }, [loadPalettes]);

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 px-3 py-6 sm:gap-5 sm:px-6">
      <Header />
      {paletteLoadError && (
        <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">
          {paletteLoadError}
        </p>
      )}
      <ConfigurationPanel />
      <ImageTray />
      <ImageGallery />
      <ActionBar />
      <footer className="pb-2 pt-1 text-center text-xs text-ink-faint">
        Powered by{" "}
        <a
          href="https://github.com/rhinoc/xprite-pixelate"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-ink-muted"
        >
          Xprite
        </a>{" "}
        and a PIA-style abstraction pipeline. Palettes from{" "}
        <a
          href="https://lospec.com/palette-list"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-ink-muted"
        >
          Lospec
        </a>
        .
        Created with GPT-5.6 Luna and Qwen4-Max.
      </footer>
      <GalleryModal />
      <FailureDialog />
    </div>
  );
}