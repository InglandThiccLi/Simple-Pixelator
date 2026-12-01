import { useAppStore } from "@/stores/useAppStore";
import { useBatchProcessor } from "@/features/processing/useBatchProcessor";
import { useDownloads } from "@/features/images/useDownloads";

/** Generate button, progress indicator and bulk download buttons. */
export function ActionBar() {
  const inputCount = useAppStore((state) => state.inputImages.length);
  const outputCount = useAppStore((state) => state.outputImages.length);
  const isProcessing = useAppStore((state) => state.isProcessing);
  const progress = useAppStore((state) => state.processingProgress);
  const { startProcessing } = useBatchProcessor();
  const { downloadAllIndividual, downloadZip, isZipping } = useDownloads();

  const percent =
    progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;

  return (
    <section className="panel" aria-label="Generate and download">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <button
            type="button"
            className="btn-primary min-w-36"
            disabled={inputCount === 0 || isProcessing}
            onClick={() => void startProcessing()}
          >
            {isProcessing ? (
              <>
                <Spinner />
                Processing {progress.completed}/{progress.total}
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M4 2L13 8L4 14V2Z" fill="currentColor" />
                </svg>
                Generate
              </>
            )}
          </button>
          {isProcessing && (
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-surface-overlay sm:w-40"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          )}
        </div>

        {outputCount > 0 && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className="btn-secondary"
              disabled={isProcessing || isZipping}
              onClick={() => void downloadAllIndividual()}
              title="Browsers may block multiple automatic downloads; ZIP is recommended"
            >
              Download all as PNGs
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={isProcessing || isZipping}
              onClick={() => void downloadZip()}
            >
              {isZipping ? "Zipping…" : "Download all as ZIP"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
      <path d="M14 8A6 6 0 0 0 8 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}