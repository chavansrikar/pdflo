# Visual page picker for Extract, Delete, and Rotate

**Branch:** `feature/visual-page-picker`
**Routes:** `/tools/extract-pdf-pages`, `/tools/delete-pdf-pages`, `/tools/rotate-pdf`
**Status:** implemented

## What it is

Extract, Delete, and Rotate previously asked for page numbers in a text field. The new picker shows the
actual pages as thumbnails. Click a page to select or deselect it; the range field stays in sync in both
directions.

- **Extract pages:** selected pages are kept, in selection order.
- **Delete pages:** selected pages are removed; everything else stays in original order.
- **Rotate pages:** selected pages rotate by the chosen angle.

Each picker also has **Select all** and **Clear**, plus a live selected count.

## Why it exists

Page-range syntax is precise but not visual. A user who wants “the signature page and the two exhibits”
has to count pages or open the PDF elsewhere. Thumbnails answer the real question — *which page is this?* —
without uploading anything.

The text field remains because it is faster for power users and handles pages beyond the thumbnail cap.

## How it works

### Selection model

The existing text input remains the single source of truth. The picker is a view over the parsed indices:

1. `pageInput` is parsed by `parsePageRanges` and converted to zero-based indices by
   `rangesToPageIndices`.
2. The picker receives `selected: number[]`.
3. Clicking a tile calls `onToggle(index)`.
4. The tool adds or removes that index, then writes the result back to `pageInput` with
   `formatPageIndices`.
5. The input change re-parses and updates the picker.

This keeps one source of truth and means typed ranges and clicked pages cannot disagree.

### Range formatting

`src/lib/pdf/ranges.ts`

`formatPageIndices([0, 1, 2, 4, 7, 8, 9])` returns `"1-3, 5, 8-10"`. Consecutive runs collapse; the
original order is preserved, so a custom extract order like `[4, 0, 1]` becomes `"5, 1-2"` rather than
being sorted. Empty input is valid and means “nothing selected”.

### Empty input

Previously, clearing the field produced a parse error. Now an empty field is treated as an empty
selection:

- Extract: nothing selected; the action is disabled.
- Delete: nothing selected; every page is kept; the action is disabled.
- Rotate: nothing selected; the action is disabled.

### Thumbnails

The picker reuses `usePageThumbnails`:

- pdf.js renders each page to a canvas in the browser.
- Thumbnails are JPEG data URLs at roughly 130 px wide.
- The first 150 pages get images.
- Pages beyond 150 still get numbered tiles and remain selectable.
- The picker renders up to 500 tiles; beyond that the range field is the tool for selection.
- Rendering yields between pages so the UI stays responsive.

### Delete safety

If every page is selected for deletion, the existing warning (“A PDF needs at least one page”) still
appears and the run button stays disabled.

## Responsive behavior

| Screen | Picker grid | Container | Controls |
| --- | --- | --- | --- |
| Phone (< 640 px) | 3 columns | `max-h-[46vh]` scroll area | Select all / Clear wrap beside the count |
| Tablet (640–1023 px) | 4 columns | `max-h-[420px]` | Same row when space allows |
| Desktop (≥ 1024 px) | 5 columns | `max-h-[420px]` | Same row |

- Tiles use `aspect-[3/4]`, so the grid does not jump as thumbnails arrive.
- Selected tiles get a mint border, a ring, and a check badge, not color alone.
- The page label sits on the tile so users do not have to count columns.
- The picker is placed below the range field, so the text workflow stays first for keyboard users.

## Accessibility

- Every tile is a real `<button>` with `aria-pressed`.
- Labels read “Select page N” / “Deselect page N”.
- Select all and Clear are real buttons with disabled states.
- Focus rings use the shared mint ring.
- Loading text and thumbnail progress are exposed as text below the grid.
- The count (`N selected`) is plain text, not an image.

## Tools and libraries used, and why

| Tool | Role | Why |
| --- | --- | --- |
| `pdfjs-dist` | Render page thumbnails | Same local renderer as Organize and PDF-to-images. |
| `parsePageRanges` / `rangesToPageIndices` | Text → indices | Already tested and shared with Split/Organize. |
| `formatPageIndices` | Indices → text | New inverse helper; keeps the range field in sync. |
| React 19 | State | Existing stack; no new dependency. |
| Tailwind CSS | Responsive grid | Existing breakpoints and tokens. |
| `lucide-react` | Check icon | Existing icon set. |

No new npm packages were added.

## Where the code lives

| File | Purpose |
| --- | --- |
| `src/components/tools/PageThumbnailPicker.tsx` | Reusable picker UI |
| `src/components/tools/PageSelectionTool.tsx` | Extract and Delete integration |
| `src/components/tools/RotateTool.tsx` | Rotate integration |
| `src/lib/pdf/ranges.ts` | `formatPageIndices` and existing range helpers |
| `tests/ranges.test.ts` | Formatting and round-trip tests |
| `src/hooks/use-page-thumbnails.ts` | Local pdf.js thumbnails |

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Manual checks:

1. Open Extract, load a PDF, click pages 2 and 4: the range field shows `2, 4`.
2. Type `1-3`: the corresponding thumbnails highlight.
3. Click a highlighted page: it deselects and the range field updates.
4. Clear: the field empties, the count is 0, and the run button is disabled.
5. Select all: every page highlights; Delete shows the “keep at least one page” warning.
6. Repeat on Rotate with “Choose pages”.
7. On a phone viewport: 3 columns, tiles remain tappable, and the picker scrolls inside its own box.
8. Extract a selection: output page count and order match the selection.

## Limitations and trade-offs

- Thumbnails are limited to the first 150 pages; all pages remain selectable as numbered tiles.
- The picker renders at most 500 tiles. The range field covers the rest.
- Toggling appends new pages to the end of the selection. For Extract, this means a clicked page joins the
  output after previously selected pages; type a custom order if you need a different sequence.
- No shift-click range selection yet. It would be a natural follow-up, but it needs an anchor index and
  careful behavior when the selection is reordered.
- Thumbnails are regenerated per tool mount. A shared cache keyed by file ID would reduce repeated work if
  users move between Extract, Delete, and Rotate with the same file.
