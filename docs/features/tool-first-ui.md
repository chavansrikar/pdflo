# Tool-first UI, with per-tool related tools

Branch: `feature/ilovepdf-ui` · Shipped: November 2026

## Problem

PDFNest had the right engine and the wrong front door. The homepage read like a manifesto rather
than a toolkit, the tools directory repeated card markup, and each tool page ended with a generic
"more tools" list. People who arrived with a job — merge this, compress that — had to hunt for the
tool and then guess what to do next.

## What changed

### Homepage

- Centered, task-first hero with two primary actions: **Browse all 55 tools** and **Compress a PDF**.
- A **Most-used tools** grid sits above the fold, using the same cards as the directory.
- Full toolkit is grouped by category, followed by Quick Check, why-local, how-it-works, free-forever,
  FAQ, community, and a final CTA.
- The dropzone remains the single primary action on tool pages; there is no duplicate "Add files"
  button in the shell.

### Shared tool card

- `src/components/ToolCard.tsx` owns the card and the responsive `TOOL_GRID`.
- Cards show the icon, name, two-line blurb, a subtle **Free** label, and a **New!** badge only for
  recently shipped tools. No stacked Free/Popular badges.
- `POPULAR_SLUGS` drives both the homepage and the directory.

### Tools directory

- `src/components/ToolsDirectory.tsx` uses the shared cards and grid.
- Search across name, blurb, keywords, and category.
- Filter chips: All tools, Popular, Workflows, then each category.
- Workflows turn multi-step jobs into named paths, for example scan cleanup, report sharing,
  making a PDF editable, and print handouts.

### Tool pages

- `ToolShell` is compact: breadcrumb, icon, H1, blurb, trust badges, workspace, privacy note, and
  **Works well with**.
- Every tool has a specific three-tool `related` list in `src/lib/tools.ts`. No generic filler.
- The option card below the dropzone stays tool-specific: compression levels for Compress, split
  modes for Split, page ranges for Extract/Delete, DPI and format for PDF to JPG, signature style and
  placement for Sign, and so on.

## Related-tool map

| Tool | Works well with |
| --- | --- |
| Merge PDF | Split PDF · Organize PDF · Compress PDF |
| Split PDF | Merge PDF · Extract pages · Organize PDF |
| Organize PDF | Merge PDF · Split PDF · Rotate PDF |
| Add page numbers | Watermark · Organize PDF · Merge PDF |
| Watermark | Sign PDF · Add page numbers · Compress PDF |
| JPG to PDF | PDF to JPG · Merge PDF · Compress PDF |
| PDF to JPG | JPG to PDF · Split PDF · Compress PDF |
| Compress PDF | Merge PDF · Resize PDF · Split PDF |
| Rotate PDF | Organize PDF · Crop PDF · Merge PDF |
| Extract pages | Split PDF · Delete pages · Organize PDF |
| Delete pages | Extract pages · Organize PDF · Split PDF |
| Crop PDF | Rotate PDF · Resize PDF · Organize PDF |
| Header & footer | Add page numbers · Watermark · Sign PDF |
| Sign PDF | Header & footer · Watermark · Add page numbers |
| Clean PDF | Edit metadata · Compress PDF · PDF to Word |
| PDF to text | PDF to Word · Word to PDF · Clean PDF |
| PDF to Word | PDF to text · Word to PDF · Clean PDF |
| Word to PDF | PDF to Word · Merge PDF · Compress PDF |
| N-up PDF | Organize PDF · Rotate PDF · Crop PDF |
| Edit metadata | Clean PDF · PDF to Word · Compress PDF |
| Resize PDF | Crop PDF · N-up PDF · Rotate PDF |

## Free-forever guarantees preserved

- All 55 tools remain, each with `amount: 0`.
- No payments, Pro tier, passes, checkout, Gumroad, license activation, ads, limits, or upgrade
  prompts.
- `/pricing` explains why everything is free; `/activate` says no key is needed.

## Verification

- `npm run typecheck` — passes.
- `npm test` — 10 files, 87 tests pass.
- `npm run build` — builds all routes, including all 48 `/tools/[slug]` pages.
- Playwright at 1440×1000 and 390×844 on `/`, `/tools`, `/tools/compress-pdf`,
  `/tools/merge-pdf`, `/tools/docx-to-pdf`, and `/tools/clean-pdf`: no horizontal overflow and no
  console errors.
- Related-tool audit: every slug resolves, no self-links, and every tool has three suggestions.


## Mobile tool browser

`src/components/HomeToolBrowser.tsx` gives phones a compact, thumb-friendly tool picker: a short
heading, horizontally scrollable category pills (All, Organize, Optimize, Convert, Edit, Secure),
and a single-column list of all 55 tools with 44px+ touch targets. The desktop hero and category
grids are unchanged; this browser replaces the long mobile hero and popular-tools card so tools are
visible in the first screen.
