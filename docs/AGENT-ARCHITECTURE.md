# Sheaf agent architecture

Sheaf is built by a small set of specialised agents working against one shared contract. The goal is
simple: add tools quickly **without** turning the product into a pile of half-working demos. Every tool
must process real files, disclose its limits, and work on a phone as well as a desktop.

This document is the source of truth for how work is split, what each agent owns, and what "done" means.

---

## 1. Product invariants (non-negotiable)

1. **Documents never leave the device.** No upload route, no `FormData` containing a document, no
   server-side conversion. A tool that needs a network request (for example OCR language data) must say
   so in the UI and must never send document bytes.
2. **A tool either works or says it does not.** No fake progress, no placeholder output, no "coming
   soon" button that looks enabled. Best-effort converters must state what they preserve and what they
   simplify.
3. **Every output is a real file.** PDFs open in a standard reader; ZIPs contain the promised files;
   DOCX/XLSX/PPTX files open in their native applications.
4. **The free limit is respected.** Every run goes through `useTaskRunner`, which consumes one task,
   refunds it on failure, and opens the upgrade dialog at zero.
5. **Responsive first.** 320 px phones, 768 px tablets, 1024 px laptops, and wide desktops are all
   first-class. No horizontal scrolling, no clipped controls, no hover-only actions.
6. **No new production vulnerabilities.** `npm audit --omit=dev` stays at zero. Heavy libraries are
   dynamically imported so they do not bloat unrelated pages.
7. **The privacy copy stays true.** If an implementation changes the data flow, the copy, privacy page,
   and this document change in the same commit.

---

## 2. Agent roles

| Agent | Owns | Does not touch |
| --- | --- | --- |
| **Orchestrator** | Shared contracts, registry, integration, typecheck, release | Individual tool internals unless fixing an integration bug |
| **PDF Core** | `src/lib/pdf/{rotate,crop,pages,repair,flatten}.ts` + tests | Converters, UI |
| **PDF Security & Edit** | `src/lib/pdf/{protect,unlock,sign,forms,redact,compare,pdfa}.ts` + tests | Converters, UI |
| **PDF Text & Export** | `src/lib/convert/{text-extract,pdf-to-text,pdf-to-markdown,pdf-to-docx,pdf-to-xlsx,pdf-to-pptx,xlsx-writer,pptx-writer}.ts` + tests | Office→PDF, UI |
| **Office & Web Import** | `src/lib/convert/{html-layout,word-to-pdf,excel-to-pdf,pptx-to-pdf,text-to-pdf,markdown-to-pdf,xlsx-reader,pptx-reader}.ts` + tests | PDF→Office, UI |
| **OCR** | `src/lib/pdf/ocr.ts`, OCR asset script, tests | UI |
| **Tool UI** | One component per tool under `src/components/tools/` | Registry, lib modules |
| **QA** | Browser QA scripts/notes, responsive checks, output validation | Source changes unless asked |
| **Release** | `npm run check`, audit, Vercel deploy, live smoke test | Feature work |

### Work boundaries

- Agents create **new files** in their own namespace. They do not edit shared files (`src/lib/tools.ts`,
  `src/app/tools/[slug]/page.tsx`, `src/components/ToolIcon.tsx`, `next.config.mjs`, `package.json`)
  unless the orchestrator assigns that file explicitly.
- A module agent may add tests named `tests/<area>-<topic>.test.ts`. No two agents share a test file.
- UI agents may add components and may import shared primitives, but must not edit an existing tool
  component without being asked.
- The orchestrator integrates modules into the registry, runs the full check, fixes cross-cutting
  issues, and deploys.

---

## 3. Shared module contracts

All modules are pure async functions. They take bytes or text and return bytes or structured data.
They do not read `localStorage`, call analytics, show toasts, or download files. The UI owns all of that.

Common types live in `src/types/pdf.ts`:

```ts
export type PdfInput = { name: string; data: Uint8Array };
export type NamedBytes = { name: string; data: Uint8Array };
export type ToolResult = { name: string; blob: Blob; meta?: string; note?: string };
```

