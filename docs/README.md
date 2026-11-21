# PDFNest feature documentation

This folder documents individual product features: what they do, why they exist, how they are built, how
they behave on different screen sizes, which tools they use, and where the code lives.

## Index

| Feature | Branch | Doc |
| --- | --- | --- |
| Openable Organize page cards | `feature/organize-page-preview` | [organize-page-preview.md](features/organize-page-preview.md) |
| Visual page picker (Extract, Delete, Rotate) | `feature/visual-page-picker` | [visual-page-picker.md](features/visual-page-picker.md) |
| PDF output previews | `feature/pdf-output-previews` | [pdf-output-previews.md](features/pdf-output-previews.md) |
| Duplicate pages and undo/redo in Organize | `feature/organize-undo-duplicate` | [organize-undo-duplicate.md](features/organize-undo-duplicate.md) |
| Full PDF output inspector | `feature/output-inspector` | [output-inspector.md](features/output-inspector.md) |
| N-up PDF (multiple pages per sheet) | `feature/n-up-pdf` | [n-up-pdf.md](features/n-up-pdf.md) |
| PDF metadata editor | `feature/metadata-editor` | [metadata-editor.md](features/metadata-editor.md) |
| Page size / resize PDF | `feature/page-size` | [page-size.md](features/page-size.md) |
| PDFNest SEO rebrand, 10-task free tier, Pro plans | `feature/seo-rebrand` | [seo-rebrand.md](features/seo-rebrand.md) |
| Canonical subdomain and wildcard redirects | `feature/subdomain-redirects` | [subdomain-redirects.md](features/subdomain-redirects.md) |
| WhatsApp community link on the homepage and footer | `feature/community-link` | [community.md](features/community.md) |
| Word .docx to PDF converter | `feature/docx-to-pdf` | [docx-to-pdf.md](features/docx-to-pdf.md) |
| India-friendly INR pricing display | `feature/inr-pricing` | [inr-pricing.md](features/inr-pricing.md) |

## How features are shipped

1. One branch per feature: `feature/<short-name>`.
2. The feature is implemented with the existing design system, not a parallel one.
3. Typecheck, tests, and a production build must pass before commit.
4. The feature gets a document in `docs/features/` covering behavior and trade-offs.
5. Merge to `main` only after the checks pass; Vercel deploys `main` automatically.

## Verification commands

```bash
npm run typecheck
npm test
npm run build
```

## Design rules

- **Local first:** document bytes never enter a `fetch` body, `FormData`, or server storage.
- **Mobile first:** every interactive control must be usable with a thumb; hover-only affordances are
  decoration, never the only way to do something.
- **Honest states:** loading, empty, removed, and error states are visible and explain what happened.
- **No dead ends:** if a feature cannot run, the UI says why and offers the next step.
- **Consistent surfaces:** use `Card`, `Button`, `IconButton`, `Alert`, and the existing color tokens.
- **Accessible by default:** real buttons, labels, focus rings, keyboard paths, and `aria-live` status
  text.
