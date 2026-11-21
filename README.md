# PDFNest

**Free PDF tools that never upload your files.**

**Live:** <https://sheaf-eight.vercel.app> · **Code:** <https://github.com/chavansrikar/sheaf>

PDFNest is a browser-based PDF, image, and Word toolkit. Every document is processed inside the tab with
[pdf-lib](https://pdf-lib.js.org/) and [pdf.js](https://mozilla.github.io/pdf.js/); there is no upload
endpoint, no document storage, and no account required. The only server-side work is verifying a license
key with Gumroad and issuing a signed activation token.

- **Free plan:** 10 tasks per day, reset at local midnight, small clearly marked ads on public pages.
- **Pro Monthly:** $6/month for unlimited tasks and no ads. Cancel anytime.
- **Pro Yearly:** $36/year (about $3/month) for unlimited tasks, no ads, and priority support.
- **Day Pass:** $2 for unlimited tasks for 24 hours.
- **Batch Pack:** $6 for 100 tasks that never expire.
- **Studio Pack:** $24 for 1,000 tasks that never expire.
- **Subscriptions are optional.** One-time passes stay available for people who prefer a single payment.
- **No file-upload infrastructure.** Hosting is a static-ish Next.js app on Vercel's free tier.

## Tools

| Tool | What it does |
| --- | --- |
| Merge PDF | Combine up to 30 PDFs, reorder before merging. Pages are copied, not re-rendered. |
| Split PDF | Every page, every N pages, or custom ranges. Individual files or one ZIP. |
| Organize PDF | Reorder, rotate, restore, or delete pages with real thumbnails. |
| Page numbers | Position, format, start number, size, margin, colour, skip first page. |
| Watermark | Diagonal or tiled text watermark with opacity and colour control. |
| JPG to PDF | JPG, PNG, and WebP, with page size, orientation, and margin options. |
| PDF to JPG | PNG or JPG at 72–300 DPI, selected pages, individual downloads or ZIP. |
| Compress PDF | Rebuilds pages as JPEGs at Light / Balanced / Strong levels. Rasterizing trade-off is disclosed in the UI. |
| Rotate PDF | Rotate all or selected pages by 90°, 180°, or 270°. |
| Extract pages | Pull selected pages into a new PDF. |
| Delete pages | Remove selected pages and save the rest. |
| Crop PDF | Trim page margins with a visual preview. |
| Sign PDF | Draw, type, or upload a signature and place it on a page. |
| Header & footer | Add running text to the top or bottom of every page. |
| Clean PDF | Strip metadata, annotations, JavaScript, and embedded files. |
| PDF to text | Extract selectable text locally, with page markers. |
| PDF to Word | Convert text-first PDFs to an editable `.docx`. |
| N-up PDF | Put 2, 4, 6, or 9 pages on one sheet for handouts and printing. |
| Edit metadata | Change the title, author, subject, keywords, creator, and dates. |
| Resize PDF | Give every page A4, Letter, Legal, A3, A5, or first-page dimensions. |

## Stack

- Next.js 16.4 (App Router, Turbopack), React 19.3, TypeScript 5.9
- Tailwind CSS 3.4, Fraunces + Inter via `next/font`
- pdf-lib 1.17 for PDF writing, pdfjs-dist 6.5 for rendering
- JSZip for multi-file downloads, lucide-react for icons
- Vitest 5.1 for unit and PDF integration tests
- Gumroad for checkout and license keys; no database

## Local development

Requirements: Node.js 20.9 or newer (Node 22 LTS recommended), npm, and a modern browser.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. `npm install` and `npm run dev` copy the pdf.js worker from
`node_modules/pdfjs-dist/build/` to `public/pdf.worker.min.mjs`; that file is generated and git-ignored.

Before testing passes locally, create `.env.local` (see `.env.example`). In development the key
`SHEAF-PRO-DEMO` unlocks a 1,000-task Studio Pack without Gumroad. It is rejected in production.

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
  ├─ Blob + <a download> (single file, individual files, or ZIP)
  └─ localStorage: daily usage count, license key, credits used, signed token
Server (Vercel)
  ├─ Static pages, tool guides, legal pages, metadata
  ├─ POST /api/license → Gumroad license verification → signed device-bound token
  └─ GET /api/health
```

There is deliberately no route that accepts a document. Files never enter a `FormData`, a `fetch` body,
or storage. Closing the tab discards the in-memory copy; downloaded results remain on disk according to
the browser's download settings.

Paid access is designed to work without a login:

1. The buyer gets a Gumroad key by email.
2. The browser sends the key plus a random local device ID to `/api/license`.
3. The server verifies the key with Gumroad and signs an ECDSA P-256 token bound to that device ID.
4. The browser verifies the signature locally and stores the token in `localStorage`.
5. Day Pass expiry is computed from Gumroad's sale timestamp + 24 hours. Batch/Studio credits are tracked
   locally and do not expire.

## Project structure

```text
src/
  app/                  Routes, metadata, API endpoints, sitemap, OG image
  components/           UI system, layout, license provider, ads, tool components
  components/tools/     One component per tool plus shared run/result panels
  hooks/                useTaskRunner, useSinglePdf, useMultiPdf
  lib/pdf/              PDF operations, rendering, image decoding, validation
  lib/server/           Gumroad verification and token signing (server-only)
  lib/                  Site config, pricing, usage, pass client, formatting
tests/                  Vitest unit and integration tests
scripts/                pdf.js worker copy, key generation, QA fixtures
```

## Configuration

Copy `.env.example` to `.env.local` and fill in what you need. All values are optional for local
development; the app degrades honestly when a value is missing.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CONTACT_EMAIL` | public | Support address in footer, pricing fallback, activation, legal pages. |
| `NEXT_PUBLIC_SITE_URL` | public | Canonical URL for metadata, sitemap, and JSON-LD. Auto-detected on Vercel. |
| `NEXT_PUBLIC_CHECKOUT_MONTHLY_URL` | public | Gumroad checkout URL for Pro Monthly ($6/month). |
| `NEXT_PUBLIC_CHECKOUT_ANNUAL_URL` | public | Gumroad checkout URL for Pro Yearly ($36/year). |
| `NEXT_PUBLIC_CHECKOUT_DAY_URL` | public | Gumroad checkout URL for the $2 Day Pass. |
| `NEXT_PUBLIC_CHECKOUT_BATCH_URL` | public | Gumroad checkout URL for the $6 Batch Pack. |
| `NEXT_PUBLIC_CHECKOUT_STUDIO_URL` | public | Gumroad checkout URL for the $24 Studio Pack. |
| `GUMROAD_MONTHLY_PRODUCT_IDS` | server secret | Comma-separated product IDs for Pro Monthly. |
| `GUMROAD_ANNUAL_PRODUCT_IDS` | server secret | Comma-separated product IDs for Pro Yearly. |
| `GUMROAD_DAY_PRODUCT_IDS` | server secret | Comma-separated product IDs for Day Pass products. |
| `GUMROAD_BATCH_PRODUCT_IDS` | server secret | Comma-separated product IDs for Batch Pack products. |
| `GUMROAD_STUDIO_PRODUCT_IDS` | server secret | Comma-separated product IDs for Studio Pack products. |
| `LICENSE_SIGNING_PRIVATE_KEY` | server secret | Base64 PKCS#8 ECDSA P-256 private key. |
| `NEXT_PUBLIC_LICENSE_PUBLIC_KEY` | public | Matching SPKI public key for local token verification. |
| `LICENSE_TOKEN_DAYS` | server | Token lifetime in days (default 45). |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | public | AdSense client ID. Empty loads no ad script. |
| `NEXT_PUBLIC_ADSENSE_SLOT` | public | Default AdSense ad-unit slot ID. |
| `DEMO_LICENSE_KEY` | server | Optional demo key. Accepted only when `NODE_ENV !== "production"`. |
| `NEXT_PUBLIC_UMAMI_SRC` | public | Optional Umami script URL. Empty means no analytics. |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | public | Optional Umami website ID. |

Legacy `NEXT_PUBLIC_CHECKOUT_LIFETIME_URL`, `GUMROAD_LIFETIME_PRODUCT_IDS`, `GUMROAD_PRODUCT_IDS`, and
`GUMROAD_PRODUCT_ID` remain supported for customers who bought before the Pro/pass model.

### Custom domain

Production uses `https://sheaf.aimldashers.design` as the canonical host. Every other subdomain under
`aimldashers.design` redirects there with a 301, except `docnudge.aimldashers.design`, which belongs to a
separate project. The wildcard setup is documented in
[`docs/features/subdomain-redirects.md`](docs/features/subdomain-redirects.md).

Set `NEXT_PUBLIC_SITE_URL=https://sheaf.aimldashers.design` in Vercel and redeploy so canonical tags,
the sitemap, robots, JSON-LD, and Open Graph URLs use the custom host. DNS needs CNAME records at the
registrar: `sheaf` and `*` point at `4bce1f4ffe6cbddb.vercel-dns-017.com`; `docnudge` points at its own
project target so the wildcard does not shadow it.

If checkout URLs are empty, pricing buttons open a pre-filled email instead of a dead link. If Gumroad
product IDs are empty, activation returns a clear "not open yet" message and the free plan keeps working.

Generate signing keys with:

```bash
node scripts/generate-license-keys.mjs
```

## Limits and trade-offs

- Up to 200 MB per PDF, 30 files per merge, and 5,000 total pages. These are guardrails, not promises:
  very large documents are limited by device memory and browser tab stability.
- Password-protected PDFs are rejected with instructions; PDFNest does not guess passwords.
- Compression rasterizes pages. Text stops being selectable or searchable, and vector files often get
  **larger**. The result panel says so and recommends keeping the original when that happens.
- PDF to images is raster output by definition. 150 DPI is the default; 300 DPI is sharp but heavy.
- HEIC is rejected because browsers cannot decode it reliably; export from Photos as JPG first.
- PDF to Word is text-first. Complex layout, tables, and scanned pages will not convert faithfully.
- No OCR, form filling, digital signatures, or redaction yet. Those are separate products, not checkbox
  features.
- Free usage and pack credits are stored in `localStorage`. Clearing site data resets them. The signed
  token protects plan/unlimited access, not local counters.
- Pro subscriptions are billed and renewed by Gumroad. Cancelling keeps access until the paid period
  ends; the browser re-checks the key when it is online.

## Tests

```bash
npm test
npm run typecheck
npm run build
```

Vitest covers page-range parsing, split grouping, formatting, EXIF orientation parsing, and core PDF
operations (merge, split, organize, page numbers, watermark). Browser QA is still required before a
release: the PDF rendering, download, ZIP, and activation paths only exist in a real browser.

`scripts/make-fixtures.mjs` generates small PDFs for manual QA:

```bash
node scripts/make-fixtures.mjs /tmp/opencode/sheaf-fixtures
```

## Deployment and launch

- [DEPLOY.md](DEPLOY.md): GitHub, Vercel, Gumroad passes, signing keys, AdSense, and the post-deploy
  checklist.
- [LAUNCH.md](LAUNCH.md): positioning, pricing, distribution playbook, launch copy, and honest revenue
  expectations.

Hosting the app is free on Vercel's Hobby tier. The only required paid dependency for revenue is
Gumroad's per-sale fee; there is no database, queue, or file storage to pay for.

## Legal

The privacy and terms pages describe the actual data flow (license key, random device ID, and optional ad
cookies; documents never leave the device) and contain placeholders that need review by a qualified
lawyer in your jurisdiction before you take real payments. PDFNest is not certified HIPAA, GDPR, SOC 2,
or "government-grade"; do not claim that it is. Gumroad acts as the merchant of record for checkout;
confirm tax and refund handling in your own Gumroad account.

## License

MIT. The PDFNest name and visual identity are not included in the code license; choose your own branding
if you fork the project.
