# Free forever

**Branch:** `feature/free-forever`
**Status:** implemented

## Decision

Every tool in sheaf - PDF Nest is free, unlimited, and ad-free — permanently. There are no paid tiers,
subscriptions, day passes, credit packs, checkout pages, Gumroad products, license keys, activation
flows, ads, watermarks, task counters, upgrade dialogs, or "compare plans" prompts. A tool's `amount`
field in `src/lib/tools.ts` is `0` today so a different price can be introduced later without changing
the shape of the data; nothing in the UI reads it as a charge.

## Why it works

- PDF work runs in the browser with `pdf-lib` and `pdf.js`. There is no document upload endpoint, no
  file storage, no processing queue, and no account database.
- A static Next.js site on Vercel's free tier is enough to serve the app. There is no per-file server
  bill to recover through charges.
- No analytics service receives file names or contents. Optional aggregate page-view analytics can be
  enabled by the operator; it is off by default.

## What changed in this release

- Removed the ad, checkout, license, activation, usage/quota, and upgrade modules and all of their
  imports: `AdSlot`, `CheckoutLink`, `LicenseProvider`, `UpgradeDialog`, `PlanCard`, `ActivateForm`,
  `pricing.ts`, `license.ts`, `usage.ts`, the license server helpers, the `/api/license` route, and the
  license-key generator script.
- Deleted the stale INR pricing feature doc.
- Rewrote the header badge, activate page, pricing page, terms, privacy, and the environment example so
  they describe a 100% free product. `/activate` is kept only as a short "nothing to activate" page for
  old bookmarks.
- Reorganised the tools directory to an iLovePDF-style browser: sticky search and category pills, a
  dense 2 → 6 column card grid, icon tiles, New! and Popular badges, popular tools, and workflows.
- Tool detail pages now use a centered title, one-line subtitle, and a single prominent **Add files**
  CTA above the workspace.
- Added a small, data-driven **Free** badge to tool cards, driven by `tool.amount === 0`.
- Restructured this documentation into Features / Research / Deployment, and added a competitor audit.

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Live checks after deploying `main` (no payment or upgrade wording should appear in the HTML):

```bash
curl -sS https://sheaf.aimldashers.design/ | grep -iE 'pro|paid|gumroad|checkout|₹|license|activate'
curl -sS https://sheaf.aimldashers.design/tools | grep -i 'free'
```
