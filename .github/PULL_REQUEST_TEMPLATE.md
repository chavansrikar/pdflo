## What this changes

<!-- One or two sentences: the user-visible behaviour before and after. -->

## Why

<!-- Link the issue, or say what prompted the change. -->

## Checklist

- [ ] `npm run check` passes (typecheck + unit tests + production build)
- [ ] `node scripts/check-budgets.mjs` passes after a build
- [ ] New/changed tool behaviour covered by tests (unit in `tests/`, and a
      row in `tests/e2e/tool-matrix.spec.ts` if a tool was added)
- [ ] Manual browser check at desktop and 390px widths
- [ ] No document bytes leave the browser: no new upload endpoint, no
      `FormData`/`fetch` body carrying file data, no storage of documents
- [ ] No paywall, ads, accounts, task limits, or watermarks added
- [ ] `CHANGELOG.md` updated under **Unreleased** (if user-visible)
- [ ] Docs updated (`docs/architecture/BLUEPRINT.md`, `docs/README.md`, or a
      feature note) if structure or behaviour changed

## Notes for reviewers

<!-- Anything reviewers should look at first: risky files, screenshots,
     or trade-offs they should know about. -->
