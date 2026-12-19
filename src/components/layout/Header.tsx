export function Header() {
  return (
    <header className="text-center sm:text-left">
      <div className="flex items-center justify-between">
        <div className="flex items-center justify-center sm:justify-start gap-2">
          <img src="./public/favicon.svg" alt="Pixelator Logo" className="inline-block h-8 w-8" />
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Simple <span className="text-accent-hover">Pixelator</span>
          </h1>
        </div>
        <div className="flex items-center justify-center sm:justify-start gap-3">
          <a href="https://github.com/InglandThiccLi/Simple-Pixelator" target="_blank" rel="noopener noreferrer">
            <img src="./public/github_logo_dark.png" alt="GitHub Logo" className="inline-block h-8" />
          </a>
          <a href="https://ko-fi.com/caryme" target="_blank" rel="noopener noreferrer">
            <img src="./public/kofi_logo.png" alt="Ko-fi Logo" className="inline-block h-8" />
          </a>
        </div>
      </div>
      
      <p className="mt-2 text-sm text-ink-muted">
        Batch convert fake AI pixel arts and general images into real pixel art.
        Support custom palette upload. All processing happens locally — your
        images never leave this device.
      </p>
    </header>
  );
}