import { useState } from "react";
import * as Slider from "@radix-ui/react-slider";
import * as Tooltip from "@radix-ui/react-tooltip";
import { useAppStore, selectActivePalette } from "@/stores/useAppStore";
import { NO_PALETTE_ID } from "@/types/palette";
import { rgbToHex } from "@/features/palettes/builtInPalettes";
import { SelectShell } from "./SelectShell";
import { PaletteDialog } from "@/components/dialogs/PaletteDialog";

export function PaletteSelector() {
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const builtInPalettes = useAppStore((state) => state.builtInPalettes);
  const customPalettes = useAppStore((state) => state.customPalettes);
  const removeCustomPalette = useAppStore((state) => state.removeCustomPalette);
  const activePalette = useAppStore(selectActivePalette);
  const [dialogOpen, setDialogOpen] = useState(false);

  const options = [
    { value: NO_PALETTE_ID, label: "None (auto colours)" },
    ...builtInPalettes.map((palette) => ({
      value: palette.id,
      label: `${palette.name} (${palette.colors.length})`,
    })),
    ...customPalettes.map((palette) => ({
      value: palette.id,
      label: `${palette.name} (${palette.colors.length})`,
    })),
  ];

  const groups = [
    { label: "Automatic", values: [NO_PALETTE_ID] },
    { label: "Built-in", values: builtInPalettes.map((p) => p.id) },
    ...(customPalettes.length > 0
      ? [{ label: "Custom", values: customPalettes.map((p) => p.id) }]
      : []),
  ];

  const display =
    settings.paletteId === NO_PALETTE_ID
      ? "None (auto colouring)"
      : activePalette
        ? `${activePalette.name} (${activePalette.colors.length})`
        : "None (auto colouring)";

  return (
    <div>
      <span className="field-label" id="palette-label">
        Palette
      </span>
      <SelectShell
        ariaLabelledBy="palette-label"
        value={settings.paletteId}
        onValueChange={(value) => updateSettings({ paletteId: value })}
        display={display}
        options={options}
        groups={groups}
      />

      {settings.paletteId === NO_PALETTE_ID ? (
        <div className="mt-3">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>Colours kept</span>
            <span className="font-mono text-ink">{settings.colorCount}</span>
          </div>
          <Slider.Root
            className="relative mt-2 flex h-5 w-full touch-none select-none items-center"
            value={[settings.colorCount]}
            onValueChange={([value]) => updateSettings({ colorCount: value })}
            min={8}
            max={256}
            step={1}
            aria-label="Number of colours"
          >
            <Slider.Track className="relative h-1.5 grow rounded-full bg-surface-overlay">
              <Slider.Range className="absolute h-full rounded-full bg-accent" />
            </Slider.Track>
            <Slider.Thumb className="block h-4 w-4 rounded-full border-2 border-accent bg-white shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" />
          </Slider.Root>
        </div>
      ) : (
        activePalette && (
          <Tooltip.Provider delayDuration={200}>
            <div className="mt-3 flex max-h-24 flex-wrap gap-1 overflow-y-auto" aria-label="Palette colours">
              {activePalette.colors.map((color, index) => (
                <Tooltip.Root key={index}>
                  <Tooltip.Trigger asChild>
                    <span
                      className="h-5 w-5 rounded border border-white/10"
                      style={{ backgroundColor: `#${rgbToHex(color)}` }}
                    />
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content
                      className="z-50 rounded bg-black px-2 py-1 font-mono text-xs text-white"
                      sideOffset={4}
                    >
                      #{rgbToHex(color)}
                      <Tooltip.Arrow className="fill-black" />
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              ))}
            </div>
          </Tooltip.Provider>
        )
      )}

      <div className="mt-3 flex items-center gap-2">
        <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setDialogOpen(true)}>
          + Add custom palette…
        </button>
        {activePalette?.source !== "built-in" && activePalette && (
          <button
            type="button"
            className="btn-ghost px-2 py-1 text-xs text-red-400 hover:text-red-300"
            onClick={() => void removeCustomPalette(activePalette.id)}
          >
            Remove this palette
          </button>
        )}
      </div>

      <PaletteDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}