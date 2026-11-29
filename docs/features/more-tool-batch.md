# More tool batch: grayscale and page labels

Branch: `feature/more-tool-batch`

Two more free, local tools were added from the research backlog.

## Grayscale PDF

`src/components/tools/GrayscaleTool.tsx` + `grayscalePdf` in `src/lib/pdf/render.ts`

- Renders each page locally at a bounded 150 DPI, applies a luma transform to the image data, and
  rebuilds the PDF as grayscale JPEGs.
- Page-by-page with `yieldToBrowser()` so large documents keep the progress bar responsive.
- Discloses the trade-off: text becomes pixels and is no longer selectable.

## Add page labels

`src/components/tools/PageLabelsTool.tsx` + `src/lib/pdf/labels.ts`

- Writes a `/PageLabels` number tree into the catalog: roman numerals for front matter, then decimal
  numbering starting at any page, with an optional prefix.
- Changes only what PDF viewers show in the page navigator — page content is untouched.
- `addPageLabels` is unit-tested by checking the catalog entry in the saved PDF.

## Discoverability

Tool cards gained two more aliases: “Black and white PDF” and “Roman numeral pages”.

## Verification

- `npm run check`: typecheck, 108 tests, build with 28 tool routes.
- Browser tests ran both tools on a three-page PDF and downloaded the outputs without console errors.
