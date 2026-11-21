# SEO rebrand: PDFNest, keyword slugs, and the Pro/pass revenue mix

**Branch:** `feature/seo-rebrand`
**Status:** implemented
**Live:** <https://sheaf-eight.vercel.app>

## Why this release exists

The toolkit was already useful, but the storefront did not match how people search. “SheafPDF” is
memorable to its author and meaningless to a search engine. The old tool URLs were short internal names
(`/tools/merge`, `/tools/compress`) instead of the phrases people type (`merge pdf`, `compress pdf`). The
free tier was three tasks a day, which is enough to try a tool but not enough to earn a bookmark. And the
pricing page actively rejected subscriptions, which left the product with only one-time revenue.

This release fixes all four:

1. Rebrand the display name to **PDFNest**.
2. Give every tool a keyword-rich URL and permanent redirects from the old ones.
3. Raise the free tier to **10 tasks a day**.
4. Add **Pro Monthly ($6)** and **Pro Yearly ($36, about $3/month)** alongside the Day, Batch, and Studio
   passes, following the iLovePDF/Pi7 mix of ads + subscription + one-time options.

Internal identifiers are deliberately unchanged: the `iss: 'sheaf'` token issuer, `sheaf.*`
`localStorage` keys, the repository name, and the Vercel project remain as they are so existing
activations and deployments keep working.

## Brand

| Item | Before | After |
| --- | --- | --- |
| Display name | SheafPDF | **PDFNest** |
| Tagline | A sheaf of PDF tools… | **Free PDF tools that never upload your files.** |
| Homepage title | PDFNest — tagline | **PDFNest — Free PDF Converter, Compressor & Editor** |
| Default description | Generic private-tools line | Free PDF, image, and Word tools with no uploads |
| PDF author metadata | SheafPDF | PDFNest |
| Open Graph letter | S | P |

The wordmark, logo aria-labels, legal pages, emails, checkout fallbacks, error logging, manifest, and
documentation all use PDFNest. The lower-case `sheaf` identifiers listed above are intentionally left
alone.

## Domain audit

The domain is the one part of this release that cannot be finished without a purchase. RDAP checks on
2026-11-21 found:

| Domain | Status |
| --- | --- |
| `pdfnest.com` | registered |
| `pdfnest.app` | registered |
| `pdfnest.io` | appears available |
| `pdfnest.site` | registered |
| `pdfnest.online` | registered |
| `getpdfnest.com` | registered |
| `pdfnest.co` | appears available |
| `pdfnest.tools` | appears available |
| `pdfnesthq.com` | appears available |

Recommendation: buy **`pdfnest.tools`** as the primary brand domain, with `pdfnest.co` as the shorter
alternative. After purchase, set `NEXT_PUBLIC_SITE_URL=https://pdfnest.tools` in Vercel and redeploy. The
canonical URLs, sitemap, robots file, and JSON-LD all read from `site.url`, so no code change is needed.
Until then, the Vercel project URL remains the canonical host.

## Free tier

`src/lib/pricing.ts` now exports `FREE_DAILY_TASKS = 10`. Every hardcoded “3 tasks” reference was replaced
with either the constant or “10 tasks” in static docs. The counter still lives in `localStorage` and
resets at local midnight; clearing site data resets it.

## Pricing model

| Plan | Price | Access | Billing |
| --- | --- | --- | --- |
| Free | $0 | 10 tasks/day, all tools, small ads | None |
| Pro Monthly | $6/month | Unlimited tasks, no ads | Recurring via Gumroad |
| Pro Yearly | $36/year ($3/month) | Unlimited tasks, no ads, priority support | Recurring via Gumroad |
| Day Pass | $2 | Unlimited for 24 hours | One-time |
| Batch Pack | $6 | 100 tasks, no expiry | One-time |
| Studio Pack | $24 | 1,000 tasks, no expiry | One-time |

The subscription and pass paths share the same signed-token activation flow:

1. Gumroad checkout → key by email.
2. `/api/license` verifies the key against the product ID group.
3. The server signs an ECDSA P-256 token bound to the browser’s device ID.
4. The browser verifies the token locally and stores it in `localStorage`.
5. Pro keys are re-checked when the browser is online; cancelled subscriptions stop renewing access.

