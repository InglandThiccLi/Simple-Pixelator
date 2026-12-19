import * as RadioGroup from "@radix-ui/react-radio-group";
import { useAppStore } from "@/stores/useAppStore";
import type { ProcessingMode } from "@/types/settings";

const MODES: Array<{ value: ProcessingMode; label: string; hint: string }> = [
  { value: "ai-pixel-art", label: "AI pixel art", hint: "Recover the true pixel grid" },
  { value: "general", label: "General", hint: "Convert photos & illustrations" },
];

export function ModeSelector() {
  const mode = useAppStore((state) => state.settings.mode);
  const updateSettings = useAppStore((state) => state.updateSettings);

  return (
    <fieldset>
      <legend className="field-label">Processing mode</legend>
      <RadioGroup.Root
        value={mode}
        onValueChange={(value) => updateSettings({ mode: value as ProcessingMode })}
        className="flex flex-col md:flex-row gap-1.5"
        aria-label="Processing mode"
      >
        {MODES.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-surface-overlay"
            title={option.hint}
          >
            <RadioGroup.Item
              value={option.value}
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-ink-faint bg-surface data-[state=checked]:border-accent"
            >
              <RadioGroup.Indicator className="h-2 w-2 rounded-full bg-accent" />
            </RadioGroup.Item>
            <span className="text-sm">{option.label}</span>
          </label>
        ))}
      </RadioGroup.Root>
    </fieldset>
  );
}