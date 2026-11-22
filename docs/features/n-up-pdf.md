# N-up PDF: multiple pages per sheet

**Branch:** `feature/n-up-pdf`
**Route:** `/tools/n-up-pdf`
**Status:** implemented

## What it is

N-up PDF turns a long document into a print-ready handout by placing several source pages on each output
sheet. The tool supports:

- **2, 4, 6, or 9 pages per sheet**
- **A4, US Letter, or match the first page**
- **Portrait or landscape** sheets
- **Four margin/gap presets** from none to wide
- **Optional thin borders** around each placed page
- A live **sheet preview** that shows the grid and cell order before running
- The full **output inspector** after running, so every sheet can be checked before download

The original PDF is never modified. The new PDF is built locally with pdf-lib.

## Why it exists

Printing a 40-page report at one page per sheet wastes paper and produces a stack that is awkward to carry.
Most desktop print dialogs have a “pages per sheet” option, but that setting is buried, unavailable on many
phones, and does not produce a saved PDF. Users who need a handout, a contract pack, or a compact reference
sheet often resort to screenshots or an online converter that uploads the document.

N-up is a natural companion to Organize and Rotate:

1. Reorder or fix page angles.
2. Build a compact sheet layout.
3. Inspect the result.
4. Print or share.

Because the pages are embedded rather than rasterized, text stays sharp and the output stays much smaller
than an image-based handout.

## How it works

### Layout model

`src/lib/pdf/n-up.ts`

The sheet is divided into a row-major grid. The grid depends on the preset and orientation:

| Pages per sheet | Portrait | Landscape |
| --- | --- | --- |
| 2 | 1 column × 2 rows | 2 columns × 1 row |
| 4 | 2 × 2 | 2 × 2 |
| 6 | 2 × 3 | 3 × 2 |
| 9 | 3 × 3 | 3 × 3 |

`getGrid()` returns the columns and rows. `buildCells()` converts the sheet size, grid, and margin into
cell rectangles. The first cell is the top-left; the last is the bottom-right.

### Sheet size

`resolveSheetSize()`

- **A4:** 595.28 × 841.89 pt
- **US Letter:** 612 × 792 pt
- **Match first page:** the first page’s CropBox dimensions

Orientation then forces the long side horizontal (landscape) or vertical (portrait). For “match first
page”, this can rotate the sheet dimensions, which is intentional and shown in the preview.

### Fitting a page into a cell

`placePageInCell()`

1. Read the source page’s CropBox dimensions. Using CropBox instead of MediaBox avoids printer marks and
   bleed areas when the PDF defines them.
2. Swap width and height when the page rotation is 90° or 270°, so the *visible* page is fitted.
3. Compute `scale = min(availableWidth / displayWidth, availableHeight / displayHeight)`.
4. Center the resulting box inside the cell.
5. Shift the pdf-lib draw anchor for rotated pages. pdf-lib rotates around the draw anchor, so a 90° page
   needs its anchor moved to the right edge, a 180° page to the top-right, and a 270° page to the top edge.
   The returned `box` is the visible rectangle used for borders.

The helper is unit-tested for 0°, 90°, 180°, and 270° rotations, including padding, and every visible box
is checked to stay inside its cell.

### Building the PDF

`nUpPdf()`

1. Loads the source with the shared `loadPdf()` helper, which handles encrypted and damaged files.
2. Rejects empty documents and documents over `MAX_TOTAL_PAGES` (5,000).
3. Creates the output document and one page per sheet.
4. For each source page, embeds the CropBox with `output.embedPage()` and draws it into the next cell.
5. Draws an optional 0.5 pt gray border around the visible page box.
6. Leaves unused cells on the final sheet blank.
7. Seals the output with consistent metadata and returns the bytes.

Pages are embedded as Form XObjects, not rendered to images. Links, form fields, comments, and signatures
are not carried over; visible page content is.

### UI state

`src/components/tools/NUpTool.tsx`

- `pagesPerSheet`: 2, 4, 6, or 9 (default 4).
- `orientation`: portrait or landscape (default portrait).
- `pageSize`: A4, Letter, or source (default A4).
- `margin`: 0, 12, 24, or 36 pt (default 12).
- `border`: boolean (default on).
- The sheet preview derives `getGrid()` and renders a CSS grid with numbered cells.
- The sheet count is `ceil(pages / pagesPerSheet)`; the last-sheet note appears only when the final sheet
  is partially filled.

## Responsive behavior

The feature uses the existing breakpoints (`sm` = 640 px, `lg` = 1024 px).

