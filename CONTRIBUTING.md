# Contributing to PDFNest

Thanks for helping out. PDFNest is a browser-only PDF toolkit: documents are
processed in the tab, never uploaded. That one rule shapes everything below —
please keep it intact in any change you propose.

## Requirements

- Node.js **22.13 or newer** (see `.nvmrc` and the `engines` field in `package.json`)
- npm
- A modern browser for manual checks

## Setup

```bash
npm install   # also copies the pdf.js worker into public/
npm run dev   # http://localhost:3000
```

`.env.example` lists the optional settings; all can be left empty locally.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server (Turbopack). |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm test` | Vitest unit/integration tests, once. |
| `npm run build` | Production build (also copies the pdf.js worker). |
| `node scripts/check-budgets.mjs` | Per-route initial-JS gzip budgets + fontkit-leak check. Run **after** a build. |
| `npm run check` | Typecheck + tests + production build. |
| `npm run test:e2e` | Playwright matrix: every catalogue tool, desktop + 390px. |
| `npm run test:e2e:smoke` | Route/sitemap/health smoke tests only. |
| `npm run lighthouse` | Lighthouse CI budgets (needs a build; CI runs it). |
| `npm run smoke` | Post-deploy checks against the live site. |
| `node scripts/make-fixtures.mjs <dir>` | Generate small PDFs for manual QA. |

CI runs typecheck, tests, build, the budget check, the Playwright matrix,
and Lighthouse on every pull request. A nightly workflow runs the full
check plus the E2E matrix on a schedule.

## Workflow

1. Fork/open a branch from `main` with a short name, e.g. `fix/rotate-crop`.
2. Make the change. Keep pure PDF/conversion logic in `src/lib/pdf/` or
   `src/lib/convert/` (no React, no DOM) so it stays unit-testable in Node.
3. Add or update tests: unit tests in `tests/`, and — for a new tool — a row
   in `tests/e2e/tool-matrix.spec.ts` (a test fails if a catalogue tool has
   no matrix row).
4. Run `npm run check`, then `node scripts/check-budgets.mjs`, and
   `npm run test:e2e` for anything user-visible. Check the tool manually in
   a browser at desktop and 390px widths.
5. Update `CHANGELOG.md` under **Unreleased** for user-visible changes, and
   the docs if structure or behaviour changed.
6. Open a pull request using the PR template checklist.

Commits: a short imperative subject is enough (`Fix crop preview rotation`),
matching the existing history. Group unrelated fixes into separate commits
or PRs where practical.

## Adding a tool

The five-step version lives in
[`docs/architecture/BLUEPRINT.md`](docs/architecture/BLUEPRINT.md#add-a-tool-in-5-steps);
the long version is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md#adding-a-new-tool).
In short: catalogue entry → lazy workspace component + registry entry →
pure engine module in `src/lib` → discovery wiring (aliases/badges/E2E row)
→ tests, docs, and `npm run check`.

## Rules that do not bend

- **Never upload files.** No upload endpoint, no document bytes in `fetch` /
  `FormData`, no server storage of documents. Closing the tab discards the
  in-memory copy.
- **Free forever.** No paywalls, ads, accounts, task limits, watermarks, or
  upgrade prompts.
- **Lazy heavy engines.** Each tool is its own dynamic chunk; heavy libraries
  (fontkit, OCR, Office converters) load on demand, not in a route's initial
  JS. `node scripts/check-budgets.mjs` enforces this in CI.
- **Honest errors.** Wrap user-facing failures in `PdfError` with a readable
  message; keep the technical detail in the dev console.

## Reporting bugs

Use the bug-report issue template. Please use a small synthetic file to
reproduce problems — never attach real client documents. For security
reports, follow [`SECURITY.md`](SECURITY.md) instead of opening an issue.

## Questions about structure?

Start with the one-page [`docs/architecture/BLUEPRINT.md`](docs/architecture/BLUEPRINT.md),
then [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full guide.
