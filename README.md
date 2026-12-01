# Simple Pixelator

Batch convert fake AI pixel arts and general images into real pixel art. Support custom palette upload. **All processing happens locally** — images never leave your device.

## Features

- **Fix fake AI pixel art** — recovers the true pixel grid of enlarged/AI-generated pixel art (inconsistent cell sizes, wobble, fake anti-aliasing) via [Xprite](https://github.com/rhinoc/xprite-pixelate) (MIT, TypeScript + WebAssembly).
- **Convert general images** — photos and illustrations become pixel art through a PIA-style (Pixelated Image Abstraction, Gerstner et al. 2012) pipeline: bilateral filtering → structure-aware cell abstraction → iterative OKLab colour refinement.
- **Auto classification** — heuristic detection distinguishes recoverable enlarged pixel art, native pixel art (preserved as-is), and general images. Manual mode always overrides.
- **Batch processing** — a limited Comlink worker pool processes images concurrently off the main thread, with per-image progress and a failure dialog.
- **Palettes** — 11 built-in [Lospec](https://lospec.com/palette-list) palettes bundled locally (works offline), custom `.pal` upload (JASC-PAL text and RIFF PAL binary, detected by content), palette extraction from images (>256 colours are quantized down), swatch editing with a colour picker, persisted in IndexedDB.
- **Colour mapping** — perceptual OKLab nearest-colour palette snapping, or automatic k-means quantization (8–256 colours).
- **Output control** — shorter-side output size (8–512 px) and nearest-neighbour upscaling (1x/2x/4x/8x), PNG output.
- **Downloads** — individual PNGs or a single ZIP (recommended for bulk; browsers may block rapid-fire downloads).
- **Persistence** — settings, image metadata and outputs survive reloads; blobs live in IndexedDB, never in localStorage.

## Formats

| Format | Handling |
| --- | --- |
| JPG / PNG / WebP / AVIF | Browser decoder |
| GIF | Browser decoder, **first frame only** |
| HEIC / HEIF | `heic2any` (dedicated decoder) |
| TIFF | `utif` (dedicated decoder) |

## Development

```bash
npm install
npm run dev        # start dev server
npm test           # vitest algorithm tests
npm run build      # typecheck + production build
npm run preview    # serve the production build
```

## Architecture

```
src/
  app/            App shell
  components/     layout, configuration, tray, dialogs (Radix UI primitives)
  features/
    images/       decode/encode, IndexedDB blob storage, uploads, downloads
    palettes/     built-ins, .pal parser, PNG extraction, OKLab matcher, storage
    processing/   classifier, quantizer, resize, pipeline, batch orchestration
  workers/        Comlink image worker + limited worker pool
  stores/         Zustand store (persist middleware for settings + metadata)
algorithms/
  types.ts        common PixelationAlgorithmAdapter interface
  xprite/         @xprite/pixelate adapter (RecoverGrid + Convert)
  pia/            TypeScript PIA-style adapter (swappable for a Rust/WASM port)
tests/            vitest unit tests (palette, processing, image)
public/palettes/  bundled Lospec palette JSON
```

Algorithms sit behind a common TypeScript interface (`algorithms/types.ts`), so the PIA implementation can be replaced with a Rust/WASM port without touching the application. The original [pixelization](https://github.com/AlexandreBinninger/pixelization) repository depends on OpenBLAS, which complicates a browser WASM build; per the blueprint, the initial implementation is a TypeScript PIA-style pipeline.

### Processing pipeline (per image, inside a worker)

1. Decode to RGBA (browser decoder, or HEIC/TIFF fallback).
2. Classify: colour-count probe → flat-neighbour structure check → Xprite grid detection.
3. Process:
   - recoverable grid → Xprite `RecoverGrid` (TwoStage cell colours, adaptive palette snap);
   - native pixel art → preserve pixels, apply colour mapping only;
   - general → PIA-style abstraction at the selected output size.
   - Grid-recovery failure falls back to conversion at the selected size.
4. Colour mapping: OKLab palette snap or k-means quantization.
5. Nearest-neighbour upscale, PNG encode, save blob to IndexedDB.

## Defaults

Auto mode · no fixed palette (32 colours) · 64 px output · 4x upscale · PNG output.

## Licenses

MIT. Built-in palette data from Lospec (see each palette's author on lospec.com). Xprite is MIT with attributions in its NOTICE.md.