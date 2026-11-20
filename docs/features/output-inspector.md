# Full PDF output inspector

**Branch:** `feature/output-inspector`
**Applies to:** every tool that produces a PDF, through the shared `ResultPanel`
**Status:** implemented

## What it is

The result panel used to show only the first page of a produced PDF. The inspector opens the **whole
document** before download:

- Click the large first-page preview (single result) or any PDF thumbnail (multi-file result).
- Page through the result with Previous / Next, the arrow keys, or a page-number field.
- Zoom to **Fit**, **1.5×**, or **2×**. Zoomed pages scroll inside the preview area.
- Download the file directly from the inspector.
- Close with **Done**, the **X**, `Esc`, or a click on the backdrop.

Everything is rendered locally from the output bytes already in memory. The file is never uploaded.

## Why it exists

The first-page preview answered “did the tool produce something?” It did not answer the questions that
matter before saving:

- Did the split put the right page in each file?
- Did the rotation apply to the page I selected?
- Is the last page blank after cropping or cleaning?
- Did the merge preserve the page I expected in the middle?

Opening the result in another app was the old workaround. It broke the local-first workflow, especially on
phones where downloading first and finding the file later is friction. The inspector keeps verification in
the same tab, before the download.

## How it works

### Entry points

`src/components/tools/ResultPanel.tsx`

- Single PDF result: the first-page preview is a button labelled “Preview all pages of `<file>`”, with an
  **Inspect** badge.
- Multi-file result: each PDF row’s 40 px thumbnail is a button with the same label. The row’s download
  button remains separate.
- Non-PDF results keep the existing file icon and are not inspectable.
- Choosing a new result closes any open inspector.

The inspector is rendered through `createPortal(..., document.body)`, so it is not clipped by the result
card or the tool’s scroll container.

### Loading the document

`src/components/tools/PdfInspector.tsx`

1. Imports `pdfjs-dist` dynamically, so pdf.js is not part of the initial page bundle.
2. Points `GlobalWorkerOptions.workerSrc` at `/pdf.worker.min.mjs`.
3. Reads a `Blob` with `arrayBuffer()`, or accepts a `Uint8Array` directly.
4. Copies the bytes before calling `getDocument({ data: new Uint8Array(bytes) })`. pdf.js may transfer the
   buffer to its worker; the copy protects the original output bytes used by the download button.
5. Stores the `PDFDocumentProxy` and page count.
6. On unmount or file change, destroys the loading task. A cancelled load that finishes after unmount is
   destroyed immediately.

### Rendering a page

Pages are rendered **on demand**, not all at once:

1. A `ResizeObserver` measures the scroll area.
2. The page’s base viewport gives its natural size.
3. The canvas is sized for the available width times the zoom level, multiplied by device pixel ratio
   (capped at 2).
4. Canvas dimensions are capped at 4096 px per side, so a very tall page cannot allocate an enormous
   bitmap.
5. The page is drawn to the canvas with a white background.
6. The render task is cancelled when the page, zoom, or container size changes.
7. `RenderingCancelledException` is ignored; real failures show a message and a download fallback.

The canvas uses CSS width for layout and a larger backing store for sharpness on high-density screens.

### Page navigation

- Previous / Next buttons clamp to `1…pageCount`.
- The page field accepts typed numbers, commits on `Enter` or blur, and clamps out-of-range values.
- The field resets to the current page if the input is empty or not a number.
- Changing page or zoom scrolls the preview back to the top-left.
- The header subtitle always shows “Page X of Y”.

### Zoom

Zoom is a native radio group (`Fit`, `1.5×`, `2×`) built from the shared `SegmentedControl` and
`RadioPill`. At `Fit`, the page is centered. At higher zoom, the canvas is left-aligned and the container
scrolls horizontally, so no part of the page becomes unreachable.

### Keyboard

| Key | Action |
| --- | --- |
| `ArrowLeft` / `ArrowRight` | Previous / next page |
| `+` / `=` | Zoom in (Fit → 1.5× → 2×) |
| `-` | Zoom out (2× → 1.5× → Fit) |
| `Esc` | Close the inspector |

The handler ignores arrow keys while focus is in an input, textarea, or content-editable element, so typing
a page number and using the radio group behave normally.

## Responsive behavior

| Screen | Dialog | Toolbar | Page area |
| --- | --- | --- | --- |
| Phone (< 640 px) | Bottom sheet, full width, 94vh, rounded top corners | Page controls and zoom/download wrap onto separate rows | Fit-to-width canvas; zoomed pages scroll; 12 px padding |
| Tablet (640–1023 px) | Centered card, 90vh, 1rem page padding, max width 5xl | Usually two rows | Fit-to-width or zoomed scroll area |
| Desktop (≥ 1024 px) | Centered card, 90vh, max width 5xl | One row when space allows | Fit-to-width or zoomed scroll area |

