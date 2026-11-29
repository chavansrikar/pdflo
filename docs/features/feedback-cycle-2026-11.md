# Subagent feedback cycle — 29 November 2026

Three role-based subagents actually used the live site: a QA engineer (functional testing and proof
verification), a UX evaluator (comparison with iLovePDF/Smallpdf), and a technical SEO/content
auditor. Their findings were applied in this pass.

## Verified good

- All 29 tool routes returned 200 at desktop and mobile with no console errors or overflow.
- Merge produced a downloadable PDF plus `local-proof.json`; the SHA-256 in the proof matched
  `sha256sum` of the downloaded file exactly, and no `/api/` request was made.
- The inline editor (Inspect / Edit text / OCR) worked on both viewports.

## Fixes applied

| Area | Change |
| --- | --- |
| Brand | One product name: **PDFNest** everywhere in copy, metadata, logo, and proof. `sheaf - PDF Nest` is kept only as the legal name in the footer and in the domain/repo. |
| Honest copy | Replaced "from your own storage" with "in your browser"; trust stats now say "No uploads" and "Page-by-page"; result proof line no longer mentions DevTools. |
| Compress result | If the rebuilt PDF is not smaller, the success headline becomes "No size gain — keep your original" and the button says "Download anyway". |
| Tool guidance | The rasterisation warning now appears on the empty state before a file is chosen. Sidebar guidance is accurate for both single and multi-file tools. |
| SEO | Added `/guides` to the sitemap with a stable `lastmod`, `ItemList` schema on `/tools`, `HowTo` schema plus a visible all-tool link list on `/guides`, and `public/llms.txt`. |

## Deferred

- Sticky RunBar overlay on short mobile screens — needs a per-tool prop to show only with a loaded
  file; low severity because the bar already sits at the bottom of the viewport.
- Offline-after-first-load badge — only after a service worker is actually implemented.
