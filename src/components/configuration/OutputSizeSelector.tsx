import { useAppStore } from "@/stores/useAppStore";
import { OUTPUT_SIZES, type OutputSize } from "@/types/settings";
import { SelectShell } from "./SelectShell";

export function OutputSizeSelector() {
  const outputSize = useAppStore((state) => state.settings.outputSize);
  const updateSettings = useAppStore((state) => state.updateSettings);

  return (
    <div>
      <span className="field-label" id="output-size-label">
        Output size
      </span>
      <SelectShell
        ariaLabelledBy="output-size-label"
        value={String(outputSize)}
        onValueChange={(value) => updateSettings({ outputSize: Number(value) as OutputSize })}
        display={`${outputSize} px`}
        options={OUTPUT_SIZES.map((size) => ({
          value: String(size),
          label: `${size} px`,
        }))}
      />
      <p className="mt-1 text-xs text-ink-faint">Shorter side of the pixel-art result</p>
    </div>
  );
}

