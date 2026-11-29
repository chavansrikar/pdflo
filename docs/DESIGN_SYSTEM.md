# PDFNest design system, UX rules, and scaling architecture

This document is the single reference for how PDFNest should look, feel, and scale. It follows the
visual hierarchy and ergonomics of modern file tools while keeping the studio's cream/mint identity.

## 1. Visual hierarchy and the human eye

- **F-pattern reading.** On desktop, primary information starts on the left. Tool pages put the
  workspace on the left and the action panel on the right; long lists use left-aligned labels with
  values on the right.
- **One focal point per screen.** The single primary action is the dark ink button. Mint is the
  signal colour for secondary actions, live states, and links. Amber and rose are reserved for
  warnings and errors only — never decoration.
- **Progressive disclosure.** Tool pages show the file first, then the options, then the result.
  The Guides page uses category pills and accordions so a visitor sees structure before detail.
- **Chunking.** Related controls are grouped inside fieldsets with a visible legend. Results are
  cards, not a wall of filenames. Long documents are rendered page by page with a progress bar.
- **Recognition over recall.** Every result card carries its own Edit and Download actions; users
  never have to remember which file they selected.
- **Motion with restraint.** Fade/translate under 500ms, respect `prefers-reduced-motion`, and never
  animate a control that is needed immediately.

## 2. Colour tokens

| Token | Hex | Role |
| --- | --- | --- |
| `ink` | `#151814` | Primary button, headings, high-emphasis text |
| `paper` / `cream` | `#F6F4ED` / `#FBFAF5` | Page and card surfaces |
| `mint-700` | `#0F6E4C` | Links, active states, secondary actions, icons |
| `mint-50/100` | `#EEF9F3` / `#D7F1E3` | Quiet surfaces, badges, hover backgrounds |
| `line` | `#E4E0D4` | Borders and dividers |
| `amber` | warm ochre | Warnings only |
| `rose` | muted red | Errors and destructive actions only |

Rules:
- Small text on cream uses `ink-soft` or `ink-muted` (never mint below 600).
- Decorative blobs use mint, not amber, so the palette stays calm.
- The **New!** badge uses mint, not an unrelated blue, so it reads as part of the system.

## 3. Typography and spacing

- Sans for UI and body, serif `font-display` only for page headings and hero statements.
- Heading scale: `text-3xl` → `sm:text-4xl` for tool pages, `text-2xl` on phones.
- Spacing is a 4px-based rhythm: `gap-2/3/4/5/6`, `py-3/4/5/6`. Avoid odd one-off margins.
- Minimum touch target 44px; buttons 48px on mobile.

## 4. Component map

```
src/components/ui.tsx            Button, Badge, Alert, Progress, form controls
src/components/FileList.tsx      compact input rows with thumbnails + Edit
src/components/tools/PdfFileCard.tsx  document cards for inputs and outputs
src/components/tools/ResultPanel.tsx  universal success/download screen
src/components/tools/ResultViewer.tsx gallery for converted files
src/components/tools/PdfEditor.tsx    inspect / inline text edit / OCR
src/components/tools/ToolShell.tsx    canvas + action sidebar
src/components/tools/RunBar.tsx       primary action, portalled on desktop
src/components/GuidesBrowser.tsx      tabbed how-to / advanced / privacy
```

New tools should compose these instead of creating parallel patterns. The result screen is inherited
from the route slug, so a tool only needs to return a `ToolResult`.

## 5. Large-file architecture (free, browser-only)

The processing stack is deliberately free and local:

1. **pdf.js worker** parses and decodes PDFs off the main thread. The worker is served from
   `/pdf.worker.min.mjs`, copied from `node_modules` at install/build time.
2. **Off-screen canvas rendering** converts pages to images for compression and image export. A hard
   pixel ceiling prevents a single page from exhausting memory.
3. **Cooperative yielding** (`src/lib/pdf/progress.ts`) runs between pages in long loops. This is the
   key large-file optimisation: the browser paints progress and stays interactive without a paid
   backend or a second compiled worker bundle.
4. **Page-copy operations** (merge, split, reverse, interleave, delete, blank removal) use pdf-lib's
   `copyPages`, so they are O(pages) metadata work rather than re-encoding.
5. **Guards** cap files (30), total pages, and image export pages (300) with friendly errors that
   suggest splitting first.
6. **OCR** uses tesseract.js with local worker/core/model files; the page image never leaves the tab.

No upload endpoint, queue, or server storage exists. This is both the privacy story and the scaling
story: traffic does not create per-file server cost.

If a future tool needs heavier CPU work, the next step is a Web Worker that receives a
`Uint8Array`, runs the pure function from `src/lib/pdf/`, and posts back the result. Keep the pure
function in `src/lib/pdf/` so it remains unit-testable.

## 6. Scalability checklist

- Add tool metadata to `TOOLS` before building the component; guides, directory, SEO, and related
  links derive from it.
- Add a row in `tests/tools-registry.test.ts` coverage automatically via the registry tests: slugs
  unique, related slugs resolvable, no self-links, guide metadata present.
- Keep heavy loops page-by-page with `await yieldToBrowser()` and progress callbacks.
- Keep binary logic in `src/lib/pdf/` with Vitest tests; keep React files for state and composition.
- Run `npm run check` (typecheck, tests, build) before any release.

## 7. Verification record

This pass includes: typecheck, 125 tests including the new registry tests, production build,
and browser checks at 390px and 1440px for the homepage, tools, guides, result view, and editor.
Colour changes were limited to harmonising mint/sky/amber accents; no semantics were removed.
