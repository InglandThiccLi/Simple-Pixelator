import * as Select from "@radix-ui/react-select";
import type { ReactNode } from "react";

/** Shared Radix Select styling used by the configuration dropdowns. */

export interface SelectOption {
  value: string;
  label: ReactNode;
}

interface SelectShellProps {
  ariaLabelledBy?: string;
  ariaLabel?: string;
  value: string;
  onValueChange: (value: string) => void;
  display: ReactNode;
  options: SelectOption[];
  groups?: Array<{ label: string; values: string[] }>;
  footer?: ReactNode;
}

export function SelectShell({
  ariaLabelledBy,
  ariaLabel,
  value,
  onValueChange,
  display,
  options,
  groups,
  footer,
}: SelectShellProps) {
  const renderItem = (option: SelectOption) => (
    <Select.Item
      key={option.value}
      value={option.value}
      className="relative flex cursor-pointer select-none items-center rounded-md px-3 py-1.5 text-sm outline-none data-[highlighted]:bg-accent-soft data-[state=checked]:text-accent-hover"
    >
      <Select.ItemText>{option.label}</Select.ItemText>
    </Select.Item>
  );

  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger
        aria-labelledby={ariaLabelledBy}
        aria-label={ariaLabel}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-surface px-3 py-2 text-sm hover:border-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Select.Value>{display}</Select.Value>
        <Select.Icon className="text-ink-faint">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
            <path d="M2.5 4.5L6 8L9.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={4}
          className="z-50 max-h-80 min-w-[var(--radix-select-trigger-width)] overflow-y-auto rounded-lg border border-white/10 bg-surface-overlay p-1 shadow-xl shadow-black/40"
        >
          <Select.Viewport>
            {groups
              ? groups.map((group) => (
                  <Select.Group key={group.label}>
                    <Select.Label className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                      {group.label}
                    </Select.Label>
                    {options
                      .filter((option) => group.values.includes(option.value))
                      .map(renderItem)}
                  </Select.Group>
                ))
              : options.map(renderItem)}
          </Select.Viewport>
          {footer}
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}