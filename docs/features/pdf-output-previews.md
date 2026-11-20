# PDF output previews

**Branch:** `feature/pdf-output-previews`
**Applies to:** every tool that produces a PDF, through the shared `ResultPanel`
**Status:** implemented

## What it is

When a tool finishes, the result panel now shows a real first-page preview of the produced PDF instead of
a generic file icon.

- **Single PDF result:** a larger first-page thumbnail above the download button.
- **Multiple PDF results:** a small first-page thumbnail in each file row, up to the first 12 PDFs.
- **Image results:** unchanged; they already show full image previews.
- **Non-PDF results:** unchanged; they keep the file icon.

The preview is generated from the output bytes already in the browser. Nothing is uploaded.

## Why it exists

A download button proves a file exists, not that it is the right file. A first-page preview answers the
questions users actually have before saving:

- Did the merge put the right document first?
- Did the split produce the expected page?
- Did the rotation apply to the page I meant?
- Is the output blank, cropped, or upside down?

This is especially important for the destructive-looking tools (delete, crop, clean) where the user wants
reassurance before replacing their working copy.

## How it works

### `PdfThumbnail`

`src/components/tools/PdfThumbnail.tsx`

1. Accepts either a `Blob` or a `Uint8Array` — the two shapes `ToolResult` already uses.
2. If it is a `Blob`, reads it with `arrayBuffer()`; otherwise uses the bytes directly.
3. Imports `pdfjs-dist`, points the worker at `/pdf.worker.min.mjs`, and opens the document.
4. Renders page 1 to an offscreen canvas at roughly the requested width (clamped to a 0.12–1.5 scale).
5. Encodes the canvas as a JPEG data URL at 0.75 quality.
6. Frees the canvas and destroys the pdf.js loading task.
7. On failure, renders a file icon instead of a broken image.
8. Uses a `cancelled` flag so a result that changes mid-render cannot set state on an unmounted component.

### `ResultPanel` integration

`src/components/tools/ResultPanel.tsx`

- `isPdf(mime, name)` checks the MIME type and the `.pdf` extension.
- A single PDF gets a centered preview capped at `max-h-64` with a “First page preview” caption.
- A multi-file result gets 40 px thumbnails in the file rows.
- Multi-file PDF previews stop at `PDF_PREVIEW_LIMIT = 12` to avoid spawning dozens of pdf.js documents
  for a 100-page split.
- If there are more than 12 PDFs, a note says previews cover the first 12 and every file still downloads.

## Responsive behavior

| Screen | Single PDF preview | Multi-file rows | Notes |
| --- | --- | --- | --- |
| Phone (< 640 px) | Centered, max height 16rem, width auto | 40 px square thumbnail + truncated filename + download icon | Preview never pushes the download button off-screen |
| Tablet (640–1023 px) | Same, more horizontal room | Same | File names truncate rather than wrap the row |
| Desktop (≥ 1024 px) | Same, inside the result card | Same | Full filename visible in most cases |

- The single preview uses `max-h-64 w-auto object-contain`, so portrait and landscape pages both fit.
- Multi-file thumbnails use `object-cover` in a fixed 40 px square, keeping rows aligned.
- The preview sits inside the existing mint result panel, so it inherits the same padding and borders.

## Accessibility

- Every preview image has descriptive `alt` text: “First page of `<filename>`”.
- The loading state exposes “Rendering preview of …” through `aria-label`.
- The failed state exposes “`<filename>` preview unavailable” and keeps the file icon.
- The preview is decorative confirmation; the download button remains the primary labelled action.
- No new keyboard interaction is required.

## Tools and libraries used, and why

| Tool | Role | Why |
| --- | --- | --- |
| `pdfjs-dist` | Render page 1 | Same local renderer used by Organize, PDF-to-images, and thumbnails. |
| Canvas 2D | Rasterize the page | Native browser API; no extra dependency. |
| React 19 | Lifecycle and state | Existing stack. |
| Tailwind CSS | Sizing and layout | Existing tokens and breakpoints. |
| `lucide-react` | Fallback file icon | Existing icon set. |

No new npm packages were added.

## Where the code lives

| File | Purpose |
| --- | --- |
| `src/components/tools/PdfThumbnail.tsx` | Reusable first-page PDF thumbnail |
| `src/components/tools/ResultPanel.tsx` | Single and multi-file result rendering |
| `src/types/pdf.ts` | `ToolResult` / `OutputFile` shapes |
| `public/pdf.worker.min.mjs` | pdf.js worker |

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Manual checks:

1. Merge two PDFs: the result shows the first page of the merged file.
2. Split into many files: each of the first 12 rows shows a thumbnail; later rows show a file icon.
3. Rotate a PDF 90°: the preview reflects the new orientation.
4. Extract pages: the preview is the first extracted page, not the original first page.
5. Produce a text or DOCX result: no PDF preview is attempted.
6. Open the result on a phone-width viewport: the preview fits and the download button remains visible.
7. Try a damaged or password-protected output if available: the fallback icon appears, not a broken image.

## Limitations and trade-offs

- Only page 1 is previewed. A multi-page output may still have a problem on a later page.
- Multi-file previews are capped at 12. This is deliberate: each preview opens a pdf.js document, and a
  100-file split should not create 100 renderers.
- No click-to-zoom on the preview yet. The next step would be a shared lightbox, similar to Organize.
- Encrypted or malformed PDFs fall back to an icon; they do not block the download.
- Previews add a small amount of render work after a task completes. It happens after the result is ready,
  so it does not delay the download button.
