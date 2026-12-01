import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { InputImage, OutputImage, ProcessingFailure } from "@/types/image";
import type { Palette } from "@/types/palette";
import { NO_PALETTE_ID } from "@/types/palette";
import {
  DEFAULT_SETTINGS,
  type ProcessingSettings,
} from "@/types/settings";
import { loadBuiltInPalettes } from "@/features/palettes/builtInPalettes";
import {
  listCustomPalettes,
  saveCustomPalette,
  deleteCustomPalette,
} from "@/features/palettes/paletteStorage";
import {
  deleteInputBlob,
  deleteOutputBlob,
} from "@/features/images/imageStorage";

/**
 * Application state. Settings persist to localStorage; image blobs live in
 * IndexedDB and are referenced by id. Custom palettes also live in IndexedDB
 * and are loaded into memory at startup.
 */

export interface AppState {
  settings: ProcessingSettings;

  inputImages: InputImage[];
  outputImages: OutputImage[];

  builtInPalettes: Palette[];
  customPalettes: Palette[];
  palettesLoaded: boolean;
  paletteLoadError: string | null;

  isProcessing: boolean;
  processingProgress: { completed: number; total: number };
  failures: ProcessingFailure[];
  failureDialogOpen: boolean;

  selectedImageId: string | null;
  selectedImageKind: "input" | "output" | null;

  addInputImages: (images: InputImage[]) => void;
  removeInputImage: (id: string) => void;
  removeAllInputImages: () => void;
  updateInputImage: (id: string, patch: Partial<InputImage>) => void;

  addOutputImages: (images: OutputImage[]) => void;
  removeOutputImage: (id: string) => void;
  removeAllOutputImages: () => void;

  updateSettings: (settings: Partial<ProcessingSettings>) => void;

  loadPalettes: () => Promise<void>;
  addCustomPalette: (palette: Palette) => Promise<void>;
  removeCustomPalette: (id: string) => Promise<void>;

  setProcessing: (isProcessing: boolean, total?: number) => void;
  incrementProgress: () => void;
  addFailures: (failures: ProcessingFailure[]) => void;
  setFailureDialogOpen: (open: boolean) => void;

  openGallery: (id: string, kind: "input" | "output") => void;
  closeGallery: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_SETTINGS,

      inputImages: [],
      outputImages: [],

      builtInPalettes: [],
      customPalettes: [],
      palettesLoaded: false,
      paletteLoadError: null,

      isProcessing: false,
      processingProgress: { completed: 0, total: 0 },
      failures: [],
      failureDialogOpen: false,

      selectedImageId: null,
      selectedImageKind: null,

      addInputImages: (images) =>
        set((state) => ({ inputImages: [...state.inputImages, ...images] })),

      removeInputImage: (id) => {
        void deleteInputBlob(id);
        set((state) => ({
          inputImages: state.inputImages.filter((image) => image.id !== id),
          selectedImageId:
            state.selectedImageKind === "input" && state.selectedImageId === id
              ? null
              : state.selectedImageId,
        }));
      },

      removeAllInputImages: () => {
        void Promise.all(get().inputImages.map((image) => deleteInputBlob(image.id)));
        set({ inputImages: [], selectedImageId: null, selectedImageKind: null });
      },

      updateInputImage: (id, patch) =>
        set((state) => ({
          inputImages: state.inputImages.map((image) =>
            image.id === id ? { ...image, ...patch } : image,
          ),
        })),

      addOutputImages: (images) =>
        set((state) => ({ outputImages: [...state.outputImages, ...images] })),

      removeOutputImage: (id) => {
        void deleteOutputBlob(id);
        set((state) => ({
          outputImages: state.outputImages.filter((image) => image.id !== id),
          selectedImageId:
            state.selectedImageKind === "output" && state.selectedImageId === id
              ? null
              : state.selectedImageId,
        }));
      },

      removeAllOutputImages: () => {
        void Promise.all(get().outputImages.map((image) => deleteOutputBlob(image.id)));
        set({ outputImages: [], selectedImageId: null, selectedImageKind: null });
      },

      updateSettings: (settings) =>
        set((state) => ({ settings: { ...state.settings, ...settings } })),

      loadPalettes: async () => {
        if (get().palettesLoaded) return;
        try {
          const [builtIn, custom] = await Promise.all([
            loadBuiltInPalettes(),
            listCustomPalettes(),
          ]);
          set({
            builtInPalettes: builtIn,
            customPalettes: custom,
            palettesLoaded: true,
            paletteLoadError: null,
          });
        } catch (error) {
          set({
            paletteLoadError:
              error instanceof Error ? error.message : "Failed to load palettes.",
          });
        }
      },

      addCustomPalette: async (palette) => {
        await saveCustomPalette(palette);
        set((state) => ({
          customPalettes: [...state.customPalettes, palette],
          settings: { ...state.settings, paletteId: palette.id },
        }));
      },

      removeCustomPalette: async (id) => {
        await deleteCustomPalette(id);
        set((state) => ({
          customPalettes: state.customPalettes.filter((p) => p.id !== id),
          settings:
            state.settings.paletteId === id
              ? { ...state.settings, paletteId: NO_PALETTE_ID }
              : state.settings,
        }));
      },

      setProcessing: (isProcessing, total = 0) =>
        set({
          isProcessing,
          processingProgress: { completed: 0, total },
          failures: isProcessing ? [] : get().failures,
        }),

      incrementProgress: () =>
        set((state) => ({
          processingProgress: {
            ...state.processingProgress,
            completed: state.processingProgress.completed + 1,
          },
        })),

      addFailures: (failures) =>
        set((state) => ({
          failures: [...state.failures, ...failures],
          failureDialogOpen: failures.length > 0,
        })),

      setFailureDialogOpen: (open) => set({ failureDialogOpen: open }),

      openGallery: (id, kind) =>
        set({ selectedImageId: id, selectedImageKind: kind }),

      closeGallery: () => set({ selectedImageId: null, selectedImageKind: null }),
    }),
    {
      name: "simple-pixelator-settings",
      partialize: (state) => ({
        settings: state.settings,
        // Metadata only — blobs stay in IndexedDB. Outputs survive reloads and
        // new batches; inputs are restored as queued so they can be re-run.
        inputImages: state.inputImages.map((image) => ({
          ...image,
          status: "queued" as const,
          error: undefined,
        })),
        outputImages: state.outputImages,
      }),
    },
  ),
);

/** Resolve the active palette's colours, or null for automatic quantization. */
export function selectActivePalette(state: AppState): Palette | null {
  const { paletteId } = state.settings;
  if (paletteId === NO_PALETTE_ID) return null;
  return (
    state.builtInPalettes.find((p) => p.id === paletteId) ??
    state.customPalettes.find((p) => p.id === paletteId) ??
    null
  );
}