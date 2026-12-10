# Architecture and maintenance guide

PDFNest is a Next.js App Router application. Pages are mostly server components; each tool's
workspace is a lazy-loaded client component. Document bytes are processed in the browser with
pdf-lib, pdf.js, and the file-format readers in `src/lib`. There is no upload endpoint.

The structure is deliberately boring: **metadata**, **UI**, and **PDF logic** live in separate
places, so copy changes never touch conversion code and conversion fixes never touch SEO copy.

## Layers

```
src/app/                       Routes (thin; compose components)
  tools/[slug]/page.tsx        Metadata, JSON-LD, ToolShell + ToolRenderer
src/components/                Reusable UI
  tools/
    registry.tsx               slug -> lazy tool component (typed against the catalogue)
    ToolRenderer.tsx           Resolves a slug and renders the workspace
    ToolShell.tsx              Workspace frame, sidebar, related tools, data-tool marker
    ToolGuide.tsx              How-it-works, FAQs, advanced copy, related cards
    RunBar.tsx                 Run action, portalled into the sidebar on desktop
    ResultPanel.tsx            Shared result/download view
    PdfEditor.tsx              Inspect/edit/OCR modal orchestrator
    PdfPagePreview.tsx         Page canvas used by annotate/redact/organize
    ...                        One component per tool workspace
src/hooks/                     Stateful browser concerns
  use-pdf-files.ts             Single/multi PDF selection, validation, replace, reorder
  use-task-runner.ts           Busy/error/result lifecycle + dev error logging
  use-ocr.ts                   tesseract.js worker lifecycle and progress
src/lib/
  tools/
    types.ts                   Tool, ToolCategory, ToolIconName, Faq, ToolStep
    categories.ts              Category labels, descriptions, and display order
    entries/
      organize.ts              Tool metadata grouped by category; edit copy here
      edit.ts
      convert.ts
      optimize.ts
      secure.ts
    extras.ts                  Long-form "advanced moves" + alternatives per tool
    index.ts                   TOOLS, TOOL_MAP, aliases, popular/new lists, helpers
  pdf/                         pdf-lib / pdf.js operations (one module per concern)
  convert/                     DOCX, XLSX, PPTX, HTML, text, Markdown conversion
  format.ts                    Formatting helpers
src/types/                     Shared TypeScript types
tests/                         Vitest unit tests
docs/                          Architecture, design system, feature notes, research
scripts/                       Build-time asset copy (pdf.js + tesseract assets)
```

## The tool contract

Adding a tool is a three-part pairing:

1. **Catalogue entry** — an object in one of `src/lib/tools/entries/*.ts`. It supplies the slug,
   name, SEO copy, steps, FAQs, category, icon, and related tools. `TOOLS`, `TOOL_MAP`, sitemap,
   directory, search, and JSON-LD all derive from these files.
2. **Workspace component** — `src/components/tools/YourTool.tsx`, registered in
   `src/components/tools/registry.tsx`.
3. **PDF logic** — a pure module in `src/lib/pdf/` or `src/lib/convert/`, called by the component
   through `useTaskRunner`.

`registry.tsx` is typed as `Record<ToolSlug, ComponentType>`, where `ToolSlug` is inferred from
the catalogue. That makes a missing component, a typo, or an orphan registry entry a **typecheck
error** instead of a blank page in production. `tests/tools-registry.test.ts` also checks the
pairing at runtime, along with aliases, popular links, and related-tool links.

## Where to make common edits

| I want to… | Edit |
| --- | --- |
| Rename a tool or rewrite its tagline, steps, or FAQs | The matching file in `src/lib/tools/entries/` |
| Change category labels or the order categories appear | `src/lib/tools/categories.ts` |
| Reorder the homepage's popular row | `POPULAR_SLUGS` in `src/lib/tools/index.ts` |
| Change which tools are marked "New" | `NEW_TOOL_SLUGS` in `src/lib/tools/index.ts` |
| Add a search phrase or 301 alias | `TOOL_ALIASES` in `src/lib/tools/index.ts` |
| Change a file-size/page limit or error message | The owning `src/lib/pdf/` module (shared limits live in `src/lib/pdf/errors.ts`) |
| Change the advanced copy below a tool | `src/lib/tools/extras.ts` |
| Change the shared workspace, sidebar, or result screen | `src/components/tools/ToolShell.tsx`, `RunBar.tsx`, `ResultPanel.tsx` |
| Change visual tokens or spacing | `docs/DESIGN_SYSTEM.md` first, then `src/app/globals.css` |

Tool metadata is grouped by category, and the category order in `categories.ts` drives the
desktop homepage, the tools directory, and the sitemap. A tool's position inside its category is
the order it appears in its `entries/*.ts` file.

