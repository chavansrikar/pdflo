# Sheaf

**PDF tools that never upload your files.**

**Live:** <https://sheaf-eight.vercel.app> · **Code:** <https://github.com/chavansrikar/sheaf>

Sheaf is a browser-based PDF toolkit. Every document is processed inside the tab with
[pdf-lib](https://pdf-lib.js.org/) and [pdf.js](https://mozilla.github.io/pdf.js/); there is no upload
endpoint, no document storage, and no account required. The only server-side work is verifying a Pro
license key with Gumroad.

- **Free plan:** 3 tasks per day, reset at local midnight.
- **Pro:** $8/month or $29 lifetime at the launch price (normally $59). One key covers the devices you
  personally use.
- **No file-upload infrastructure.** Hosting is a static-ish Next.js app on Vercel's free tier.

## Tools

Thirty-five tools, all running in the tab. Every output is a real file, and every limitation is stated in
the UI.

**Organize**

- **Merge PDF** — combine up to 30 PDFs, reorder first. Pages are copied, not re-rendered.
- **Split PDF** — every page, fixed chunks, or custom ranges. Results arrive as one ZIP.
- **Organize PDF** — reorder, rotate, restore, or delete pages, then save a new PDF.
- **Rotate PDF** — 90°, 180°, or 270° on every page or a selected range.
- **Crop PDF** — trim scanner borders and margins in millimetres.
- **Extract pages** — copy selected pages into a clean new PDF.
- **Delete pages** — remove unwanted pages and keep at least one.
- **Repair PDF** — tolerant re-save for broken cross-reference tables and minor damage.
- **Compare PDF** — pixel diff with a changed-page list and downloadable diff images.

**Edit**

- **Page numbers** — position, format, start number, size, margin, colour, skip first page.
- **Watermark** — diagonal or tiled text watermark with opacity and colour control.
- **Sign PDF** — draw or upload a signature and place it on any page.
- **Fill forms** — AcroForm text fields, checkboxes, radio groups, and dropdowns, with optional flattening.
- **Redact PDF** — draw boxes and rasterize the marked pages so the hidden content is gone.
- **Annotate PDF** — text notes, highlights, boxes, and freehand marks baked into the page.
- **Protect PDF** — AES-256 encryption and print/copy/edit permissions.
- **Unlock PDF** — remove a password you already know, locally.
- **OCR PDF** — Tesseract searchable text layer in ten languages, with honest script limits.

**Optimize**

- **Compress PDF** — rebuild pages as JPEGs at Light / Balanced / Strong levels.
- **Flatten PDF** — fix forms, annotations, and layers into one page image.
- **PDF to PDF/A** — 2B or 3B archival conversion with a validator caveat.

**Convert**

- **Images to PDF** — JPG, PNG, and WebP with page size, orientation, and margin options.
- **PDF to images** — PNG or JPG at 72–300 DPI, selected pages, ZIP download.
- **PDF to text** — selectable text with page breaks, saved as `.txt`.
- **PDF to Word** — editable `.docx` with inferred headings and page breaks.
- **PDF to Excel** — `.xlsx` workbook with one sheet per page or one combined sheet.
- **PDF to PowerPoint** — one 16:9 slide image per PDF page.
- **PDF to Markdown** — `.md` with inferred headings, lists, and paragraphs.
- **Word to PDF** — `.docx` to PDF through mammoth and the local layout engine.
- **Excel to PDF** — `.xlsx` tables with repeated headers and automatic orientation.
- **PowerPoint to PDF** — `.pptx` text boxes and images on slide-sized pages.
- **HTML to PDF** — paste markup or load an `.html` file; CSS is simplified.
- **Text to PDF** — plain text with wrapping, pagination, and Noto Sans.
- **Markdown to PDF** — GitHub-flavoured Markdown with headings, lists, tables, and code.
- **Scan to PDF** — camera or photos, crop, rotate, reorder, and enhance locally.

## Stack

- Next.js 16.4 (App Router, Turbopack), React 19.3, TypeScript 5.9
- Tailwind CSS 3.4, Fraunces + Inter via `next/font`
- pdf-lib 1.17 for PDF writing, pdfjs-dist 6.5 for rendering
- JSZip for multi-file downloads, lucide-react for icons
- Vitest 5.1 for unit and PDF integration tests
- Gumroad for checkout and license keys; no database

## Local development

Requirements: Node.js 20.9 or newer (Node 22 LTS recommended), npm, and a modern browser.

```powershell
npm install
npm run dev
```

Open <http://localhost:3000>. `npm install` and `npm run dev` copy the pdf.js worker from
`node_modules/pdfjs-dist/build/` to `public/pdf.worker.min.mjs`; that file is generated and git-ignored.

Before testing Pro locally, create `.env.local` (see `.env.example`). In development the key
`SHEAF-PRO-DEMO` unlocks Pro without Gumroad. It is rejected in production.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server with Turbopack. |
| `npm run build` | Production build. Also copies the PDF worker. |
| `npm start` | Serve the production build. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm test` | Run all Vitest tests once. |
| `npm run test:watch` | Watch mode. |
| `npm run check` | Typecheck, tests, and production build in one command. |

## Architecture

```text
Browser tab
  ├─ File input / drag-and-drop
  ├─ ArrayBuffer in memory ──► pdf-lib (write) / pdf.js (render)
  ├─ Blob + <a download> (single file or ZIP)
  └─ localStorage: daily usage count + optional license
Server (Vercel)
  ├─ Static pages, tool guides, legal pages, metadata
  ├─ POST /api/license → Gumroad license verification
  └─ GET /api/health
```

There is deliberately no route that accepts a document. Files never enter a `FormData`, a `fetch` body,
or storage. Closing the tab discards the in-memory copy; downloaded results remain on disk according to
the browser's download settings.

## Project structure

```text
src/
  app/                  Routes, metadata, API endpoints, sitemap, OG image
  components/           UI system, layout, license provider, tool components
  components/tools/     One component per tool plus shared run/result panels
  hooks/                useTaskRunner, useSinglePdf, useMultiPdf, useFileItem
  lib/pdf/              PDF operations, rendering, OCR, security, validation
  lib/convert/          PDF ↔ Office, HTML, Markdown, and text conversion
  lib/server/           Gumroad verification (server-only)
  lib/                  Site config, pricing, usage, licence client, formatting
public/fonts/           Noto Sans (OFL) for Unicode text in generated PDFs
public/templates/       16:9 PPTX skeleton used by PDF → PowerPoint
public/ocr/             Self-hosted Tesseract worker and core (generated)
tests/                  Vitest unit and integration tests
scripts/                pdf.js worker, OCR assets, QA fixture generator
docs/AGENT-ARCHITECTURE.md  Build ownership, module contracts, and QA gates
```

## Configuration

Copy `.env.example` to `.env.local` and fill in what you need. All values are optional for local
development; the app degrades honestly when a value is missing.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CONTACT_EMAIL` | public | Support address in footer, pricing fallback, activation, legal pages. |
| `NEXT_PUBLIC_SITE_URL` | public | Canonical URL for metadata, sitemap, and JSON-LD. Auto-detected on Vercel. |
| `NEXT_PUBLIC_CHECKOUT_MONTHLY_URL` | public | Gumroad checkout URL for the monthly plan. |
| `NEXT_PUBLIC_CHECKOUT_LIFETIME_URL` | public | Gumroad checkout URL for the lifetime plan. |
| `GUMROAD_PRODUCT_IDS` | server secret | Comma-separated Gumroad product IDs used for license verification. |
| `GUMROAD_PRODUCT_ID` | server secret | Single-product alias, kept for compatibility. |
| `DEMO_LICENSE_KEY` | server | Optional demo key. Accepted only when `NODE_ENV !== "production"`. |
| `NEXT_PUBLIC_UMAMI_SRC` | public | Optional Umami script URL. Empty means no analytics. |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | public | Optional Umami website ID. |

If checkout URLs are empty, pricing buttons open a pre-filled email instead of a dead link. If Gumroad
product IDs are empty, activation returns a clear "not open yet" message and the free plan keeps working.

## Limits and trade-offs

- Up to 200 MB per PDF, 30 files per merge, and 5,000 total pages. These are guardrails, not promises:
  very large documents are limited by device memory and browser tab stability.
- Password-protected PDFs are rejected with instructions; Sheaf does not guess passwords.
- Compression rasterizes pages. Text stops being selectable or searchable, and vector files often get
  **larger**. The result panel says so and recommends keeping the original when that happens.
- PDF to images is raster output by definition. 150 DPI is the default; 300 DPI is sharp but heavy.
- HEIC is rejected because browsers cannot decode it reliably; export from Photos as JPG first.
- OCR downloads a public language model on first use. Accuracy depends on scan quality; Arabic and Hindi
  are recognised as text, but the bundled Noto Sans font cannot provide a correct invisible text layer
  for those scripts.
- Form filling supports AcroForm, not XFA. Signing adds a visible signature image, not a certificate-based
  digital signature. Redaction rasterizes the marked pages permanently, so keep the original.
- Office conversions are best-effort. Complex CSS, charts, SmartArt, animations, exact theme fonts, and
  multi-column Word layouts are simplified. The result note says what was preserved.
- PDF/A conversion applies the profile and archival metadata but is not a certified validator. Check the
  result with your organisation's validator before it becomes the record copy.

## Tests

```powershell
npm test
npm run typecheck
npm run build
```

Vitest covers page-range parsing, split grouping, formatting, EXIF orientation parsing, and core PDF
operations (merge, split, organize, page numbers, watermark). Browser QA is still required before a
release: the PDF rendering, download, ZIP, and activation paths only exist in a real browser.

`scripts/make-fixtures.mjs` generates small PDFs for manual QA:

```powershell
node scripts/make-fixtures.mjs "$env:LOCALAPPDATA\Temp\opencode\sheaf-fixtures"
```

## Deployment and launch

- [DEPLOY.md](DEPLOY.md): GitHub, Vercel, Gumroad, environment variables, and the post-deploy checklist.
- [LAUNCH.md](LAUNCH.md): positioning, pricing, distribution playbook, launch copy, and honest
  revenue expectations.

Hosting the app is free on Vercel's Hobby tier. The only required paid dependency for revenue is
Gumroad's per-sale fee; there is no database, queue, or file storage to pay for.

## Legal

The privacy and terms pages describe the actual data flow (license key and email only; documents never
leave the device) and contain placeholders that need review by a qualified lawyer in your jurisdiction
before you take real payments. Sheaf is not certified HIPAA, GDPR, SOC 2, or "government-grade"; do not
claim that it is. Gumroad acts as the merchant of record for checkout; confirm tax and refund handling in
your own Gumroad account.

## License

MIT. The Sheaf name and visual identity are not included in the code license; choose your own branding
if you fork the project.
