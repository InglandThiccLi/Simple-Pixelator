# Simple Pixelator

Batch convert fake AI pixel arts and general images into real pixel art. Support custom palette upload. **All processing happens locally** — images never leave your device.

> **Demo available [here](https://simple-pixelator.cary-li.workers.dev/).**

## Features

- **Fix fake AI pixel art** — recovers the true pixel grid of enlarged/AI-generated pixel art (inconsistent cell sizes, wobble, fake anti-aliasing) via [Xprite](https://github.com/rhinoc/xprite-pixelate) (MIT, TypeScript + WebAssembly).
- **Convert general images** — photos and illustrations become pixel art through a PIA-style (Pixelated Image Abstraction, Gerstner et al. 2012) pipeline: bilateral filtering → structure-aware cell abstraction → iterative OKLab colour refinement.
- **Batch processing** — a limited Comlink worker pool processes images concurrently off the main thread, with per-image progress and a failure dialog.
- **Palettes** — 11 built-in [Lospec](https://lospec.com/palette-list) palettes bundled locally (works offline), custom `.pal` upload (JASC-PAL text and RIFF PAL binary, detected by content), palette extraction from images (>256 colours are quantized down), swatch editing with a colour picker, persisted in IndexedDB.
- **Colour mapping** — perceptual OKLab nearest-colour palette snapping, or automatic k-means quantization (8–256 colours).
- **Output control** — shorter-side output size (8–512 px) and nearest-neighbour upscaling (1x/2x/4x/8x), PNG output.
- **Downloads** — individual PNGs or a single ZIP (recommended for bulk; browsers may block rapid-fire downloads).
- **Persistence** — settings, image metadata and outputs survive reloads; blobs live in IndexedDB, not in localStorage.

## Supported Image Formats

| Format | Handling |
| --- | --- |
| JPG / PNG / WebP / AVIF | Browser decoder |
| GIF | Browser decoder, **first frame only** |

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
  pia/            TypeScript PIA-style adapter
tests/            vitest unit tests (palette, processing, image)
public/palettes/  bundled Lospec palette JSON
```

### Processing pipeline (per image, inside a worker)

1. Decode to RGBA (browser decoder).
2. Process:
   - recoverable grid → Xprite `RecoverGrid` (TwoStage cell colours, adaptive palette snap);
   - native pixel art → preserve pixels, apply colour mapping only;
   - general → PIA-style abstraction at the selected output size.
   - Grid-recovery failure falls back to conversion at the selected size.
3. Colour mapping: OKLab palette snap or k-means quantization.
4. Nearest-neighbour upscale, PNG encode, save blob to IndexedDB.

## Examples

**CaribBean (Apollo-46, 64px)**
| Before | After |
| --- | --- |
| <img src="test_images/General Images/CaribBean.jpg" alt="CaribBean Before" width="128px" height="auto"> | <img src="test_images/Result Examples/CaribBean (Apollo-46. 64px).png" alt="CaribBean After" width="128px" height="auto"> |

**Lenna (CC-29, 64px)**
| Before | After |
| --- | --- |
| <img src="test_images/General Images/Lenna.png" alt="Lenna Before" width="128px" height="auto"> | <img src="test_images/Result Examples/Lenna (CC-29, 64px).png" alt="Lenna After" width="128px" height="auto"> |

**Starry_Night (Lospec500-42, 128px)**
| Before | After |
| --- | --- |
| <img src="test_images/General Images/Starry_Night.jpg" alt="Starry Night Before" width="128px" height="auto"> | <img src="test_images/Result Examples/Starry_Night (Lospec500-42, 128px).png" alt="Starry Night After" width="128px" height="auto"> |

**Flowers (Endesga-32, background removed)**
| Before | After |
| --- | --- |
| <img src="test_images/AI Pixel Art/flowers.png" alt="Flowers Before" width="128px" height="auto"> | <img src="test_images/Result Examples/flowers (Endesga-32, bgrm).png" alt="Flowers After" width="128px" height="auto"> |

**Forest (Auto Coloring with 32 colors)**
| Before | After |
| --- | --- |
| <img src="test_images/AI Pixel Art/forest.png" alt="Forest Before" width="128px" height="auto"> | <img src="test_images/Result Examples/forest (AUTO-32).png" alt="Forest After" width="128px" height="auto"> |

**Walking Sprite (SLSO8-8)**
| Before | After |
| --- | --- |
| <img src="test_images/AI Pixel Art/walking sprite.png" alt="Walking Sprite Before" width="128px" height="auto"> | <img src="test_images/Result Examples/walking sprite (SLSO8-8).png" alt="Walking Sprite After" width="128px" height="auto"> |

## Licenses

MIT. Built-in palette data from Lospec (see each palette's author on lospec.com). Xprite is MIT with attributions in its NOTICE.md.