# Deploying sheaf - PDF Nest

sheaf - PDF Nest is a Next.js app with no database, no document uploads, and no paid services. A free
Vercel Hobby project is enough to host it. You need GitHub and Vercel accounts.

> Current deployment: <https://sheaf.aimldashers.design/> (Vercel project `sheaf`). The GitHub repository
> is connected to Vercel, so every push to `main` triggers a production deployment.

## 0. Before you deploy

```bash
npm run check
```

This runs the typecheck, the Vitest suite, and a production build. Do not deploy a failing build. Also
confirm that `public/pdf.worker.min.mjs` exists after the build; the `prebuild` script copies it.

Decide on a real support address. The default is `chavansrikar@gmail.com`; set
`NEXT_PUBLIC_CONTACT_EMAIL` in Vercel if you want something else. Never ship an address nobody reads.

## 1. Push to GitHub

The repository can be private; Vercel can deploy from private repositories on the free plan.

```bash
git init
git add .
git commit -m "Initial sheaf - PDF Nest release"
gh repo create sheaf --private --source . --remote origin --push
```

If you prefer a public repository, use `--public`. Check that `.env.local`, `.next/`, `node_modules/`,
and `public/pdf.worker.min.mjs` are not committed (they are covered by `.gitignore`).

## 2. Deploy to Vercel

### Option A: dashboard (least surprising)

1. Go to <https://vercel.com/new> and sign in with GitHub.
2. Import the `sheaf` repository.
3. Framework preset: **Next.js**. Root directory: `./`. Build command: `npm run build`. Output: default.
4. Set the environment variables in the table below. `NEXT_PUBLIC_*` values are embedded at build time,
   so set them before the first production build.
5. Deploy. The first URL will look like `https://sheaf-xxxx.vercel.app`.
6. Add `NEXT_PUBLIC_SITE_URL` if you want to override Vercel's automatic domain detection, then redeploy.

### Option B: CLI

```bash
npx vercel login
npx vercel link
npx vercel env add NEXT_PUBLIC_CONTACT_EMAIL production
npx vercel --prod
```

`npx vercel login` prints a device URL and waits; approve it in your browser. Do not paste a Vercel token
into a chat, ticket, or commit.

## 3. Environment variables

Set these for Production (and Preview if you want preview deployments to work):

| Variable | Required? | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Yes | An address you actually monitor. |
| `NEXT_PUBLIC_SITE_URL` | Optional | `https://sheaf.aimldashers.design` for production. On Vercel the app falls back to `VERCEL_PROJECT_PRODUCTION_URL` automatically. |
| `NEXT_PUBLIC_COMMUNITY_URL` | Optional | WhatsApp community invite link. |
| `NEXT_PUBLIC_UMAMI_SRC`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | Optional | Leave empty for zero analytics. |

There are no secrets. No payment provider, advertising network, or license service is involved.
See [.env.example](.env.example) for the canonical list.

## 4. Custom domain

The product's canonical custom domain is `sheaf.aimldashers.design`. The apex `aimldashers.design` and the
`*.aimldashers.design` wildcard belong to the separate AIML Dashers agency project, which redirects
aliases to the apex. Keep `sheaf` and `docnudge` as explicit DNS records so the wildcard does not shadow
them.

To connect a new domain:

1. Add it in Vercel → Project → Settings → Domains and set the DNS records Vercel shows you.
2. Set `NEXT_PUBLIC_SITE_URL=https://your-domain.com` in Vercel.
3. Redeploy. This updates canonical URLs, the sitemap, robots, JSON-LD, and the Open Graph image URL.
4. Update the support address if you created `support@your-domain.com`.

The existing production DNS uses CNAME records: `sheaf` and `*` point at
`4bce1f4ffe6cbddb.vercel-dns-017.com`; `docnudge` points at its own project target.

## 5. Post-deploy checklist

- [ ] `https://sheaf.aimldashers.design/` loads with no console errors.
- [ ] `https://sheaf.aimldashers.design/api/health` returns a healthy JSON response.
- [ ] Every tool completes one real file end-to-end on desktop and one on mobile.
- [ ] Merge output opens in a PDF reader and has the expected page count.
- [ ] Split ZIP contains the expected files.
- [ ] PDF to images ZIP contains readable images.
- [ ] Individual outputs download without forcing a ZIP.
- [ ] Every tool is usable with no limits, no ads, and no upgrade prompt.
- [ ] The tools directory shows 2 columns on a phone and up to 6 on a wide desktop.
- [ ] `NEXT_PUBLIC_CONTACT_EMAIL` is monitored and not the placeholder.
- [ ] Privacy and terms pages reviewed by counsel for your jurisdiction.
- [ ] Vercel → Settings → Deployment Protection is off for the production domain.
- [ ] Set up a free uptime monitor (UptimeRobot or Better Stack) on `/api/health`.
- [ ] Add the site to Google Search Console and submit `/sitemap.xml`.

## 6. Rollbacks and operations

- **Rollback:** Vercel → Deployments → previous deployment → Promote to Production. No database
  migration is involved.
- **Logs:** Vercel → Project → Logs. The app does not log document data or personal details. Keep it that
  way.
- **Analytics:** Umami Cloud's free tier is optional. The app sends only event names such as `run_start`
  and `run_success` plus tool slugs; never file names or contents. Leaving analytics empty is a valid
  choice and is the most private default.
- **Costs:** Vercel Hobby is free within its limits. There is no object storage, database, payment
  provider, or worker bill.

## 7. Troubleshooting the build

| Symptom | Likely cause / fix |
| --- | --- |
| Build fails fetching Fraunces/Inter | Vercel build machines usually have network access; if Google Fonts is blocked, replace `next/font/google` with local font files in `src/app/layout.tsx`. |
| `pdf.worker.min.mjs` 404 at runtime | The `prebuild`/`postinstall` copy did not run. Run `node scripts/copy-pdf-worker.mjs`, commit nothing (it is generated), and rebuild. |
| Every tool fails immediately | Open DevTools → Console/Network. A missing worker or an old cached build is the usual cause. Hard-reload and check `/pdf.worker.min.mjs`. |
| Canonical URLs point at a preview URL | Set `NEXT_PUBLIC_SITE_URL` explicitly and redeploy. |

## 8. What is intentionally missing

- No server-side PDF processing, by design. Do not add an upload route without rewriting the privacy
  claims, the legal pages, and the security model.
- No user accounts, no task counters, and no paid tiers. The toolkit is free for everyone.
- No OCR, e-signature, form editing, or redaction. Shipping a half-working version of those would damage
  trust more than it would add value.