- The dialog is a flex column: header and toolbar keep their height, the page area takes the remaining
  space, and the footer stays visible.
- The toolbar uses `flex-wrap`; it never forces horizontal page scrolling.
- The canvas is sized from the **container** width, not the viewport, so it fits correctly inside the
  modal on every breakpoint.
- The keyboard hint is hidden on phones; the touch-friendly arrows and page field remain.
- Toolbar buttons are 36 px (`h-9 w-9`) on all screens.

## Accessibility

- `role="dialog"`, `aria-modal="true"`, and `aria-labelledby` name the dialog after the file.
- The close button receives focus when the inspector opens.
- Page navigation and download are real buttons with labels and disabled states.
- The page field has an `aria-label` and numeric input mode.
- Zoom uses native radio inputs, so screen readers announce the group and selection.
- The canvas has `role="img"` and an `aria-label` such as “Page 2 of merged.pdf”.
- Loading and rendering states are text plus a spinner, not motion alone.
- Errors are announced in the page area and offer a download fallback.
- Body scroll is locked while the inspector is open and restored on close.

## Tools and libraries used, and why

| Tool | Role | Why |
| --- | --- | --- |
| `pdfjs-dist` | Parse and render PDF pages | The same local engine used by thumbnails, Organize, and PDF-to-images. It handles real-world PDFs and runs in a worker. |
| `ResizeObserver` | Track the preview area width | Native API; the canvas stays fitted when the dialog or viewport changes. |
| Canvas 2D | Rasterize the current page | Native, no extra dependency, and sharp at the device pixel ratio. |
| `createPortal` (`react-dom`) | Render the dialog at `document.body` | Avoids clipping and stacking-context issues from the result card. |
| React 19 | State and effects | Existing stack; no new dependency. |
| Tailwind CSS | Responsive dialog and toolbar | Existing tokens and breakpoints. |
| `lucide-react` | Arrows, download, close, loader | Existing icon set and stroke weight. |

No new npm packages were added. pdf.js was already a dependency.

## Where the code lives

| File | Purpose |
| --- | --- |
| `src/components/tools/PdfInspector.tsx` | Dialog, document loading, page rendering, zoom, navigation, keyboard |
| `src/components/tools/ResultPanel.tsx` | Clickable previews and inspector state |
| `src/components/tools/PdfThumbnail.tsx` | First-page thumbnail used behind the click target |
| `public/pdf.worker.min.mjs` | pdf.js worker, copied by the install/build scripts |
| `docs/features/pdf-output-previews.md` | The first-page preview this feature extends |

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Manual checks:

1. Merge two PDFs and click the result preview: the inspector opens on page 1.
2. Use Next / Previous and the arrow keys: the page changes and the header updates.
3. Type a page number and press Enter: the inspector jumps to that page.
4. Type `999` and blur: it clamps to the last page.
5. Choose 2×: the page enlarges and scrolls inside the dialog; choose Fit to return.
6. Press `Esc`: the dialog closes and the page scrolls normally again.
7. Split into several PDFs and click a row thumbnail: the inspector opens that file, not the first result.
8. Download from the inspector: the file saves and the inspector stays open.
9. Open a non-PDF result: no inspector affordance appears.
10. On a phone-width viewport: the dialog is a bottom sheet, the toolbar wraps, and the page remains
    visible and scrollable.
11. Try a damaged or encrypted PDF if available: the inspector shows an error and the download fallback,
    not a blank dialog.

## Limitations and trade-offs

- One page is rendered at a time. There is no continuous-scroll document view; that would hold many large
  canvases in memory on phones.
- The preview is a raster image. Text cannot be selected or searched inside the inspector.
- Zoom is stepped (Fit / 1.5× / 2×), not free pinch-zoom. Browser pinch still works, but it zooms the whole
  page UI rather than just the canvas.
- Canvas dimensions are capped at 4096 px per side to bound memory. Extremely large pages are downscaled
  slightly at 2×.
- There is no full focus trap. The close button is focused on open and `Esc` closes, matching the Organize
  preview dialog. A shared dialog primitive would be the next accessibility step.
- Multi-file results remain capped at 12 inline thumbnails. Files beyond that still download normally but
  do not have an inline inspector entry point.
- The inspector reads the produced bytes, not the source file, so it always shows what will actually be
  downloaded.
