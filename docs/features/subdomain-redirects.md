# Canonical subdomain and wildcard redirects

**Branch:** `feature/subdomain-redirects`
**Canonical host:** `sheaf.aimldashers.design`
**Aliases:** every other subdomain under `aimldashers.design`

> **Update — 21 Nov 2026:** The wildcard DNS record `*.aimldashers.design` now points at the AIML
> Dashers agency project, which 301-redirects aliases to the apex `https://aimldashers.design`. The
> redirect code in this repo still applies to any alias explicitly pointed at this project, but the
> product's canonical host remains `sheaf.aimldashers.design`. See the agency repo
> `docs/host-redirects.md` for the current apex-canonical behavior.

## Why this exists

Short aliases such as `pdf.aimldashers.design` or `pdfnest.aimldashers.design` are useful in
conversation, but publishing the same toolkit on several hosts creates duplicate pages and splits search
authority. This feature keeps the aliases and sends every one of them to one canonical host with a
permanent redirect.

The redirect preserves the path and query string:

```text
https://pdf.aimldashers.design/tools/merge-pdf
  → 301 https://sheaf.aimldashers.design/tools/merge-pdf
```

The canonical host itself is never redirected. Vercel preview URLs, localhost, and unrelated domains are
also left alone.

## The one exception

`docnudge.aimldashers.design` belongs to a separate Vercel project. It is explicitly exempt so a
PDF-related wildcard does not take over that app. Remove the exemption from
`src/lib/host-redirect.ts` if that project ever moves or should redirect too.

The apex `aimldashers.design` is now served by the separate agency project and is the canonical host
for the studio and community site. That project handles the wildcard redirects; this project's own
`sheaf.aimldashers.design` host is unchanged.

## How it works

| File | Role |
| --- | --- |
| `src/lib/host-redirect.ts` | Normalizes the `Host` header and decides whether it should redirect. |
| `src/proxy.ts` | Applies the decision with a 301, preserving path and query string. |
| `tests/host-redirect.test.ts` | Covers canonical, aliases, the `docnudge` exemption, unrelated hosts, ports, case, and trailing dots. |

The proxy deliberately skips `/api/`, `_next` assets, the favicon, and the pdf.js worker. API calls
and static assets should not turn into redirects.

## Vercel setup

1. Add the canonical domain to the `sheaf` project:
   ```bash
   vercel domains add sheaf.aimldashers.design sheaf
   ```
2. Add the wildcard domain:
   ```bash
   vercel domains add '*.aimldashers.design' sheaf
   ```
3. Set the production environment variable:
   ```text
   NEXT_PUBLIC_SITE_URL=https://sheaf.aimldashers.design
   ```
4. Redeploy.

## Porkbun DNS setup

The domain currently uses Porkbun nameservers. Replace the existing wildcard parking record with:

```text
Type:  CNAME
Host:  sheaf
Value: 4bce1f4ffe6cbddb.vercel-dns-017.com
```

```text
Type:  CNAME
Host:  *
Value: 4bce1f4ffe6cbddb.vercel-dns-017.com
```

The wildcard also matches `docnudge.aimldashers.design`, so that name needs its own explicit record to
keep the separate project reachable:

```text
Type:  CNAME
Host:  docnudge
Value: c174aa0af2749993.vercel-dns-017.com
```

An explicit record wins over the wildcard. If Vercel shows a different target for any of these names,
use the value Vercel displays.

DNS propagation usually takes a few minutes. Vercel issues the TLS certificate automatically once the
records resolve.

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Manual checks after DNS is live:

```bash
curl -I https://sheaf.aimldashers.design/tools/merge-pdf
# 200

curl -I https://pdf.aimldashers.design/tools/merge-pdf
# 301, location: https://sheaf.aimldashers.design/tools/merge-pdf

curl -I https://random-name.aimldashers.design/
# 301, location: https://sheaf.aimldashers.design/

curl -I https://docnudge.aimldashers.design/
# not redirected by this proxy
```

Then confirm the canonical tag and sitemap use `https://sheaf.aimldashers.design`, and submit
`https://sheaf.aimldashers.design/sitemap.xml` in Google Search Console.

## Trade-offs

- **One host wins.** Every alias redirects, so links and bookmarks still work but SEO authority collects
  on one host.
- **Wildcard DNS is broad.** A new subdomain will redirect by default unless it is added to the exemption
  list. That is intentional for product aliases, but it must be remembered before creating another app.
- **A subdomain is not as strong as a subfolder.** `aimldashers.design/pdf/` would share the apex
  domain's authority more directly. The subdomain keeps deployment simple and is the chosen trade-off.
