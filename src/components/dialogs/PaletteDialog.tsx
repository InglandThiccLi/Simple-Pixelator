import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { HexColorPicker } from "react-colorful";
import { useAppStore } from "@/stores/useAppStore";
import type { Palette, RgbColor } from "@/types/palette";
import { parsePalFile, paletteNameFromFile } from "@/features/palettes/paletteParser";
import { extractPaletteFromImage } from "@/features/palettes/paletteExtractor";
import { hexToRgb, rgbToHex } from "@/features/palettes/builtInPalettes";
import { createId } from "@/features/images/imageUtils";

/**
 * Custom palette dialog: upload .pal / image files, preview extracted colours,
 * edit individual colours, confirm and save to IndexedDB.
 */

interface PendingPalette {
  name: string;
  colors: RgbColor[];
  note?: string;
}

export function PaletteDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const addCustomPalette = useAppStore((state) => state.addCustomPalette);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingPalette | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const reset = () => {
    setPending(null);
    setError(null);
    setEditingIndex(null);
    setBusy(false);
  };

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setEditingIndex(null);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".pal")) {
        const colors = parsePalFile(await file.arrayBuffer());
        setPending({ name: paletteNameFromFile(file.name), colors });
      } else if (file.type.startsWith("image/") || /\.(png|jpg|jpeg|webp|gif|avif)$/i.test(lower)) {
        const extracted = await extractPaletteFromImage(file, file.name);
        setPending({
          name: paletteNameFromFile(file.name),
          colors: extracted.colors,
          note: extracted.reduced
            ? `Image had ${extracted.originalColorCount}+ colours; reduced to ${extracted.colors.length}.`
            : `${extracted.colors.length} unique colours found.`,
        });
      } else {
        setError("Unsupported palette file. Use a .pal file or an image (e.g. PNG).");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read the palette file.");
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const updateColor = (index: number, hex: string) => {
    if (!pending) return;
    try {
      const color = hexToRgb(hex.replace(/^#/, ""));
      const colors = pending.colors.map((existing, i) => (i === index ? color : existing));
      setPending({ ...pending, colors });
    } catch {
      // ignore invalid intermediate picker values
    }
  };

  const confirmSave = async () => {
    if (!pending || pending.colors.length === 0) return;
    const palette: Palette = {
      id: `custom:${createId()}`,
      name: pending.name,
      source: "pal-file",
      colors: pending.colors,
      createdAt: Date.now(),
    };
    await addCustomPalette(palette);
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-white/10 bg-surface-raised p-5 shadow-2xl">
          <Dialog.Title className="text-lg font-semibold">Add custom palette</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-ink-muted">
            Upload a .pal file (JASC or RIFF) or an image to extract its colours.
            The palette is named after the file and saved locally.
          </Dialog.Description>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pal,image/png,image/jpeg,image/webp,image/gif,image/avif"
            className="hidden"
            onChange={(event) => void handleFiles(event.target.files)}
          />
          <button
            type="button"
            className="btn-secondary mt-4 w-full"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            {busy ? "Reading…" : "Choose palette file…"}
          </button>

          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {error}
            </p>
          )}

          {pending && (
            <div className="mt-4">
              <label className="field-label" htmlFor="palette-name">
                Palette name
              </label>
              <input
                id="palette-name"
                value={pending.name}
                onChange={(event) => setPending({ ...pending, name: event.target.value })}
                className="w-full rounded-lg border border-white/10 bg-surface px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              />
              {pending.note && <p className="mt-2 text-xs text-ink-faint">{pending.note}</p>}
              <p className="mt-3 text-xs text-ink-muted">
                {pending.colors.length} colours — click a swatch to edit it.
              </p>
              <div className="mt-2 flex max-h-40 flex-wrap gap-1 overflow-y-auto">
                {pending.colors.map((color, index) => (
                  <button
                    key={index}
                    type="button"
                    title={`#${rgbToHex(color)}`}
                    onClick={() => setEditingIndex(editingIndex === index ? null : index)}
                    className={`h-6 w-6 rounded border ${
                      editingIndex === index
                        ? "border-accent ring-2 ring-accent/50"
                        : "border-white/10"
                    }`}
                    style={{ backgroundColor: `#${rgbToHex(color)}` }}
                  />
                ))}
              </div>
              {editingIndex !== null && pending.colors[editingIndex] && (
                <div className="mt-3">
                  <HexColorPicker
                    color={`#${rgbToHex(pending.colors[editingIndex])}`}
                    onChange={(hex) => updateColor(editingIndex, hex)}
                    style={{ width: "100%", height: 140 }}
                  />
                </div>
              )}
            </div>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <Dialog.Close className="btn-ghost">Cancel</Dialog.Close>
            <button
              type="button"
              className="btn-primary"
              disabled={!pending || pending.colors.length === 0 || !pending.name.trim()}
              onClick={() => void confirmSave()}
            >
              Save palette
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}