### 3.1 PDF core

```ts
// src/lib/pdf/rotate.ts
export type RotateOptions = { angle: 90 | 180 | 270; pages?: number[] }; // 1-based; omit = all
export function rotatePdf(input: PdfInput, options: RotateOptions): Promise<Uint8Array>;

// src/lib/pdf/crop.ts
export type CropMargins = { top: number; right: number; bottom: number; left: number }; // points
export type CropOptions = { margins: CropMargins; pages?: number[] };
export function cropPdf(input: PdfInput, options: CropOptions): Promise<Uint8Array>;

// src/lib/pdf/pages.ts
export function extractPages(input: PdfInput, pages: number[]): Promise<Uint8Array>;
export function deletePages(input: PdfInput, pages: number[]): Promise<Uint8Array>;

// src/lib/pdf/repair.ts
export type RepairReport = { bytes: Uint8Array; pages: number; note: string };
export function repairPdf(input: PdfInput): Promise<RepairReport>;

// src/lib/pdf/flatten.ts
export type FlattenOptions = { dpi?: number; quality?: number };
export function flattenPdf(input: PdfInput, options?: FlattenOptions): Promise<Uint8Array>;
```

### 3.2 PDF security and editing

```ts
// src/lib/pdf/protect.ts
export type ProtectOptions = {
  userPassword: string;
  ownerPassword?: string;
  allowPrinting?: boolean;
  allowCopying?: boolean;
  allowModifying?: boolean;
  allowAnnotating?: boolean;
};
export function protectPdf(input: PdfInput, options: ProtectOptions): Promise<Uint8Array>;

// src/lib/pdf/unlock.ts
export function unlockPdf(input: PdfInput, password: string): Promise<Uint8Array>;

// src/lib/pdf/sign.ts
export type SignaturePlacement = {
  page: number;      // 1-based
  xPct: number;      // 0–1 from left
  yPct: number;      // 0–1 from top
  widthPct: number;  // 0–1 of page width
};
export type SignOptions = { signaturePng: Uint8Array; placements: SignaturePlacement[] };
export function signPdf(input: PdfInput, options: SignOptions): Promise<Uint8Array>;

// src/lib/pdf/forms.ts
export type FormFieldType = 'text' | 'checkbox' | 'radio' | 'dropdown' | 'optionlist' | 'unknown';
export type FormField = {
  name: string;
  type: FormFieldType;
  value?: string | boolean;
  options?: string[];
  required?: boolean;
};
export function listFormFields(input: PdfInput): Promise<FormField[]>;
export function fillFormFields(
  input: PdfInput,
  values: Record<string, string | boolean>,
  options?: { flatten?: boolean },
): Promise<Uint8Array>;

// src/lib/pdf/redact.ts
export type RedactionBox = {
  page: number;     // 1-based
  xPct: number;     // 0–1 from left
  yPct: number;     // 0–1 from top
  widthPct: number;
  heightPct: number;
};
export function redactPdf(input: PdfInput, boxes: RedactionBox[], options?: { dpi?: number }): Promise<Uint8Array>;

// src/lib/pdf/compare.ts
export type CompareOptions = { dpi?: number; threshold?: number };
export type ComparePage = { page: number; changed: boolean; difference: number; diffPng?: Uint8Array };
export type CompareResult = {
  pagesA: number;
  pagesB: number;
  changedPages: number[];
  diffs: ComparePage[];
  summary: string;
};
export function comparePdfs(a: PdfInput, b: PdfInput, options?: CompareOptions): Promise<CompareResult>;

// src/lib/pdf/pdfa.ts
export type PdfAResult = { bytes: Uint8Array; note: string };
export function pdfToPdfA(input: PdfInput, conformance?: '2B' | '3B'): Promise<PdfAResult>;
```

### 3.3 Text extraction and PDF → Office