## Debugging

- **A tool page is blank or shows the skeleton forever.** Check that the slug exists in
  `src/lib/tools/entries/*.ts` and in `src/components/tools/registry.tsx`. `npm run typecheck` and
  `npx vitest run tests/tools-registry.test.ts` will name the mismatch.
- **A run fails but the UI only shows friendly copy.** In development, `useTaskRunner` logs
  `[PDFNest] <tool>:<action> failed` with the original error and stack. The workspace also carries
  `data-tool="<slug>"` and `data-category="<category>"` for DOM inspection and browser automation.
- **The wrong part of the app is slow.** Each tool is its own dynamic chunk. Check the Network tab:
  opening Merge should not download the Office converters, JSZip, or OCR assets.
- **A PDF renders differently from the preview.** Preview and export must use the same page box
  and rotation. Annotation/redaction coordinate tests live in `tests/annotate.test.ts`; render and
  compression caps live in `src/lib/pdf/render.ts`.
- **A converter disagrees with Excel/Word/PowerPoint.** Put a fixture-based test in `tests/` and
  compare with the reader/writer module in `src/lib/convert/`. Pure conversion logic must not
  import React or touch the DOM so it stays testable in Node.
- **Something only fails in the browser.** Browser-only modules are marked `'use client'` and
  usually touch `canvas`, `File`, `Blob`, or a worker. Keep the pure math in `src/lib` so it can be
  tested separately, and wrap user-facing failures in `PdfError` for readable messages.

Useful commands:

```bash
npm run typecheck
npm test
npx vitest run tests/tools-registry.test.ts
npm run dev
npm run build
```

## Adding a new tool

1. Add the metadata object to the correct `src/lib/tools/entries/<category>.ts` file.
2. Create `src/components/tools/YourTool.tsx`. Use `useSinglePdf`/`useMultiPdf`, `FileList` (or
   `FileCardGrid` for multi-file tools), `RunBar`, and `ResultPanel`. Return a `ToolResult`; the
   shared panel handles downloads, previews, and reset.
3. Put the conversion/PDF work in `src/lib/pdf/` or `src/lib/convert/`. No file bytes in `fetch`,
   `FormData`, or server storage.
4. Register the slug and component in `src/components/tools/registry.tsx`. Typecheck now requires
   every catalogue slug to have exactly one component.
5. Add the slug to `NEW_TOOL_SLUGS` if it should be badged as new, and to `TOOL_ALIASES` if people
   may search for it by another name.
6. Add tests for the PDF/conversion logic under `tests/`. At minimum cover an empty/invalid input
   and the happy path.
7. Add a feature note under `docs/features/` and a row in `docs/README.md`.
8. Run `npm run check` (typecheck, tests, production build) before committing.

## Conventions

- **Server by default, client where needed.** Only components that use state, effects, or browser
  APIs are marked `'use client'`. Pages stay server components.
- **Pure logic lives in `src/lib`.** If a function can be tested without React or a DOM, put it
  there. Keep browser-only canvas/worker code in a separate module.
- **Browser state lives in `src/hooks`.** Worker and document lifecycles are hooks, not components.
- **Components are small and focused.** Orchestrators own state and compose presentational pieces;
  they do not own low-level conversion maths.
- **Naming:** `use-thing.ts` for hooks, `Thing.tsx` for components, `thing.ts` for pure helpers.
  Types are exported next to the module that owns them.
- **Never upload files.** Document bytes stay in memory. Static assets (pdf.js worker, tesseract
  worker/core/model) are copied from `node_modules` into `public/` at install/build time.
- **No paid flows.** Do not add paywalls, limits, watermarks, or accounts to any tool.

## Verification checklist

- `npm run check` (typecheck, unit tests, production build).
- `npm run test:e2e`: the matrix in `tests/e2e/tool-matrix.spec.ts` covers every
  catalogue slug on desktop and 390px. Adding a tool without adding a matrix
  row fails the "matrix covers every catalogue tool" test.
- Negative cases in `tests/e2e/errors.spec.ts` cover damaged, empty, encrypted,
  no-text-layer, wrong-password, and insufficient-input paths.
- `tests/e2e/smoke.spec.ts` checks routes, sitemap, health, canonical, and redirects.
- `tests/e2e/budget.spec.ts` enforces the per-route JavaScript budget.
- Every E2E case asserts a non-empty download, the expected extension, zero
  console errors, and that no request leaves the app origin or carries bytes.
- Manual browser check at desktop and 390px for visual polish (cards, editor,
  result view) that assertions cannot judge.
- Check the new route in the sitemap and confirm the canonical URL.

See [features/document-cards-editor.md](features/document-cards-editor.md) for the card/editor
workflow and [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) for visual rules.
