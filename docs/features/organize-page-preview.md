# Openable Organize page cards

**Branch:** `feature/organize-page-preview`
**Route:** `/tools/organize-pdf`
**Status:** implemented

## What it is

The Organize tool shows a grid of real PDF page thumbnails. Every card can now be opened into a large
preview dialog. The dialog keeps the full editing set available without leaving the page:

- Previous / next page
- Rotate the page 90°
- Move the page earlier or later
- Remove the page, or restore a removed page
- Close and return to the grid

The card itself still supports drag-to-reorder and the inline rotate / move / remove buttons. The dialog is
an additional, larger way to inspect and edit, not a replacement.

## Why it exists

Small thumbnails are enough to tell pages apart, but not enough to check details: a signature block, a
table row, a scanned page that came in sideways, or the difference between two similar pages. Users were
opening the PDF in another app just to confirm which page they were moving.

The large preview solves that without uploading the file or adding a second workflow. It also gives
touch users a comfortable target: tapping a card opens controls that are larger than the inline icon row.

## How it works

### Thumbnail generation

`src/hooks/use-page-thumbnails.ts`

1. The selected PDF's bytes are already in memory as a `Uint8Array`.
2. The hook imports `pdfjs-dist` in the browser and points `GlobalWorkerOptions.workerSrc` at
   `/pdf.worker.min.mjs`.
3. `getDocument({ data: new Uint8Array(input.data) })` gets a copy, because pdf.js may transfer the buffer
   to its worker.
4. Each page is rendered to an offscreen `<canvas>` at roughly 150 px wide (clamped to a 0.12–1.5 scale).
5. The canvas is encoded as a JPEG data URL at 0.72 quality. Data URLs are used because they survive React
   re-renders without object-URL lifecycle bugs.
6. Rendering yields to the browser between pages, so the grid stays responsive on long documents.
7. The first 150 pages are rendered. Page order still covers the whole document up to the Organize limit
   of 500 pages.

The hook exposes `{ thumbs, loading, renderedCount, totalPages, error }`.

### Preview state

`src/components/tools/OrganizeTool.tsx`

- `pages` is the ordered array of `{ source, rotation, deleted }` page states.
- `previewSource` is the **source page index** of the open card, not the current grid position. This is
  important: moving a page changes its position but not its source, so the dialog stays on the same page.
- `previewIndex` is derived with `pages.findIndex((page) => page.source === previewSource)`.
- The dialog is rendered with `createPortal(..., document.body)` so it sits above the sticky mobile run
  bar and is not clipped by the grid's scroll container.
- The backdrop closes on click; clicks inside the panel do not bubble out as backdrop clicks.
- Body scroll is locked while the dialog is open and restored on close.

### Editing from the dialog

The dialog reuses the same state functions as the grid:

| Action | Function |
| --- | --- |
| Rotate 90° | `rotatePage(previewIndex)` |
| Move earlier | `movePage(previewIndex, -1)` |
| Move later | `movePage(previewIndex, 1)` |
| Remove / restore | `togglePage(previewIndex)` |
| Previous / next | `previewNeighbor(-1 \| 1)` |

Nothing is written to the PDF until **Save** runs. The original file is never modified.

### Keyboard support

While the dialog is open:

| Key | Action |
| --- | --- |
| `Escape` | Close the dialog |
| `ArrowLeft` | Previous page |
| `ArrowRight` | Next page |
| `R` | Rotate the current page 90° |

The close button receives focus when the dialog opens. Cards are focusable and open with `Enter` or
`Space`. Icon buttons have explicit `aria-label`s.

### Drag versus click

Dragging a card sets `draggedRef.current = true`. A click that follows a drag is ignored, so dropping a
page does not accidentally open the dialog. The flag resets on the next task tick.

## Responsive behavior

The feature uses the app's existing breakpoints (Tailwind defaults: `sm` = 640 px, `md` = 768 px,
`lg` = 1024 px).

| Screen | Grid | Dialog | Controls |
| --- | --- | --- | --- |
| Phone (< 640 px) | 2 columns | Bottom sheet, full width, rounded top corners, max height 94vh | Wrapped rows, 36–40 px targets, large preview at up to 46vh |
| Tablet (640–1023 px) | 3 columns | Centered card with 1rem page padding, max width 4xl | Inline row wraps as needed |
| Desktop (≥ 1024 px) | 3 columns inside the tool column | Centered card, max height 90vh | Single row with keyboard hints visible |