| Screen | Layout | Preview | Controls |
| --- | --- | --- | --- |
| Phone (< 640 px) | Single column: file, fields, preview, notice | Centered, 128 px wide (portrait) or 192 px wide (landscape) | Pills wrap; selects are full width |
| Tablet (640–1023 px) | Two-column field rows, preview below | Same | Comfortable tap targets |
| Desktop (≥ 1024 px) | Fields on the left, preview in a 260 px sidebar | Sticky-feeling aside at the top of its column | Same controls in a denser layout |

- The page-count pills are 2, 4, 6, and 9, each a large radio target.
- The preview uses `aspect-[1/1.414]` or `aspect-[1.414/1]`, so it does not jump when settings change.
- The fields use the existing `Field`, `Select`, `SegmentedControl`, and `Checkbox` primitives.
- The result panel and output inspector are shared with every other tool, so the post-run experience is
  already mobile-tested.

## Accessibility

- Pages-per-sheet and orientation use native radio inputs inside labelled groups.
- Every select has a visible label and matching `id`.
- The sheet preview has `role="img"` and an `aria-label` describing the grid; its numbered cells are
  decorative and hidden from assistive technology.
- The border checkbox has a label and description.
- The run bar reports the number of sheets in its label.
- Errors use the shared `Alert` with readable copy.
- The result inspector supplies the dialog semantics, focus handling, and keyboard navigation.

## Tools and libraries used, and why

| Tool | Role | Why |
| --- | --- | --- |
| `pdf-lib` | Read the source, embed pages, draw borders, write the output | Already the app’s PDF writer. `embedPage` preserves vector content instead of rasterizing. |
| `PDFDocument.getCropBox()` | Use the visible page area | Avoids print marks and bleed when present. |
| React 19 | Form state and preview | Existing stack; no new dependency. |
| Tailwind CSS | Responsive grid and sheet preview | Existing tokens and breakpoints. |
| `lucide-react` | `Grid2X2` icon and run-bar icon | Existing icon set. |

No new npm packages were added.

## Where the code lives

| File | Purpose |
| --- | --- |
| `src/lib/pdf/n-up.ts` | Grid math, sheet sizing, rotation placement, PDF builder |
| `src/components/tools/NUpTool.tsx` | Tool form, live sheet preview, run flow |
| `src/lib/tools.ts` | Tool metadata, SEO copy, FAQs, category, related tools |
| `src/lib/tool-extras.ts` | Advanced guidance and alternatives |
| `src/components/ToolIcon.tsx` | `Grid2X2` icon mapping |
| `src/app/tools/[slug]/page.tsx` | Route component mapping and static params |
| `tests/n-up.test.ts` | 12 layout and integration tests |

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Manual checks:

1. Open `/tools/n-up-pdf` and load a multi-page PDF.
2. Switch 2 / 4 / 6 / 9: the preview grid changes and the sheet count updates.
3. Switch portrait / landscape: the preview aspect and grid change; 2-up becomes side by side.
4. Choose A4, Letter, and Match first page: the output sheet dimensions follow the choice.
5. Change the margin: the preview spacing changes; the output pages gain or lose whitespace.
6. Turn borders off: the output has no gray boxes.
7. Run the tool: the result panel shows the sheet count and size.
8. Open the output inspector: page through every sheet and check the last sheet’s empty cells.
9. Use a PDF with a rotated page: the page appears upright in the handout.
10. Use a PDF with a CropBox smaller than its MediaBox: the visible area is used, not the bleed.
11. On a phone-width viewport: fields stack, the preview remains visible, and the run bar stays reachable.
12. Try an encrypted PDF: a readable error appears and the original file is unchanged.

## Limitations and trade-offs

- **Visual content only.** Links, form fields, comments, attachments, and digital signatures are not
  preserved. The pages look right; they are not interactive.
- **No booklet imposition.** This is N-up, not a saddle-stitch booklet. Pages are placed in reading order,
  not reordered for folding.
- **No per-page overrides.** Every source page uses the same grid and margin. Mixed orientations are
  fitted into their cells but do not change the sheet.
- **No page selection.** All pages are included. Use Extract or Split first if only some pages belong in
  the handout.
- **Blank cells are blank.** The last sheet is not padded with extra pages.
- **CropBox, not bleed.** If a print workflow expects bleed marks, they are intentionally excluded.
- **Browser memory.** Very large documents are bounded by the 5,000-page limit and the browser’s memory.
  Splitting first is still the safer route for huge files.