`GUMROAD_MONTHLY_PRODUCT_IDS` and `GUMROAD_ANNUAL_PRODUCT_IDS` already existed for legacy buyers, so no
new server verification code was required. The checkout links keep their existing env names
(`NEXT_PUBLIC_CHECKOUT_MONTHLY_URL`, `NEXT_PUBLIC_CHECKOUT_ANNUAL_URL`) for deployment compatibility.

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
`/tools/merge-pdf` both resolve to the same page. Search engines consolidate the old URLs through the
301s; no old link returns a 404.

Related-tool links, advanced guidance, component mapping keys, and docs were updated to the new slugs.

## On-page SEO

- Homepage: keyword-rich title and description, canonical `/`, Open Graph and Twitter cards, and a
  `WebApplication` + `FAQPage` JSON-LD graph.
- Tools directory: “All PDF Tools — Merge, Compress, Convert & Sign”, canonical `/tools`.
- Tool pages: keyword-first `metaTitle`, description, keywords, canonical URL, Open Graph, and Twitter
  cards. Each page now emits `BreadcrumbList`, `SoftwareApplication`, `HowTo`, and `FAQPage` JSON-LD.
  HowTo steps link to real `#step-N` anchors in the guide.
- Pricing: canonical `/pricing`, a `Product` graph with all five paid offers, and FAQ JSON-LD.
- Sitemap: automatically includes every canonical tool URL and the static pages.
- `metadataBase` and `absoluteUrl()` continue to derive from `NEXT_PUBLIC_SITE_URL` / Vercel.
- PDF metadata written by the tools now says PDFNest.

The old meta titles (“Merge PDF files without uploading them”) were replaced with search-shaped titles
(“Merge PDF Files Online — Free & Private”, “Compress PDF Online — Reduce PDF File Size Free”, “JPG to
PDF Converter — Free Online, No Upload”, and so on).

## Files changed

| Area | Files |
| --- | --- |
| Brand | `src/lib/site.ts`, `src/components/Logo.tsx`, `Header.tsx`, `Footer.tsx`, legal pages, `src/app/opengraph-image.tsx`, PDF metadata writers |
| Free tier | `src/lib/pricing.ts`, home, tools, pricing, guide, OG image, README/LAUNCH/DEPLOY |
| Pricing | `src/lib/pricing.ts`, `src/components/PricingPlans.tsx`, `src/app/pricing/page.tsx`, `UpgradeDialog.tsx`, `PlanCard.tsx`, `RunBar.tsx`, `AdSlot.tsx`, `ActivateForm.tsx`, `.env.example` |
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

1. `/` renders “PDFNest” and “Free PDF tools that never see your files.”
2. `/tools/merge-pdf` renders the merge tool; `/tools/merge` and `/merge` redirect with a 301.
3. `/tools/compress-pdf`, `/tools/jpg-to-pdf`, `/tools/pdf-to-jpg`, `/tools/pdf-to-word`, and
   `/tools/resize-pdf` all load.
4. The tools directory says “10 free tasks a day”.
5. The pricing page shows Free, Pro Monthly, Pro Yearly, Day Pass, Batch Pack, and Studio Pack.
6. With no checkout envs, every paid button opens a pre-filled email instead of a dead link.
7. With a demo key (`SHEAF-PRO-DEMO`) in development, activation still works and the header shows
   “Active”.
8. `/sitemap.xml` contains the new tool slugs and no old ones.
9. View source on a tool page: exactly one canonical URL, one `SoftwareApplication`, one `HowTo`, and
   one `FAQPage` block.

## Limitations and next steps

- **Custom domain pending.** The canonical host is still the Vercel URL. Buy `pdfnest.tools` (or
  `pdfnest.co`) and set `NEXT_PUBLIC_SITE_URL`.
- **Gumroad products must be created.** The UI is ready, but checkout buttons fall back to email until
  the five checkout URLs and product ID groups are configured.
- **Old links are redirected, not preserved as duplicate content.** That is intentional.
- **No programmatic landing pages yet.** The next SEO step is a small set of high-intent guides (for
  example, “compress a PDF for email” and “merge PDFs for a visa application”) that link into the tools.
- **Word support is still PDF → Word.** A Word → PDF converter is the next product feature branch.
