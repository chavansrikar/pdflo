# More tools, advanced logic, and the Guides section

Branch: `feature/more-tools-guides`

## New tools

| Tool | Slug | What it does |
| --- | --- | --- |
| Reverse PDF pages | `reverse-pdf-pages` | Copies pages last-to-first without re-rendering |
| Remove blank pages | `remove-blank-pages` | Rasterises each page at low resolution, finds near-white pages, and lets the owner choose which to delete |
| Interleave PDF pages | `interleave-pdf-pages` | Alternates pages from two PDFs — A1, B1, A2, B2 — and appends the remainder of the longer file |

All three appear in the tools directory with **New!** badges and in the category lists. The
most-used list (`POPULAR_SLUGS`) is unchanged: merge, compress, split, PDF to Word, PDF to text,
JPG to PDF, PDF to JPG, and organize stay in the popular section.

## Advanced logic

`src/lib/pdf/advanced.ts` holds the pure page-level algorithms:

- `reversePdfPages` — ordered `copyPages` with pdf-lib.
- `interleavePdfs` — alternating `copyPages` from two documents with a page-count guard.
- `findBlankPages` — off-screen canvas rendering plus a non-white pixel scan; catches blank scans
  with no text layer.
- `removeBlankPages` — rebuilds the PDF with the remaining pages.

Unit tests live in `tests/advanced.test.ts`.

## Guides section

`/guides` is a shared, tabbed guide for every tool and the logic behind it:

- **How to use** — category pills plus an accordion for each tool, built from the same `steps` and
  `faqs` metadata used on tool pages.
- **Advanced methods** — explains page-copy merging, blank detection, in-place text edits, local
  OCR, and the compression trade-off.
- **Privacy model** — the no-upload architecture in plain language.

`Guides` is linked from the header and footer. New tools automatically get a guide entry because the
browser reads the tool registry.

## Verification

- `npm run check` — typecheck, 98 tests, production build (37 routes).
- Playwright at 375px and desktop covered:
  - guides tabs, category filters, and accordions;
  - reverse and interleave runs with downloads;
  - blank-page detection on a two-page PDF with one blank page, removal, and page-count check;
  - no console errors.