```ts
// src/lib/convert/text-extract.ts
export type TextLine = { text: string; x: number; y: number; width: number; height: number; fontSize: number };
export type ExtractedPage = { pageNumber: number; width: number; height: number; lines: TextLine[]; text: string };
export type ExtractedDocument = { pages: ExtractedPage[]; pageCount: number; text: string };
export function extractText(input: PdfInput, options?: { pages?: number[] }): Promise<ExtractedDocument>;

// src/lib/convert/pdf-to-text.ts
export function pdfToText(input: PdfInput): Promise<string>;

// src/lib/convert/pdf-to-markdown.ts
export function pdfToMarkdown(input: PdfInput): Promise<string>;

// src/lib/convert/pdf-to-docx.ts
export function pdfToDocx(input: PdfInput): Promise<Uint8Array>;

// src/lib/convert/pdf-to-xlsx.ts
export function pdfToXlsx(input: PdfInput): Promise<Uint8Array>;

// src/lib/convert/pdf-to-pptx.ts
export type PdfToPptxOptions = { dpi?: number };
export function pdfToPptx(input: PdfInput, options?: PdfToPptxOptions): Promise<Uint8Array>;
```

### 3.4 Office and web → PDF

```ts
// src/lib/convert/html-layout.ts
export type HtmlPdfOptions = {
  pageSize?: 'a4' | 'letter';
  margin?: number;          // points
  title?: string;
  baseUrl?: string;
  fontBytes?: { regular: Uint8Array; bold: Uint8Array }; // tests can inject
};
export function htmlToPdf(html: string, options?: HtmlPdfOptions): Promise<Uint8Array>;

// src/lib/convert/word-to-pdf.ts
export function wordToPdf(file: File): Promise<Uint8Array>;

// src/lib/convert/excel-to-pdf.ts
export function excelToPdf(file: File): Promise<Uint8Array>;

// src/lib/convert/pptx-to-pdf.ts
export type PptxToPdfResult = { bytes: Uint8Array; note: string };
export function pptxToPdf(file: File): Promise<PptxToPdfResult>;

// src/lib/convert/text-to-pdf.ts
export type TextPdfOptions = { pageSize?: 'a4' | 'letter'; fontSize?: number; margin?: number };
export function textToPdf(text: string, options?: TextPdfOptions): Promise<Uint8Array>;

// src/lib/convert/markdown-to-pdf.ts
export function markdownToPdf(markdown: string): Promise<Uint8Array>;
```

### 3.5 OCR

```ts
// src/lib/pdf/ocr.ts
export type OcrLanguage = 'eng' | 'spa' | 'fra' | 'deu' | 'por' | 'ita' | 'nld' | 'rus' | 'ara' | 'hin';
export type OcrOptions = {
  language?: OcrLanguage;
  onProgress?: (fraction: number, label?: string) => void;
};
export type OcrResult = { bytes: Uint8Array; text: string; pages: number; note: string };
export function ocrPdf(input: PdfInput, options?: OcrOptions): Promise<OcrResult>;
```

### 3.6 Shared helpers the agents may use

- `src/lib/pdf/io.ts`: `readPdfFile`, `loadPdf`, `sealPdf`, `getPageCount`, `assertPdfBytes`.
- `src/lib/pdf/errors.ts`: `PdfError`, `friendlyError`, `MAX_PDF_BYTES`, `MAX_FILES`, `MAX_TOTAL_PAGES`.
- `src/lib/pdf/ranges.ts`: `parsePageRanges`, `rangesToPageIndices`, `buildSplitGroups`.
- `src/lib/pdf/render.ts`: `renderPdfToImages`, `compressPdf` (pdf.js worker already configured).
- `src/lib/format.ts`: `safeBaseName`, `padNumber`, `datedName`, `formatBytes`, `uid`.
- `src/lib/pdf/download.ts`: `bytesToBlob`, `downloadBlob`, `zipNamedBytes`.

Do not duplicate the pdf.js worker setup. Import `renderPdfToImages` or add a small exported helper in
`render.ts` only if the orchestrator approves it.

---

## 4. UI contracts

