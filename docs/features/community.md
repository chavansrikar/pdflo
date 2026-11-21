# Community link on PDFNest

**Branch:** `feature/community-link`

## What changed

sheaf - PDF Nest now introduces the AIML Dashers Community on the public homepage and links to the WhatsApp group from the footer. This is a cross-promotion surface only — it does not change any tool behavior, file processing, or the free toolkit.

- `src/lib/site.ts` adds `communityName` and `communityUrl`. The URL defaults to the live group and can be overridden with `NEXT_PUBLIC_COMMUNITY_URL`.
- `src/app/page.tsx` adds a community band between the FAQ and the final CTA. It shows the group logo, the four things members get, and a **Join the WhatsApp community** button.
- `src/components/Footer.tsx` adds a join button under the brand block and a `Community` link in the Company column.
- `public/community-logo.png` is a local copy of the group logo so the page does not depend on another host.

## Link behavior

Every community link opens the WhatsApp invite in a new tab with `rel="noreferrer"`:

```text
https://chat.whatsapp.com/KeZZ1kEpmWN4BMtMHZdMMt
```

The link is external. No tool page or file-processing flow is affected.

## Privacy

The community section is static content. It loads no extra script, sets no cookie, and sends no request to WhatsApp until the visitor clicks the join button. Files still never leave the device.

## Design notes

The band reuses the existing `Card`, `Button`, and color tokens. It is responsive: the logo and copy stack on small screens and sit side by side from `sm` upward. The button is a standard `Button` with `target="_blank"` and `variant="secondary"`.

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Manual checks:

- `/` shows the community band between FAQ and the final CTA.
- The **Join the WhatsApp community** button opens the invite in a new tab.
- The footer brand block and Company column both link to the invite.
- Links carry `target="_blank"` and `rel="noreferrer"`.
- No tool workspace shows the callout.
- Mobile widths stack the logo above the copy without overflow.
- Sitemap, canonical tags, and robots are unchanged.
