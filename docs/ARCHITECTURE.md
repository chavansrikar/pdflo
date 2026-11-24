# Architecture and maintenance guide

This project is a Next.js App Router application with React client components. The goal of the
structure is that a new PDF tool can be added by writing one tool component and returning a
`ToolResult`; the shared components provide the workspace, cards, editor, and download view.

## Layers

```
src/app/                    Routes and pages (thin; compose components, including /guides)
src/components/             Reusable UI (shared across tools)
  ProcessingNote.tsx        Product promise used on tool + result screens
  ToolCard.tsx              Homepage / directory card
  FileList.tsx              Compact input list with thumbnails + Edit
  tools/
    ToolShell.tsx           iLovePDF-style workspace: canvas + action sidebar
    RunBar.tsx              Run action, portalled into the sidebar on desktop
    ResultPanel.tsx         Shared download view for all tools
    ResultViewer.tsx        Gallery for converted files
    PdfFileCard.tsx         File cards and grid
    PdfEditor.tsx           Inspect / text edit / OCR modal orchestrator
    PdfPageThumb.tsx        Lazy page thumbnails
    PdfThumbnail.tsx        First-page thumbnail helper
src/hooks/                  Stateful browser concerns
  use-pdf-files.ts          Single/multi PDF selection, replace, reorder
  use-task-runner.ts        Busy/error/result lifecycle
  use-ocr.ts                tesseract.js worker lifecycle and progress
src/lib/                    Pure logic, no React
  pdf/                      pdf-lib / pdf.js operations (advanced.ts, progress.ts for large files)
  tools.ts                  Tool registry, categories, related tools
  format.ts                 Formatting helpers
src/types/                  Shared TypeScript types
tests/                      Vitest unit tests
docs/                       Feature docs, research, deployment
scripts/                    Build-time asset copy (pdf.js + tesseract assets)
```

## Conventions

- **Server by default, client where needed.** Only components that use state, effects, or browser
  APIs are marked `'use client'`. Pages stay server components.
- **Visual rules live in `docs/DESIGN_SYSTEM.md`.** Read it before changing palette, hierarchy, or spacing.
- **Pure logic lives in `src/lib`.** If a function can be tested without React or a DOM, put it
  there. OCR coordinate conversion is in `src/lib/pdf/ocr.ts`; text editing is in
  `src/lib/pdf/edit.ts`.
- **Browser state lives in `src/hooks`.** Worker/document lifecycles are hooks, not components.
- **Components are small and focused.** Orchestrators (like `PdfEditor`) own state and compose
  presentational pieces; they do not own low-level conversion maths.
- **Naming:** `use-thing.ts` for hooks, `Thing.tsx` for components, `thing.ts` for pure helpers.
  Types are exported next to the module that owns them.
- **Never upload files.** Document bytes stay in memory. Static assets (pdf.js worker, tesseract
  worker/core/model) are copied from `node_modules` into `public/` at install/build time.
- **No paid flows.** Do not add paywalls, limits, watermarks, or accounts to any tool.

## Adding a new tool

1. Add its metadata to `TOOLS` in `src/lib/tools.ts`, including `slug`, `name`, `icon`, `category`,
   `related`, steps, and FAQs. The homepage, directory, SEO pages, and "Continue to" links derive
   from this registry.
2. Create `src/components/tools/YourTool.tsx`. Use `useSinglePdf`/`useMultiPdf`, `FileList` (or
   `FileCardGrid` for multi-file tools), `RunBar`, and `ResultPanel`.
3. Return a `ToolResult` (single `blob` or multiple `outputs`). You do not need to build a result
   screen, download UI, viewer, or editor — `ResultPanel` supplies them from the route slug.
4. Add the tool to the slug-to-component map used by `src/app/tools/[slug]/page.tsx`.
5. Add a feature doc under `docs/features/` and a row in `docs/README.md`.
6. Run `npm run check` (typecheck, tests, build) before committing.

## Verification checklist

- `npm run typecheck`
- `npm test`
- `npm run build`
- Manual browser check at desktop and 390px: cards, editor, result view, downloads, console errors.

See [features/document-cards-editor.md](features/document-cards-editor.md) for details on the card
and editor workflow.