Specific details:

- The dialog image is capped at `46vh` on phones and `52vh` on larger screens so the controls never fall
  below the fold.
- Rotated pages are scaled to 0.72 at 90°/270° to avoid clipping inside the preview area.
- The grid keeps its own `max-h-[58vh]` / `sm:max-h-[560px]` scroll area. The dialog is portaled, so it is
  not constrained by that scroll area.
- The footer uses `flex-wrap` and the Done button uses `ml-auto`; on narrow screens it drops to the next
  line rather than shrinking below a usable size.
- Touch targets in the dialog are 36 px (`h-9 w-9`) or larger; the grid's inline controls remain 32 px for
  density but are duplicated in the larger dialog.

## Accessibility

- Dialog uses `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`.
- Close button is focused on open; `Escape` closes.
- Cards use `role="button"`, `tabIndex={0}`, and an `aria-label` describing the page.
- Thumbnails have descriptive `alt` text.
- Removed pages are announced visually and in the dialog subtitle, not only by color.
- The grid status line uses `aria-live="polite"` for thumbnail rendering progress and errors.
- Focus rings come from the shared `IconButton`/`Button` styles.

## Tools and libraries used, and why

| Tool | Role | Why this one |
| --- | --- | --- |
| `pdfjs-dist` | Render PDF pages to canvas | The same engine already used by Organize, PDF-to-images, and previews. It handles real-world PDFs and runs in a worker. |
| `pdf-lib` | Produce the final organized PDF | Already the app's writer; preserves pages instead of rasterizing the whole document. |
| React 19 | State and UI | Existing stack. The dialog is ordinary state plus a portal, no new dependency. |
| `createPortal` (`react-dom`) | Render the dialog at `document.body` | Avoids clipping and stacking-context problems from the scroll container and sticky run bar. |
| Tailwind CSS | Responsive layout | Existing tokens and breakpoints; no one-off CSS file. |
| `lucide-react` | Icons (`Maximize2`, `X`, arrows, rotate, trash, undo) | Existing icon set, consistent stroke weight. |

No new npm packages were added for this feature.

## Where the code lives

| File | Purpose |
| --- | --- |
| `src/components/tools/OrganizeTool.tsx` | Grid, dialog, editing actions, keyboard handling |
| `src/hooks/use-page-thumbnails.ts` | pdf.js thumbnail rendering and loading/error state |
| `src/lib/pdf/organize.ts` | Applies the page order, rotations, and deletions to the output PDF |
| `src/components/ui.tsx` | `Button`, `IconButton`, `Card`, `Alert` primitives |
| `public/pdf.worker.min.mjs` | pdf.js worker, copied at install/build time |

## Verification

Run:

```bash
npm run typecheck
npm test
npm run build
```

Manual checks:

1. Open `/tools/organize-pdf` and load a multi-page PDF.
2. Confirm thumbnails appear (not blank page numbers).
3. Click a card: the large preview opens on that page.
4. Press `ArrowRight` / `ArrowLeft`: the preview moves through pages.
5. Press `R`: the page rotates in the dialog and the grid updates after closing.
6. Move the page earlier/later from the dialog: the position label updates.
7. Remove the page: the dialog shows the removed state; restore it.
8. Press `Escape`: the dialog closes and body scrolling returns.
9. On a phone-width viewport: the dialog is a bottom sheet, controls wrap, and the preview remains visible.
10. Save: the output matches the order, rotations, and removals shown in the grid.

## Limitations and trade-offs

- Thumbnails are capped at 150 pages. The grid can still reorder up to 500 pages; beyond 150 the cards show
  page numbers instead of images.
- Data URLs are convenient but memory-heavy for very large documents. The 150-page cap and 150 px width
  keep this bounded.
- The dialog does not implement a full focus trap. It focuses the close button and restores scroll, but a
  complete trap would be the next accessibility step if the app adopts a shared dialog primitive.
- Page duplication is not supported by Organize, so `source` is a stable identifier. If duplication is
  added later, the preview should key on a unique page instance ID instead.
- The dialog edits the in-memory page state only. Nothing is saved until the user runs Save, which is
  intentional and matches the rest of the tool.