### 4.1 Shared primitives

- `Dropzone` — file picker + drag/drop. Accepts `accept`, `multiple`, `title`, `hint`, `compact`.
- `Card`, `Alert`, `Badge`, `Button`, `Field`, `Input`, `Select`, `Checkbox`, `SegmentedControl`,
  `RadioPill`, `Progress` — from `@/components/ui`.
- `RunBar` — the run button, free-task copy, and upgrade gate.
- `ResultPanel` — success state + download + start over.
- `ToolShell` / `ToolGuide` — page chrome, related tools, steps, FAQs. The registry supplies the copy.

### 4.2 New shared primitives (orchestrator-owned)

- `FileSummary` — file name, size, page count, remove/replace action.
- `PageRangeField` — "All pages / First page / Last page / Custom" with validation.
- `SimplePdfTool` — single-PDF dropzone + options slot + run + result, for tools with no page preview.
- `SimpleFileTool` — single non-PDF file dropzone + options slot + run + result.
- `TwoPdfTool` — two-PDF picker for Compare.
- `useFileItem` — reads a non-PDF file into memory with size validation.

UI agents must use these primitives where they fit. A bespoke tool (Crop, Sign, Redact, Compare, OCR,
Scan, Fill forms) can use `Card` + `Dropzone` directly but must match the spacing and responsive rules.

### 4.3 Responsive rules

- Every grid starts at one column and adds columns at `sm`/`lg`; never assume a pointer.
- Buttons that sit beside content become full-width on small screens.
- Page previews use `max-h-[70vh]` with `overflow-auto`, not fixed heights.
- Toolbars wrap; icon buttons have `aria-label` and at least a 36 px hit area.
- Long file names use `break-all` or `truncate` with a title attribute.
- Test at 320, 390, 768, 1024, and 1440 px. No horizontal scroll at 320 px.
- All interactive controls are reachable by keyboard and have visible focus rings (the design system
  already provides them).

### 4.4 Tool component shape

```tsx
'use client';
export function ExampleTool() {
  const pdf = useSinglePdf();
  const runner = useTaskRunner('example');
  // ...
  return (
    <Card className="p-4 sm:p-6">
      <Dropzone ... />
      <FileSummary ... />
      <Field ...>...</Field>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {result ? <ResultPanel result={result} onReset={reset} tool="example" /> : null}
      <RunBar label="Do the thing" onRun={run} disabled={!pdf.file} busy={runner.busy} />
    </Card>
  );
}
```

All user-facing strings are sentence case, plain English, and honest about trade-offs. No exclamation
marks, no "magic", no "AI-powered" unless it is literally OCR.

---

## 5. Tool inventory and ownership

