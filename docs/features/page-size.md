# Page size: resize every PDF page

**Branch:** `feature/page-size`
**Route:** `/tools/resize-pdf`
**Status:** implemented

## What it is

Page Size rebuilds a PDF so every page has the same target dimensions. It supports:

- **A4, US Letter, Legal, A3, and A5**
- **Match the first page** for documents that already use the right size
- **Portrait, landscape, or match the first page’s orientation**
- **Fit** (preserve proportions) or **Stretch** (fill the page)
- **Four margins** from none to 36 pt
- A live **page preview** showing the target sheet, margins, and scaled page
- The shared **output inspector** for checking every page before download

The source PDF is not modified. Metadata is preserved, and text stays selectable because pages are
embedded as vector content rather than rasterized.

## Why it exists

Page size is one of the most common reasons a PDF fails a practical task:

- A printer only has Letter paper, but the file is A4.
- A visa or grant portal requires A4, and the scan came out at a random size.
- A scanned document mixes sizes because the feeder pulled pages differently.
- A handout looks inconsistent because each page came from a different source.
- A form expects a fixed page size and the current page floats in the middle.

Most desktop print dialogs can scale to paper size, but that setting is buried and does not produce a
saved PDF. Phone users often have no equivalent. Online converters upload the document. This tool keeps
the operation local and gives a real preview.

## How it works

### Target size

`src/lib/pdf/page-size.ts` → `resolvePageSize()`

- Presets use their natural portrait dimensions:
  - A4: 595.28 × 841.89 pt
  - Letter: 612 × 792 pt
  - Legal: 612 × 1008 pt
  - A3: 841.89 × 1190.55 pt
  - A5: 419.53 × 595.28 pt
- **Match first page** uses the first page’s CropBox.
- Orientation forces the long side horizontal (landscape) or vertical (portrait). **Match** follows the
  first page’s width/height relationship.

### Placement

`src/lib/pdf/placement.ts` → `placePageInBox()`

This module was extracted from the N-up tool so both features share one tested placement model.

1. Read the source page’s CropBox, so print marks and bleed are excluded.
2. Swap width and height when the source rotation is 90° or 270°.
3. For **Fit**, scale by `min(availableWidth / displayWidth, availableHeight / displayHeight)`.
4. For **Stretch**, use the full available width and height regardless of aspect ratio.
5. Center the visible box inside the content area.
6. Shift the pdf-lib draw anchor for rotated pages. pdf-lib rotates around the draw anchor, so a 90°
   page needs its anchor at the right edge, 180° at the top-right, and 270° at the top edge.

The returned `box` is the visible rectangle. Page Size uses it for the preview; N-up uses it for borders.

### Rebuilding

`resizePdf()`

1. Loads the source with the shared `loadPdf()` helper.
2. Rejects empty documents and documents over `MAX_TOTAL_PAGES` (5,000).
3. Resolves the target size from the first page’s CropBox.
4. Creates one output page per source page at the target size.
5. Embeds each source page’s CropBox and draws it with the computed placement and rotation.
6. Leaves blank source pages blank instead of failing on a missing content stream.
7. Copies the source Info metadata (title, author, subject, keywords, creator, producer, dates) onto the
   output.
8. Saves with object streams.

Unlike most tools, Page Size does **not** call `sealPdf()`, because replacing the author with “PDFNest”
would be wrong for a layout-only operation. The new file keeps the original document properties.

### Preview

`src/components/tools/PageSizeTool.tsx`

- The first page’s CropBox is read once when the file loads.
- The target size, content box, and placement are derived with the same functions the PDF writer uses.
- The preview draws a white sheet at the target aspect ratio, a dashed content box for the margins, and
  a mint rectangle for the scaled page.
- Percentages are computed relative to the content box, not the sheet, so the preview stays accurate at
  every margin setting.
- The footer shows the page count, target label, and first-page dimensions.

## Responsive behavior

The tool uses the existing breakpoints (`sm` = 640 px, `lg` = 1024 px).

| Screen | Form | Preview | Actions |
| --- | --- | --- | --- |
| Phone (< 640 px) | Single column; size and orientation stack; pills wrap | Centered 160 px sheet below the fields | Sticky run bar with safe-area padding |
| Tablet (640–1023 px) | Size and orientation pair into two columns | Same, below the form | Standard run bar |
| Desktop (≥ 1024 px) | Fields in the main column | 260 px sidebar on the right | Same, with more space |

