# Document cards, inspector/editor, OCR, and the shared result view

Branch: `feature/ilovepdf-ui`

This release reshaped every tool workspace around reusable React components so a new tool only
needs to return a `ToolResult` to get the full card-based workflow.

## What changed

### Shared tool workspace

- `src/components/tools/ToolShell.tsx` now renders an iLovePDF-style workspace: a light canvas for
  files/options and a right panel with the tool name, guidance, related tools, and the primary run
  action. The same layout applies to all 29 tools and to future tools.
- `src/components/tools/RunBar.tsx` portals its main button into that side panel on desktop and
  keeps an inline sticky version on phones. Tools do not need to know about the layout.
- Merge cards support drag-and-drop ordering as well as the arrow buttons.

### Reusable file cards

- `src/components/tools/PdfFileCard.tsx` provides `FileCard` and `FileCardGrid`. PDFs get a real
  first-page thumbnail, a page badge, and an **Edit** action. Images use their preview. Cards work
  for tool inputs and tool outputs.
- `src/components/FileList.tsx` uses the same thumbnail and Edit affordance for compact single-file
  inputs. Edited copies are fed back into the tool with `onReplace`, so the next run uses the
  edited bytes.

### Inspect, text edit, and OCR

- `src/components/tools/PdfEditor.tsx` is the shared modal opened from any PDF card:
  - **Inspect** — page thumbnails, page geometry, document metadata, zip-free local rendering.
    The preview defaults to **Page** zoom, which fits the whole page in the viewport; **Width**,
    **1.5×**, and **2×** are available for closer reading.
  - **Edit text** — extracts selectable text lines with pdf.js, lets the user retype them, then
    covers changed lines and redraws them with pdf-lib. Double-click a line on the page (or
    double-tap on mobile) to open an inline input directly over that line with the caret in the
    text; Enter or blur commits the edit, Escape cancels.
  - **OCR** — runs tesseract.js entirely in the tab on a rendered page, then exposes the recognized
    lines for editing. Worker, LSTM core, and the English model are copied from `node_modules` into
    `public/tesseract/` at install/build time; there is no OCR CDN dependency.
- `src/lib/pdf/edit.ts` holds the extraction/sanitization/save engine and is covered by
  `tests/edit.test.ts`.
- Limitations are disclosed in the UI: in-place editing targets unrotated, Latin/WinAnsi text;
  changed lines are covered and retyped in Helvetica, so glyphs change and the old text may still be
  found by a raw text extractor.

### Converted result view

- `src/components/tools/ResultPanel.tsx` is now a full download-focused screen used by every tool:
  success heading, primary **Download** action, **View result**, ZIP/reset quick actions, file cards,
  "Continue to…" related tools derived from the current route, and a shared privacy note.
- `src/components/tools/ResultViewer.tsx` is a gallery/lightbox for produced files: images, text,
  and PDFs. It has next/previous controls, keyboard navigation, download, and an **Open editor**
  shortcut for PDFs.
- `src/components/ProcessingNote.tsx` carries the product message: faster processing, conversion,
  and export from the user's own storage; PDFNest only supplies the logic and libraries.

## Verification

- `npm run typecheck`, `npm test` (95 tests), `npm run build`.
- Playwright checks at 1440px and 390px covered:
  - merge card grid, drag reorder, and the desktop side-panel action button;
  - opening a card in Inspect, editing text, saving the edited PDF, and feeding it back into the run;
  - OCR on a sample PDF using the local worker/core/language assets;
  - image-result cards, `View result` gallery navigation, and per-file download;
  - mobile overflow and console-error checks.
- No file in any tool is uploaded. OCR assets are static files; document bytes stay in memory.
