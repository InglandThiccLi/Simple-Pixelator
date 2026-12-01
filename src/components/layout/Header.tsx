export function Header() {
  return (
    <header className="text-center sm:text-left">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        Simple <span className="text-accent-hover">Pixelator</span>
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        Batch convert fake AI pixel arts and general images into real pixel art.
        Support custom palette upload. All processing happens locally — your
        images never leave this device.
      </p>
    </header>
  );
}