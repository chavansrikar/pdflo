# Automated 57-tool verification (Phase A)

This pass adds a safety net around the live 57-tool product. It does not change
tool behaviour; it makes a silent tool regression fail before deployment.

## What is covered

- `tests/e2e/tool-matrix.spec.ts` has one row per catalogue slug. A test asserts
  the catalogue and the matrix match exactly, so a new tool cannot be added
  without a verification row.
- Each row runs on **desktop (1280x900)** and **390px mobile**: open the route,
  wait for hydration, upload a committed fixture, apply the minimal options,
  click Run, open the result panel, download, and assert a non-empty file with
  the expected extension.
- Every case also asserts zero browser console errors and a local-only network
  trace: same-origin GETs only, no request body with document bytes.
- `tests/e2e/errors.spec.ts` covers damaged, empty, encrypted and no-text-layer
  PDFs, a wrong unlock password, mismatched protect confirmation, and a merge
  attempt with too few files.
- `tests/e2e/smoke.spec.ts` checks health, sitemap (62 URLs / 57 tools), all 57
  route status codes, the canonical tool redirect, and canonical/OG metadata.
- `tests/e2e/budget.spec.ts` caps JavaScript loaded per tool route at 750 KB.

## Fixtures

`tests/e2e/fixtures/generate.mjs` generates the small committed fixtures:

- `sample.pdf`: 3 pages, real text layer, one intentionally blank page.
- `sample-b.pdf`: 2 revised pages for merge, interleave, and compare.
- `form.pdf`: two AcroForm fields; `protected.pdf`: AES-256, password `e2epass`.
- `blank.pdf`, `invalid.pdf`, `empty.pdf`: negative cases.
- `sample.png`, `sample.docx`, `sample.csv`, `sample.xlsx`, `sample.pptx`,
  `sample.html`, `sample.txt`, `sample.md`: converter inputs.

`tests/fixtures.test.ts` validates that the binary fixtures still parse with
the app's own readers, so an E2E failure is about the product, not the fixture.

Regenerate with `npm run fixtures:generate`.

## Running

```bash
npm run test:e2e                       # builds, starts the server, runs both viewports
E2E_USE_DEV=1 npm run test:e2e         # faster local loop using next dev
E2E_BASE_URL=https://... npm run test:e2e  # run against an existing deployment
npx playwright show-report             # last HTML report
```

## CI and deployment gates

- `.github/workflows/ci.yml`: typecheck, tests, build, then Playwright with
  Chromium. Traces and screenshots are uploaded on failure. CI must be green.
- `.github/workflows/lighthouse.yml`: enforces 100 for accessibility, best
  practices and SEO, plus a 0.85 performance floor, on `/`, `/tools`, and
  `/tools/repair-pdf`.
- `.github/workflows/post-deploy-smoke.yml`: runs on successful Vercel
  Production deployments (and on demand) using `npm run smoke`.

## Privacy

Analytics receives only `run_start`, `run_success`, and `run_error` events with
a tool slug, a source action name, and (for errors) a bounded category code
from `errorCode()`. No filename, document text, page content, or raw error
message is ever sent. The network guard in the E2E matrix enforces this for
every tool.
