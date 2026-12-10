# Image conversion tools

Seven tools convert between JPG, PNG, and WebP entirely in the browser. They share one workspace, `src/components/tools/ImageConvertTool.tsx`, and one conversion library, `src/lib/image/convert.ts`. No image is uploaded, queued, or stored on a server.

## Slugs

| Slug | Label | Default output |
| --- | --- | --- |
| `jpeg-to-jpg` | JPEG to JPG | JPG |
| `png-to-jpg` | PNG to JPG | JPG |
| `jpg-to-png` | JPG to PNG | PNG |
| `webp-to-jpg` | WebP to JPG | JPG |
| `jpg-to-webp` | JPG to WebP | WebP |
| `png-to-webp` | PNG to WebP | WebP |
| `webp-to-png` | WebP to PNG | PNG |

The slug the visitor opens selects the initial output format; the RadioPill control can override it. All seven routes are free (`amount: 0`), live under the `convert` category, and use the existing `images-to-pdf` / `pdf-to-images` icons. Search aliases and the "new tool" set live in `src/lib/tools/index.ts`.

## How it works

1. `isSupportedImage` filters the file picker to `image/jpeg`, `image/png`, and `image/webp` (by MIME when available, otherwise by extension). Renamed GIFs and SVGs are rejected.
2. `convertImageBlob` decodes the file with `createImageBitmap` (including `imageOrientation: 'from-image'`), falls back to a plain `createImageBitmap`, then to an `Image` with an object URL.
3. The decoded pixels are drawn onto an off-screen `<canvas>` at their original size. JPG output is drawn over a white fill because it has no alpha channel; PNG and WebP keep transparency.
4. `canvas.toBlob` encodes to the target MIME: PNG is lossless and ignores `quality`; JPG and WebP use the 50–100% quality slider. If the browser cannot encode WebP, `toBlob` returns a PNG blob — that case is detected and reported instead of silently saving the wrong format.
5. Files are converted one at a time. Progress is updated before and after each file, and `yieldToBrowser()` from `src/lib/pdf/progress.ts` lets the tab paint between files.
6. `convertedName` gives each result a safe base name with the new extension. Results are returned as `ToolResult.outputs` with `outputMode: 'zip'`, so the existing `ResultPanel` handles previews, individual downloads, the ZIP, and the local proof file.

Images above 40 megapixels are refused with a friendly error before a canvas is allocated. HEIC, GIF, SVG, and PDF inputs are outside the supported set.

## Honest caveats

- **JPEG to JPG re-encodes.** JPEG and JPG are the same format; this tool only earns its place when you want a clean `.jpg` file or a different quality. If the name is fine, keep the original — re-encoding can lose a little detail.
- **Lossy targets lose detail.** JPG and WebP re-encode the pixels. PNG is lossless, but it cannot recover detail that was already discarded by a lossy source.
- **Transparency.** JPG flattens transparent pixels onto white. PNG and WebP keep the alpha channel, but WebP at the offered quality is still lossy for colour detail.
- **Animation.** Only the browser's decoded frame is written. Animated WebP is not preserved frame by frame.
- **Browser support.** WebP encoding depends on the browser; unsupported engines get a clear message pointing to JPG or PNG.

## Verification

```bash
npm run typecheck   # registry entries, lazy components, and strict TS
npm test            # convertedName / isSupportedImage + full tool-registry invariants
npm run build       # static generation of all 7 new tool routes
```

Manual checks on a running dev server:

1. Visit `/tools/png-to-jpg`, add a transparent PNG, convert at 90% quality: the preview background should be white and the ZIP should contain `*.jpg`.
2. Visit `/tools/jpg-to-png`, confirm PNG is preselected and the quality slider is hidden; convert a JPG and check the result is lossless PNG with the original base name.
3. Visit `/tools/png-to-webp`, keep transparency, and confirm the result still has an alpha channel in a viewer.
4. Add several files to one batch and watch progress advance between images; remove a file and confirm it disappears from the list.
5. Try a GIF or SVG and confirm the friendly "not a supported image" message; try a very large image to see the 40-megapixel guard.
6. Open a converted result and verify individual downloads, "Download all as ZIP", and "Download proof" all work, with no network request carrying image bytes.
