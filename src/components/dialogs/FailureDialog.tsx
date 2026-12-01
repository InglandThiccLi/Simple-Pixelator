import * as Dialog from "@radix-ui/react-dialog";
import { useAppStore } from "@/stores/useAppStore";

/** Shown after a batch when some images failed, with per-image reasons. */
export function FailureDialog() {
  const failures = useAppStore((state) => state.failures);
  const open = useAppStore((state) => state.failureDialogOpen);
  const setOpen = useAppStore((state) => state.setFailureDialogOpen);

  return (
    <Dialog.Root open={open && failures.length > 0} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[80vh] w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-white/10 bg-surface-raised p-5 shadow-2xl">
          <Dialog.Title className="text-lg font-semibold text-red-400">
            {failures.length} image{failures.length === 1 ? "" : "s"} failed
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-ink-muted">
            The remaining images were processed normally. Failed images stay in the
            input tray so you can retry them.
          </Dialog.Description>
          <ul className="mt-4 space-y-3">
            {failures.map((failure) => (
              <li key={failure.inputId} className="rounded-lg bg-surface p-3">
                <p className="truncate text-sm font-medium" title={failure.fileName}>
                  {failure.fileName}
                </p>
                <p className="mt-0.5 text-xs text-red-400">{failure.reason}</p>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex justify-end">
            <Dialog.Close className="btn-primary">OK</Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}