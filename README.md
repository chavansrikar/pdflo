# PDFNest

**Free PDF tools that never upload your files.**

**Live:** <https://sheaf.aimldashers.design/> · **Code:** <https://github.com/chavansrikar/sheaf>

[![CI](https://img.shields.io/github/actions/workflow/status/chavansrikar/sheaf/ci.yml?branch=main&label=CI)](https://github.com/chavansrikar/sheaf/actions/workflows/ci.yml)
[![Nightly](https://img.shields.io/github/actions/workflow/status/chavansrikar/sheaf/nightly.yml?label=Nightly)](https://github.com/chavansrikar/sheaf/actions/workflows/nightly.yml)
[![License: MIT](https://img.shields.io/github/license/chavansrikar/sheaf)](LICENSE)

PDFNest is a browser-based PDF, image, Office, and text toolkit with **62 tools**. Every document is
processed inside the tab with [pdf-lib](https://pdf-lib.js.org/) and [pdf.js](https://mozilla.github.io/pdf.js/).
There is no upload endpoint, no document storage, and no account.

**Every tool is 100% free forever** — unlimited, ad-free, and without watermarks. There are no paid
tiers, subscriptions, passes, checkout pages, license keys, activation, task limits, or upgrade prompts.
The only server-side work is serving static pages and metadata; your browser does the PDF work.

## Tools

### Organize

| Tool | What it does |
| --- | --- |
| Merge PDF | Combine up to 30 PDFs, reorder before merging. Pages are copied, not re-rendered. |
| Split PDF | Every page, every N pages, or custom ranges. Individual files or one ZIP. |
| Organize PDF | Reorder, rotate, restore, or delete pages with real thumbnails. |
| Rotate PDF | Rotate all or selected pages by 90°, 180°, or 270°. |
| Extract pages | Pull selected pages into a new PDF. |
| Delete pages | Remove selected pages and save the rest. |
| N-up PDF | Put 2, 4, 6, or 9 pages on one sheet for handouts and printing. |
| Resize PDF | Give every page A4, Letter, Legal, A3, A5, or first-page dimensions. |
| Reverse PDF pages | Flip the page order without re-rendering. |
| Remove blank pages | Detect near-white pages locally and remove the ones you choose. |
| Interleave PDF pages | Alternate pages from two PDFs, A1 B1 A2 B2. |

### Edit

| Tool | What it does |
| --- | --- |
| Edit metadata | Change the title, author, subject, keywords, creator, and dates. |
| Add page numbers | Position, format, start number, size, margin, colour, skip first page. |
| Watermark | Diagonal or tiled text watermark with opacity and colour control. |
| Crop PDF | Trim page margins with a visual preview. |
| Header & footer | Add running text to the top or bottom of every page. |
| Sign PDF | Draw, type, or upload a signature and place it on a page. |
| Fill PDF forms | Fill AcroForm fields locally and optionally flatten the answers. |
| Add page labels | Show roman numerals for front matter, then any starting number. |
| Compare PDFs | Line-by-line text diff between two PDFs, downloaded as `comparison.txt`. |
| Add image to PDF | Place a logo, photo, or stamp on a page. |
| Annotate PDF | Add notes, highlights, rectangles, and freehand marks on a canvas. |

### Convert

| Tool | What it does |
| --- | --- |
| JPG to PDF | JPG, PNG, and WebP, with page size, orientation, and margin options. |
| PDF to JPG | PNG or JPG at 72–300 DPI, selected pages, individual downloads or ZIP. |
| PDF to text | Extract selectable text locally, with page markers. |
| PDF to Word | Convert text-first PDFs to an editable `.docx`. |
| Word to PDF | Convert a `.docx` file to PDF locally, with page size, font size, and margin options. |
| Make PDF searchable | Add an invisible OCR text layer over a scan. |
| Extract images | Pull embedded images out of a PDF as image files. |
| PDF to CSV | Detect tabular rows and export them as CSV. |
| CSV to PDF | Render a CSV as a paginated table. |
| PDF to Excel | Rebuild detected tables as an `.xlsx` workbook. |
| PDF to PowerPoint | Place each PDF page on a 16:9 slide and export `.pptx`. |
| Excel to PDF | Convert `.xlsx` sheets to paginated, print-friendly PDFs. |
| PowerPoint to PDF | Convert `.pptx` slides to PDF pages. |
| HTML to PDF | Render pasted HTML with headings, lists, tables, and basic styles. |
| Text to PDF | Turn plain text into a wrapped, paginated PDF. |
| Markdown to PDF | Render Markdown with headings, tables, lists, and emphasis. |
| Scan to PDF | Build a clean scan from photos with optional greyscale cleanup. |

### Optimize

| Tool | What it does |
| --- | --- |
| Compress PDF | Rebuilds pages as JPEGs at Light / Balanced / Strong levels. Rasterizing trade-off is disclosed in the UI. |
| Grayscale PDF | Rebuild pages as grayscale JPEGs for print and archives. |
| Repair PDF | Rebuild a PDF with a broken index or minor structural damage. |
| Flatten PDF | Merge annotations and form fields into the page content. |
| PDF to PDF/A | Produce an archival PDF/A-style copy with a clean structure. |

### Secure

| Tool | What it does |
| --- | --- |
| Clean PDF | Strip metadata, annotations, JavaScript, and embedded files. |
| Redact PDF | Permanently remove covered content; marked pages are flattened. |
| Protect PDF | Add an open password and optional permission restrictions. |
| Unlock PDF | Remove password protection when you know the password. |

## Stack

- Next.js 16.4 (App Router, Turbopack), React 19.3, TypeScript 5.9
- Tailwind CSS 3.4, Fraunces + Inter via `next/font`
- pdf-lib 1.17 for PDF writing, plus @cantoo/pdf-lib 2.11 for encryption and PDF/A
- pdfjs-dist 6.5 for rendering, fontkit for embedded text, JSZip for archives
- fast-xml-parser for `.xlsx`/`.pptx` round trips, marked for Markdown, tesseract.js for OCR
- lucide-react for icons, Vitest 5.1 for unit and PDF integration tests
- No database, no upload storage, and no payment or advertising services

## Local development

Requirements: Node.js 20.9 or newer (Node 22 LTS recommended), npm, and a modern browser.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. `npm install` and `npm run dev` copy the pdf.js worker from
`node_modules/pdfjs-dist/build/` to `public/pdf.worker.min.mjs`; that file is generated and git-ignored.
`.env.example` lists the few optional settings; all of them can be left empty for local development.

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
| `node scripts/check-budgets.mjs` | Per-route initial-JS gzip budgets and fontkit-leak check. Run after a build. |

## Architecture

```text
Browser tab
  ├─ File input / drag-and-drop
  ├─ ArrayBuffer in memory ──► pdf-lib (write) / pdf.js (render)
  └─ Blob + <a download> (single file, individual files, or ZIP)
Server (Vercel)
  ├─ Static pages, tool guides, legal pages, metadata
  └─ GET /api/health
```

There is deliberately no route that accepts a document. Files never enter a `FormData`, a `fetch` body,
or storage. Closing the tab discards the in-memory copy; downloaded results remain on disk according to
the browser's download settings. No task counter or entitlement state is kept anywhere.

For the one-page layer diagram, folder map, and debugging guide, see
[`docs/architecture/BLUEPRINT.md`](docs/architecture/BLUEPRINT.md); setup and the
contribution checklist are in [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Project structure

```text
src/
  app/                  Routes, metadata, sitemap, OG image
  components/           UI system, layout, shared tool components
  components/tools/     One component per tool plus shared run/result panels
  hooks/                useTaskRunner, useSinglePdf, useMultiPdf
  lib/pdf/              PDF operations, rendering, image decoding, validation
  lib/                  Site config, tool catalogue, formatting
tests/                  Vitest unit and integration tests
scripts/                pdf.js worker copy and QA fixtures
docs/                   Features, research, and deployment documentation
```

## Configuration

Copy `.env.example` to `.env.local` and fill in what you need. All values are optional.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CONTACT_EMAIL` | public | Support address in the footer and legal pages. |
| `NEXT_PUBLIC_SITE_URL` | public | Canonical URL for metadata, sitemap, and JSON-LD. Auto-detected on Vercel. |
| `NEXT_PUBLIC_COMMUNITY_URL` | public | Optional WhatsApp community invite link. |
| `NEXT_PUBLIC_UMAMI_SRC` | public | Optional Umami script URL. Empty means no analytics. |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | public | Optional Umami website ID. |

### Custom domain

Production uses `https://sheaf.aimldashers.design` as the canonical host. Every other subdomain under
`aimldashers.design` redirects there with a 301, except `docnudge.aimldashers.design`, which belongs to a
separate project. The wildcard setup is documented in
[`docs/features/subdomain-redirects.md`](docs/features/subdomain-redirects.md).

Set `NEXT_PUBLIC_SITE_URL=https://sheaf.aimldashers.design` in Vercel and redeploy so canonical tags,
the sitemap, robots, JSON-LD, and Open Graph URLs use the custom host. DNS needs CNAME records at the
registrar: `sheaf` and `*` point at `4bce1f4ffe6cbddb.vercel-dns-017.com`; `docnudge` points at its own
project target so the wildcard does not shadow it.

## Limits and trade-offs

- Up to 200 MB per PDF, 30 files per merge, and 5,000 total pages. These are guardrails, not promises:
  very large documents are limited by device memory and browser tab stability.
- Password-protected PDFs: use **Unlock PDF** when you know the password. Tools that only need page
  counts can often read an encrypted file, but content operations require a decrypted copy.
- Compression rasterizes pages. Text stops being selectable or searchable, and vector files often get
  **larger**. The result panel says so and recommends keeping the original when that happens.
- PDF to images is raster output by definition. 150 DPI is the default; 300 DPI is sharp but heavy.
- HEIC is rejected because browsers cannot decode it reliably; export from Photos as JPG first.
- PDF to Word is text-first. Complex layout, tables, and scanned pages will not convert faithfully.
- Office, HTML, and Markdown conversions are layout approximations, not Microsoft Office renderers.
  Complex charts, macros, and embedded objects may be omitted; text and simple tables are preserved.
- Redaction is permanent. Pages with marks are flattened to an image, so text under a box cannot be
  recovered. Certified e-signatures (PAdES) and encryption recovery without the password are not offered.

## Tests

```bash
npm test
npm run typecheck
npm run build
```

Vitest covers page-range parsing, split grouping, formatting, EXIF orientation parsing, and core PDF
operations (merge, split, organize, page numbers, watermark). Browser QA is still required before a
release: the PDF rendering, download, and ZIP paths only exist in a real browser.

`scripts/make-fixtures.mjs` generates small PDFs for manual QA:

```bash
node scripts/make-fixtures.mjs /tmp/opencode/sheaf-fixtures
```

## Documentation and deployment

- [CONTRIBUTING.md](CONTRIBUTING.md): setup, commands, and the pull-request checklist.
- [CHANGELOG.md](CHANGELOG.md): notable changes by version.
- [DEPLOY.md](DEPLOY.md): GitHub, Vercel, environment variables, and the post-deploy checklist.
- [LAUNCH.md](LAUNCH.md): positioning, launch copy, and distribution notes.
- [docs/architecture/BLUEPRINT.md](docs/architecture/BLUEPRINT.md): one-page architecture blueprint.
- [docs/README.md](docs/README.md): features, research (competitor audit), and deployment notes.

Hosting the app is free on Vercel's Hobby tier. There is no database, queue, file storage, or paid
third-party dependency.

## Legal

The privacy and terms pages describe the actual data flow: documents never leave the device, and no
account or personal profile is created. They contain placeholders that should be reviewed by a qualified
lawyer in your jurisdiction. sheaf - PDF Nest is not certified HIPAA, GDPR, SOC 2, or
"government-grade"; do not claim that it is.

## License

MIT. The sheaf - PDF Nest name and visual identity are not included in the code license; choose your own
branding if you fork the project.
