# Form filling and searchable scans

Branch: `feature/advanced-tools`

Two high-demand features that competitors usually gate behind payment are now free and local.

## Fill PDF forms

`src/components/tools/FillFormsTool.tsx` + `src/lib/pdf/forms.ts`

- Reads standard AcroForm fields with `PDFDocument.getForm()`.
- Supports text fields, checkboxes, dropdowns, and radio groups.
- Writes values with pdf-lib, updates appearances with Helvetica, and optionally flattens the answers
  so they become part of the page content.
- Never modifies the original file. Flattened copies cannot be edited again; that choice is
  explicit in the UI.
- Scanned forms and XFA forms are reported honestly — the Edit action on the file card is suggested
  instead.

## Make a PDF searchable

`src/components/tools/SearchablePdfTool.tsx` + `src/lib/pdf/searchable.ts`

- Renders each page locally, runs the bundled tesseract.js OCR model, and collects recognised lines.
- Adds the recognised words with `page.drawText(..., { opacity: 0 })`, which keeps the text operators
  (and therefore search/copy) but leaves the page image visually untouched.
- Uses `yieldToBrowser()` between pages so the progress bar and controls stay responsive.
- WinAnsi text only; complex scripts are replaced with readable placeholders by
  `sanitizeEditableText`. Scans are never rasterised again or re-encoded.

## Discoverability improvements

- Tool cards now show the words people search for under the tool name — “Combine PDF files”,
  “Make a PDF smaller”, “OCR a scan”, “Complete a form”.
- The converted-file viewer has a **Copy text** button for text outputs.

## Verification

- `npm run check`: typecheck, 107 tests, production build with 26 tool routes.
- Browser tests created a two-field AcroForm PDF and an image-only scan, ran both tools, downloaded
  the outputs, and confirmed OCR text is extractable from the searchable PDF.