- The preview uses `aspect-ratio` from the target dimensions, so it does not jump when presets change.
- All controls use the shared `Field`, `Select`, `SegmentedControl`, and `RadioPill` primitives.
- The output inspector is shared with every other tool, so the post-run experience is already mobile
  tested.

## Accessibility

- Size and margin selects have visible labels and matching `id`s.
- Orientation and scaling use native radio inputs inside labelled groups.
- The preview has `role="img"` and an `aria-label` describing the target and scaling mode.
- The scaling hint changes with the selected mode, so the trade-off is explained in text.
- Errors use the shared `Alert`; progress uses the run bar and result panel.
- The result inspector supplies dialog semantics, focus handling, and keyboard navigation.

## Tools and libraries used, and why

| Tool | Role | Why |
| --- | --- | --- |
| `pdf-lib` | Read pages, embed content, write the resized PDF | Already the app’s PDF engine. `embedPage` keeps vector text and images. |
| `PDFDocument.getCropBox()` | Use the visible page area | Avoids print marks and bleed. |
| `src/lib/pdf/placement.ts` | Shared fit/stretch/rotation math | One tested implementation for Page Size and N-up. |
| React 19 | Form state, first-page size load, preview | Existing stack. |
| Tailwind CSS | Responsive layout and preview | Existing tokens and breakpoints. |
| `lucide-react` | `Scaling` icon | Existing icon set. |

No new npm packages were added.

## Where the code lives

| File | Purpose |
| --- | --- |
| `src/lib/pdf/page-size.ts` | Target size resolution, content box, PDF rebuild |
| `src/lib/pdf/placement.ts` | Shared fit/stretch placement and rotation anchors |
| `src/lib/pdf/n-up.ts` | N-up tool; now delegates placement to the shared module |
| `src/lib/pdf/metadata.ts` | `copyPdfMetadata()` used to preserve source properties |
| `src/components/tools/PageSizeTool.tsx` | Form, preview, run flow |
| `src/lib/tools.ts` | Tool metadata, SEO copy, FAQs, related tools |
| `src/lib/tool-extras.ts` | Advanced guidance and alternatives |
| `src/components/ToolIcon.tsx` | `Scaling` icon mapping |
| `src/app/tools/[slug]/page.tsx` | Route component mapping and static params |
| `tests/placement.test.ts` | 6 tests for fit, stretch, padding, rotation, and normalization |
| `tests/page-size.test.ts` | 10 tests for sizes, margins, rebuilds, metadata, rotation, and blank pages |

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Manual checks:

1. Open `/tools/resize-pdf` and load a Letter PDF.
2. Choose A4 portrait, Fit, 12 pt margin. The preview shows the page centered with margins.
3. Save and inspect the result: every page is A4 and content is not distorted.
4. Switch to Stretch: the preview fills the content box; the output may distort.
5. Switch to landscape: the sheet and preview rotate.
6. Choose “Match first page”: the target returns to the first page’s dimensions.
7. Choose a 36 pt margin: the preview inset grows and the output gains whitespace.
8. Load a PDF with a rotated page: the page appears upright in the output.
9. Load a PDF with a blank page: the output keeps a blank page and does not fail.
10. Check the output properties: title, author, and other metadata are preserved.
11. On a phone-width viewport: fields stack, the preview stays visible, and the run bar is reachable.

## Limitations and trade-offs

- **All pages get the same target.** Mixed-size documents cannot keep per-page sizes in one run.
- **Stretch distorts.** It is offered because fixed-size forms sometimes need it, but Fit is the safe
  default.
- **No per-page rotation.** Use Rotate or Organize first if pages are sideways.
- **No content editing.** Resizing moves and scales the existing page; it does not reflow text.
- **CropBox, not bleed.** Print marks and bleed are excluded by design.
- **Metadata is preserved, not cleaned.** Use Clean PDF afterward if the source properties should be
  stripped.
- **Browser memory.** The 5,000-page limit and the browser’s memory bound very large documents. Splitting
  first is safer.
- **Not a print driver.** The output is a PDF; the final printer still applies its own paper and margin
  settings.
