# sheaf - PDF Nest documentation

Documentation for the product, organized into three sections: **Features** (what ships and why),
**Research** (market and positioning work), and **Deployment** (how it is shipped and verified).

## Features

| Feature | Branch | Doc |
| --- | --- | --- |
| 100% free forever (no payments, ads, accounts, or limits) | `feature/free-forever` | [free-forever.md](features/free-forever.md) |
| Openable Organize page cards | `feature/organize-page-preview` | [organize-page-preview.md](features/organize-page-preview.md) |
| Visual page picker (Extract, Delete, Rotate) | `feature/visual-page-picker` | [visual-page-picker.md](features/visual-page-picker.md) |
| PDF output previews | `feature/pdf-output-previews` | [pdf-output-previews.md](features/pdf-output-previews.md) |
| Duplicate pages and undo/redo in Organize | `feature/organize-undo-duplicate` | [organize-undo-duplicate.md](features/organize-undo-duplicate.md) |
| Full PDF output inspector | `feature/output-inspector` | [output-inspector.md](features/output-inspector.md) |
| N-up PDF (multiple pages per sheet) | `feature/n-up-pdf` | [n-up-pdf.md](features/n-up-pdf.md) |
| PDF metadata editor | `feature/metadata-editor` | [metadata-editor.md](features/metadata-editor.md) |
| Page size / resize PDF | `feature/page-size` | [page-size.md](features/page-size.md) |
| SEO rebrand and keyword-rich tool URLs | `feature/seo-rebrand` | [seo-rebrand.md](features/seo-rebrand.md) |
| Canonical subdomain and wildcard redirects | `feature/subdomain-redirects` | [subdomain-redirects.md](features/subdomain-redirects.md) |
| WhatsApp community link on the homepage and footer | `feature/community-link` | [community.md](features/community.md) |
| Word .docx to PDF converter | `feature/docx-to-pdf` | [docx-to-pdf.md](features/docx-to-pdf.md) |
| Visible native radio controls in tool options | `feature/visible-radios` | [visible-radios.md](features/visible-radios.md) |
| Tool-first homepage, directory, and per-tool related tools | `feature/ilovepdf-ui` | [tool-first-ui.md](features/tool-first-ui.md) |
| Document cards, editor/OCR, and shared download view | `feature/ilovepdf-ui` | [document-cards-editor.md](features/document-cards-editor.md) |
| More tools, advanced logic, and Guides section | `feature/more-tools-guides` | [more-tools-and-guides.md](features/more-tools-and-guides.md) |
| Professional UX pass and large-file pacing | `feature/professional-ux-scale` | [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) |
| Form filling and searchable scans | `feature/advanced-tools` | [advanced-fill-and-ocr.md](features/advanced-fill-and-ocr.md) |
| Grayscale and page labels | `feature/more-tool-batch` | [more-tool-batch.md](features/more-tool-batch.md) |
| Subagent feedback cycle and brand/SEO fixes | `feature/feedback-cycle` | [feedback-cycle-2026-11.md](features/feedback-cycle-2026-11.md) |
| Production-grade a11y, performance and registry cycle | `feature/production-grade` | [production-grade-cycle.md](features/production-grade-cycle.md) |
| Compare PDFs (local text diff) | `feature/compare-pdf` | [compare-pdf.md](features/compare-pdf.md) |
| Downloadable local-processing proof with SHA-256 file hashes | `feature/local-proof` | [local-proof.md](features/local-proof.md) |
| Extract images from a PDF into a ZIP | `feature/round-trip-file-tools` | [round-trip-file-tools.md](features/round-trip-file-tools.md#extract-images-from-pdf) |
| Text-first PDF to CSV converter | `feature/round-trip-file-tools` | [round-trip-file-tools.md](features/round-trip-file-tools.md#pdf-to-csv) |
| Add an image stamp to a PDF | `feature/round-trip-file-tools` | [round-trip-file-tools.md](features/round-trip-file-tools.md#add-image-to-pdf) |
| Text-first CSV to PDF converter | `feature/round-trip-file-tools` | [round-trip-file-tools.md](features/round-trip-file-tools.md#csv-to-pdf) |
| Seven browser-only image conversion tools | `feature/image-conversion-tools` | [image-conversion-tools.md](features/image-conversion-tools.md) |

## Maintenance

- [Architecture and conventions](ARCHITECTURE.md) — layer boundaries, the tool catalogue, debugging, and how to add a tool.
- **Tool copy:** `src/lib/tools/entries/<category>.ts`; **workspace map:** `src/components/tools/registry.tsx`; **PDF logic:** `src/lib/pdf/` and `src/lib/convert/`.

## Research

| Topic | Doc |
| --- | --- |
| IT companies and PDF products doing similar document work, what they charge, and how PDFNest differs | [competitors.md](research/competitors.md) |

## Deployment

- **Live site:** <https://sheaf.aimldashers.design/>
- **Repository:** connected to Vercel; every push to `main` triggers a production deployment.
- **Setup and environment:** see [DEPLOY.md](../DEPLOY.md) and [.env.example](../.env.example).
- **Release process:** one branch per feature, checks must pass, merge to `main` with `--no-ff`, then
  verify the live site.

### Verification commands

```bash
npm run check          # typecheck + unit tests + production build
npm run test:e2e       # 62-tool Playwright matrix, desktop + 390px, self-hosted build
npm run lighthouse     # a11y / best-practices / SEO / performance budgets
npm run smoke          # post-deploy sitemap, routes, health, canonical, redirects
```

CI runs the check job, then the Playwright matrix (Chromium, desktop + 390px) and
Lighthouse budgets. Playwright traces and screenshots are uploaded on failure.
A successful Vercel Production deployment also triggers the post-deploy smoke
check. See [e2e-verification.md](features/e2e-verification.md).

### Design rules

- **Local first:** document bytes never enter a `fetch` body, `FormData`, or server storage.
- **Free first:** no paywalls, ads, accounts, task limits, or upgrade prompts anywhere in the product.
- **Mobile first:** every interactive control must be usable with a thumb; hover-only affordances are
  decoration, never the only way to do something.
- **Honest states:** loading, empty, removed, and error states are visible and explain what happened.
- **No dead ends:** if a feature cannot run, the UI says why and offers the next step.
- **Consistent surfaces:** use `Card`, `Button`, `IconButton`, `Alert`, and the existing color tokens.
- **Accessible by default:** real buttons, labels, focus rings, keyboard paths, and `aria-live` status
  text.
