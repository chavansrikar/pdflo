# SEO rebrand: sheaf - PDF Nest and keyword slugs

**Branch:** `feature/seo-rebrand`
**Status:** implemented
**Live:** <https://sheaf.aimldashers.design/>

## Why this release exists

The toolkit was already useful, but the storefront did not match how people search. “SheafPDF” was
memorable to its author and meaningless to a search engine. Tool URLs were short internal names
(`/tools/merge`, `/tools/compress`) instead of the phrases people type (`merge pdf`, `compress pdf`).

This release rebrands the display name to **sheaf - PDF Nest** and gives every tool a keyword-rich URL
with permanent redirects from the old ones. The product remains a free, browser-based PDF toolkit.

Internal identifiers are deliberately unchanged: the `iss: 'sheaf'` issuer, `sheaf.*` `localStorage`
keys, the repository name, and the Vercel project remain as they are so existing deployments keep
working.

## Brand

| Item | Before | After |
| --- | --- | --- |
| Display name | SheafPDF | **sheaf - PDF Nest** |
| Tagline | A sheaf of PDF tools… | **Free PDF tools that never upload your files.** |
| Homepage title | SheafPDF — tagline | Keyword-rich free PDF converter / compressor / editor title |
| Default description | Generic private-tools line | Free PDF, image, and Word tools with no uploads |
| PDF author metadata | SheafPDF | sheaf - PDF Nest |
| Open Graph letter | S | S |

The wordmark, logo aria-labels, legal pages, error logging, manifest, and documentation all use the new
name. The lower-case `sheaf` identifiers listed above are intentionally left alone.

## Domain audit

The canonical host is <https://sheaf.aimldashers.design>. Canonical URLs, sitemap, robots, and JSON-LD
all read from `site.url`, so changing `NEXT_PUBLIC_SITE_URL` is enough to move the site to a different
domain; no code change is needed. Wildcard subdomain redirects are documented in
[subdomain-redirects.md](subdomain-redirects.md).

## Keyword-rich URLs

| Old slug | New slug |
| --- | --- |
| `merge` | `merge-pdf` |
| `split` | `split-pdf` |
| `organize` | `organize-pdf` |
| `metadata` | `edit-pdf-metadata` |
| `page-numbers` | `add-page-numbers-to-pdf` |
| `watermark` | `watermark-pdf` |
| `images-to-pdf` | `jpg-to-pdf` |
| `pdf-to-images` | `pdf-to-jpg` |
| `compress` | `compress-pdf` |
| `rotate` | `rotate-pdf` |
| `extract-pages` | `extract-pdf-pages` |
| `delete-pages` | `delete-pdf-pages` |
| `crop` | `crop-pdf` |
| `header-footer` | `add-header-footer-to-pdf` |
| `sign` | `sign-pdf` |
| `n-up` | `n-up-pdf` |
| `page-size` | `resize-pdf` |
| `clean-pdf` | unchanged |
| `pdf-to-text` | unchanged |
| `pdf-to-word` | unchanged |

`next.config.mjs` adds two permanent redirects per renamed tool:

- `/tools/<old>` → `/tools/<new>`
- `/<old>` → `/tools/<new>`

Bare paths for every canonical slug also redirect to `/tools/<slug>`, so `/merge-pdf` and
`/tools/merge-pdf` both resolve to the same page. Related-tool links, advanced guidance, component
mapping keys, and docs were updated to the new slugs.

## On-page SEO

- Homepage: keyword-rich title and description, canonical `/`, Open Graph and Twitter cards, and a
  `WebApplication` + `FAQPage` JSON-LD graph.
- Tools directory: “All PDF Tools — Merge, Compress, Convert & Sign”, canonical `/tools`.
- Tool pages: keyword-first `metaTitle`, description, keywords, canonical URL, Open Graph, and Twitter
  cards. Each page emits `BreadcrumbList`, `SoftwareApplication`, `HowTo`, and `FAQPage` JSON-LD.
  HowTo steps link to real `#step-N` anchors in the guide.
- The always-free page: canonical `/pricing` and `FAQPage` JSON-LD describing the free model.
- Sitemap: automatically includes every canonical tool URL and the static pages.
- `metadataBase` and `absoluteUrl()` continue to derive from `NEXT_PUBLIC_SITE_URL` / Vercel.
- PDF metadata written by the tools now says sheaf - PDF Nest.

## Files changed

| Area | Files |
| --- | --- |
| Brand | `src/lib/site.ts`, `src/components/Logo.tsx`, `Header.tsx`, `Footer.tsx`, legal pages, `src/app/opengraph-image.tsx`, PDF metadata writers |
| Slugs | `src/lib/tools.ts`, `src/lib/tool-extras.ts`, `src/app/tools/[slug]/page.tsx`, `next.config.mjs`, hardcoded links |
| SEO | `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/tools/page.tsx`, `src/app/tools/[slug]/page.tsx`, `src/app/sitemap.ts` (slug-driven) |
| Docs | `docs/features/seo-rebrand.md`, `docs/README.md`, `README.md`, `LAUNCH.md`, `DEPLOY.md` |

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Manual checks:

1. `/` renders “sheaf - PDF Nest” and the free-tools tagline.
2. `/tools/merge-pdf` renders the merge tool; `/tools/merge` and `/merge` redirect with a 301.
3. `/tools/compress-pdf`, `/tools/jpg-to-pdf`, `/tools/pdf-to-jpg`, `/tools/pdf-to-word`, and
   `/tools/resize-pdf` all load.
4. `/sitemap.xml` contains the new tool slugs and no old ones.
5. View source on a tool page: exactly one canonical URL, one `SoftwareApplication`, one `HowTo`, and
   one `FAQPage` block.

## Limitations and next steps

- **No programmatic landing pages yet.** A future SEO step is a small set of high-intent guides (for
  example, “compress a PDF for email”) that link into the tools.
- **Word support is PDF → Word plus Word → PDF.** Both are available in the current toolkit.
