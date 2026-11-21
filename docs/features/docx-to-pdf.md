# Word .docx to PDF converter

**Branch:** `feature/docx-to-pdf`

## What changed

PDFNest can now convert a modern Word `.docx` file into a PDF entirely in the browser.

- `src/lib/pdf/docx.ts` unzips the `.docx` with JSZip, reads `word/document.xml`, and converts WordprocessingML into text-first PDF blocks (title, headings, paragraphs, lists, simple tables, explicit page breaks).
- `src/components/tools/DocxToPdfTool.tsx` adds the tool UI: one-file dropzone, A4/Letter, body text size, margin, and a result panel.
- `src/lib/tools.ts`, `src/components/ToolIcon.tsx`, `src/lib/tool-extras.ts`, and the tool route map register the new `docx-to-pdf` tool with honest SEO copy and guidance.
- `tests/docx.test.ts` covers punctuation sanitizing and text wrapping.

## Honest scope

This is a text-first converter. It keeps headings, paragraphs, bullet/numbered text, simple tables, and page breaks. It does **not** reproduce images, columns, exact fonts, page art, or complex Word layouts. Legacy `.doc` files are not supported; save them as `.docx` first. The UI and docs say this clearly.

## Privacy and revenue

- No upload endpoint. The file is read in the tab and rebuilt with pdf-lib, so the local-only promise holds.
- The tool participates in the existing task meter: free users get the daily free tier, and Pro/passes remove limits and ads. A `Pro`-aware limit is enforced by the shared `useTaskRunner`.

## Verification

```bash
npm test
npm run typecheck
npm run build
```

Manual:

- `/tools/docx-to-pdf` loads and shows the dropzone.
- A simple `.docx` with headings and a table converts to a readable PDF.
- A `.doc` or renamed file is rejected with a clear message.
- Page size, margin, and text size change the output.
- The result downloads with the original base name plus `.pdf`.
- No network request contains document bytes.