| # | Slug | Name | Category | Approach | Owner |
| --- | --- | --- | --- | --- | --- |
| 1 | `merge` | Merge PDF | organize | pdf-lib copy | existing |
| 2 | `split` | Split PDF | organize | pdf-lib + ZIP | existing |
| 3 | `organize` | Organize PDF | organize | pdf-lib copy | existing |
| 4 | `rotate` | Rotate PDF | organize | pdf-lib rotation | PDF Core |
| 5 | `crop` | Crop PDF | organize | pdf-lib boxes | PDF Core |
| 6 | `extract-pages` | Extract pages | organize | pdf-lib copy | PDF Core |
| 7 | `delete-pages` | Delete pages | organize | pdf-lib copy | PDF Core |
| 8 | `repair` | Repair PDF | organize | tolerant re-save | PDF Core |
| 9 | `compare` | Compare PDF | organize | pdf.js pixel diff | Security & Edit |
| 10 | `compress` | Compress PDF | optimize | pdf.js raster | existing |
| 11 | `flatten` | Flatten PDF | optimize | pdf.js raster | PDF Core |
| 12 | `pdf-to-pdfa` | PDF to PDF/A | optimize | @cantoo conversion + note | Security & Edit |
| 13 | `page-numbers` | Page numbers | edit | pdf-lib text | existing |
| 14 | `watermark` | Watermark | edit | pdf-lib text | existing |
| 15 | `sign` | Sign PDF | edit | canvas + pdf-lib image | Security & Edit |
| 16 | `fill-forms` | Fill forms | edit | pdf-lib AcroForm | Security & Edit |
| 17 | `redact` | Redact PDF | edit | boxes + raster flatten | Security & Edit |
| 18 | `protect` | Protect PDF | edit | @cantoo AES-256 | Security & Edit |
| 19 | `unlock` | Unlock PDF | edit | @cantoo decrypt | Security & Edit |
| 20 | `images-to-pdf` | JPG to PDF | convert | pdf-lib images | existing |
| 21 | `pdf-to-images` | PDF to JPG | convert | pdf.js render | existing |
| 22 | `pdf-to-text` | PDF to text | convert | pdf.js text | Text & Export |
| 23 | `pdf-to-word` | PDF to Word | convert | pdf.js text + docx | Text & Export |
| 24 | `pdf-to-excel` | PDF to Excel | convert | pdf.js text + XLSX writer | Text & Export |
| 25 | `pdf-to-powerpoint` | PDF to PowerPoint | convert | pdf.js render + PPTX writer | Text & Export |
| 26 | `pdf-to-markdown` | PDF to Markdown | convert | pdf.js text | Text & Export |
| 27 | `word-to-pdf` | Word to PDF | convert | mammoth + HTML layout | Office & Web |
| 28 | `excel-to-pdf` | Excel to PDF | convert | XLSX reader + PDF table | Office & Web |
| 29 | `powerpoint-to-pdf` | PowerPoint to PDF | convert | PPTX reader + PDF layout | Office & Web |
| 30 | `html-to-pdf` | HTML to PDF | convert | HTML layout engine | Office & Web |
| 31 | `text-to-pdf` | Text to PDF | convert | pdf-lib text | Office & Web |
| 32 | `markdown-to-pdf` | Markdown to PDF | convert | marked + HTML layout | Office & Web |
| 33 | `scan-to-pdf` | Scan to PDF | convert | camera + images pipeline | Tool UI |
| 34 | `ocr-pdf` | OCR PDF | edit | tesseract.js | OCR |
| 35 | `annotate` | Annotate PDF | edit | pdf-lib overlays | Tool UI |

---

## 6. QA gates

A tool is not done until all of these pass:

1. **Unit/integration test** for the module using generated fixtures (pdf-lib or hand-built XLSX/PPTX).
2. **Typecheck** (`npm run typecheck`).
3. **Production build** (`npm run build`).
4. **Browser run** with a real file: download the output, open/parse it, confirm the promised result.
5. **Failure path**: wrong file type, empty file, encrypted PDF, or invalid range shows a readable
   message and refunds the task.
6. **Responsive**: 320 px, 768 px, 1440 px screenshots; no overflow, no clipped controls.
7. **Free limit**: at zero tasks the upgrade dialog opens instead of processing.
8. **No console errors** during the run.
9. **Copy audit**: the tool description, steps, FAQs, and result note match what the code actually does.

---

## 7. Release flow

1. Orchestrator merges all agent output.
2. `npm run check` (typecheck + tests + build).
3. `npm audit --omit=dev`.
4. Browser QA on a production build (`next start`) for every new tool.
5. Lighthouse on home, tools, and one representative new tool (accessibility ≥ 95).
6. Commit with a clear message; push to `main`.
7. Vercel auto-deploys; verify the live URL, `/api/health`, and one real tool run.
8. Update `README.md`, `DEPLOY.md`, and `LAUNCH.md` with the new tool count and any new limits.

---

## 8. Definition of done

- The tool appears in `/tools`, the homepage grid, the sitemap, and related-tool links.
- The tool has its own SEO title, description, steps, FAQs, and honest limits.
- The module has tests and the full suite passes.
- The UI works at 320 px and on a keyboard.
- The output is a real file that opens correctly.
- The free limit and Pro path are respected.
- No document bytes leave the browser.
