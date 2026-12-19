import { PaletteSelector } from "./PaletteSelector";
import { ModeSelector } from "./ModeSelector";
import { BackgroundRemovalSelector } from "./BackgroundRemovalSelector";
import { OutputSizeSelector } from "./OutputSizeSelector";
import { UpscaleSelector } from "./UpscaleSelector";

export function ConfigurationPanel() {

  return (
    <section className="panel" aria-labelledby="config-heading">
      <h2 id="config-heading" className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">
        Configuration
      </h2>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-3">
        <div className="flex flex-col gap-5">
          <ModeSelector />
          <BackgroundRemovalSelector />
        </div>
        <PaletteSelector />
        <div className="flex flex-col gap-5">
          <OutputSizeSelector />
          <UpscaleSelector />
        </div>
      </div>
    </section>
  );
}