import { useAppStore } from "@/stores/useAppStore";
import { UPSCALE_FACTORS, type UpscaleFactor } from "@/types/settings";
import { SelectShell } from "./SelectShell";

export function UpscaleSelector() {
  const upscale = useAppStore((state) => state.settings.upscale);
  const updateSettings = useAppStore((state) => state.updateSettings);

  return (
    <div>
      <span className="field-label" id="upscale-label">
        Output Upscaling
      </span>
      <SelectShell
        ariaLabelledBy="upscale-label"
        value={String(upscale)}
        onValueChange={(value) => updateSettings({ upscale: Number(value) as UpscaleFactor })}
        display={`${upscale}x`}
        options={UPSCALE_FACTORS.map((factor) => ({
          value: String(factor),
          label: `${factor}x`,
        }))}
      />
      <p className="mt-1 text-xs text-ink-faint">Nearest-neighbour, keeps pixels crisp</p>
    </div>
  );
}