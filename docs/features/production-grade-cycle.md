# Production-grade cycle — 29 November 2026

Four role-based subagents used the live site and repo: UX researcher, accessibility auditor,
performance auditor, and release reviewer. Their findings were applied in this pass.

## Verified good by the agents

- 29 tool routes healthy at 390px and 1440px with no overflow or console errors.
- Merge + proof works; SHA-256 in `local-proof.json` matches the downloaded PDF; zero `/api/` requests.
- Skip link, logical headings, focus rings, mobile menu, reduced motion, and local-only architecture.

## Fixes applied

| Area | Change |
| --- | --- |
| Accessibility | Result screen moves focus to its heading and uses `role="region"` plus an sr-only status; file inputs get `aria-label`; Edit buttons name the file; Guides tabs become a real ARIA tablist with arrow-key navigation; "Add files" badge uses `mint-700` for AA contrast. |
| Performance | `QuickCheck` dynamically imports pdf-lib; every tool is code-split through `ToolRenderer` with `next/dynamic`, so a tool page no longer ships the other workspaces. |
| Loading states | Added root and tool-route `loading.tsx` skeletons matching the existing layout. |
| Privacy accuracy | Privacy page now enumerates the exact aggregate analytics events and properties, notes DNT is honoured, and tool page error events carry only a digest. |
| Registry | `NEW_TOOL_SLUGS` and `TOOL_ALIASES` moved from the card component into `src/lib/tools/index.ts` with tests; docs counts and stale “no OCR/form filling” claims corrected. |

## Deferred with notes

- In-session handoff of a result into the next tool (currently the user downloads and re-adds).
- Immutable caching / service worker for OCR assets — needs versioned asset names first.
- Operator entity, address, and jurisdiction in legal pages require human/legal input; not invented.

## Verification

- `npm run check` passed (typecheck, full tests, build with 29 tool routes).
- Production browser run confirmed result focus, ARIA tabs, labelled inputs, proof copy, and no console errors.
