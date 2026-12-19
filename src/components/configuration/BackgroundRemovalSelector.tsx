import { useAppStore } from "@/stores/useAppStore";
import * as Switch from "@radix-ui/react-switch";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { BackgroundRemovalMode } from "@/types/settings";

const MODES: Array<{ value: BackgroundRemovalMode; label: string; hint: string }> = [
  { value: "connected", label: "Connected", hint: "Remove connected background areas" },
  { value: "all", label: "All", hint: "Remove all background pixels" },
];

export function BackgroundRemovalSelector() {
    const backgroundRemoval = useAppStore((state) => state.settings.backgroundRemoval);
    const backgroundRemovalMode = useAppStore((state) => state.settings.backgroundRemovalMode);
    const updateSettings = useAppStore((state) => state.updateSettings);

    return (
        <fieldset>
            <legend className="field-label">Background removal</legend>
            <Switch.Root
                id="background-removal"
                checked={backgroundRemoval}
                onCheckedChange={(checked) => updateSettings({ backgroundRemoval: checked })}
                className="relative h-[25px] w-[42px] cursor-pointer rounded-full bg-gray-300 transition-colors data-[state=checked]:bg-blue-600"
            >
                <Switch.Thumb className="block h-[21px] w-[21px] translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[19px]" />
            </Switch.Root>
            {backgroundRemoval === true ? (
                <>
                    <RadioGroup.Root
                        value={backgroundRemovalMode}
                        onValueChange={(value) => updateSettings({ backgroundRemovalMode: value as BackgroundRemovalMode })}
                        className="flex flex-row gap-1.5"
                        aria-label="Background removal mode"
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
                </>
            ) : null}
        </fieldset>
    );
}