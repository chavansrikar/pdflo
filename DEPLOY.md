# Deploying Sheaf

Sheaf is a Next.js app with no database and no document uploads. A free Vercel Hobby project is enough
to host it. Gumroad handles checkout and license keys. You need three accounts: GitHub, Vercel, and
Gumroad. All three have free tiers.

> The commands below assume PowerShell on Windows and a repository at
> `C:\Users\chavan srikar\OneDrive\Documents\Default Project\sheaf`. Adjust paths as needed.
>
> Current deployment: <https://sheaf-eight.vercel.app> (Vercel project `sheaf`). The GitHub repository
> is connected to Vercel, so every push to `main` triggers a production deployment.

## 0. Before you deploy

```powershell
npm run check
```

This runs the typecheck, the Vitest suite, and a production build. Do not deploy a failing build. Also
confirm that `public/pdf.worker.min.mjs` exists after the build; the `prebuild` script copies it.

Decide on a real support address. The default is `chavansrikar@gmail.com`; set
`NEXT_PUBLIC_CONTACT_EMAIL` in Vercel if you want something else. Never ship an address nobody reads.

## 1. Push to GitHub

The repository can be private; Vercel can deploy from private repositories on the free plan.

```powershell
git init
git add .
git commit -m "Initial Sheaf release"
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
6. Add the environment variables that depend on the final domain (only `NEXT_PUBLIC_SITE_URL` if you
   want to override Vercel's automatic detection), then redeploy.

### Option B: CLI

```powershell
npx vercel login
npx vercel link
npx vercel env add NEXT_PUBLIC_CONTACT_EMAIL production
npx vercel env add GUMROAD_PRODUCT_IDS production
npx vercel --prod
```

`npx vercel login` prints a device URL and waits; approve it in your browser. Do not paste a Vercel token
into a chat, ticket, or commit.

## 3. Environment variables

Set these for Production (and Preview if you want preview deployments to work):

| Variable | Required now? | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Yes | An address you actually monitor. |
| `NEXT_PUBLIC_SITE_URL` | Optional | `https://your-domain.com` when you connect a custom domain. On Vercel the app falls back to `VERCEL_PROJECT_PRODUCTION_URL` automatically. |
| `NEXT_PUBLIC_CHECKOUT_MONTHLY_URL` | Before selling monthly | Gumroad checkout URL for the monthly product. |
| `NEXT_PUBLIC_CHECKOUT_LIFETIME_URL` | Before selling lifetime | Gumroad checkout URL for the lifetime product. |
| `GUMROAD_PRODUCT_IDS` | Before activation works | One or two Gumroad product IDs, comma-separated. |
| `GUMROAD_PRODUCT_ID` | Legacy | Single-product alias. Leave empty when using `GUMROAD_PRODUCT_IDS`. |
| `DEMO_LICENSE_KEY` | Do not set in production | Development-only escape hatch. |
| `NEXT_PUBLIC_UMAMI_SRC`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | Optional | Leave empty for zero analytics. |

There are no other secrets. Do not put a Gumroad access token in the app; license verification uses the
public `/v2/licenses/verify` endpoint and a product ID.

## 4. Set up Gumroad

The app expects up to two products because Gumroad memberships and one-time products are separate:

1. Create **Sheaf Pro — Monthly**: membership, $8/month, license keys enabled.
2. Create **Sheaf Pro — Lifetime**: digital product, $29 one-time (display the $59 compare-at price on
   your own site), license keys enabled.
3. In each product, turn on the license-key option (Gumroad labels it "License keys" or "Generate a
   unique license key per sale" depending on the current editor). Gumroad emails the key after purchase.
4. Copy each product's ID from its URL or product settings.
5. In Vercel, set:
   - `GUMROAD_PRODUCT_IDS=<monthly-id>,<lifetime-id>`
   - `NEXT_PUBLIC_CHECKOUT_MONTHLY_URL=https://<your-gumroad-name>.gumroad.com/l/<monthly-permalink>`
   - `NEXT_PUBLIC_CHECKOUT_LIFETIME_URL=https://<your-gumroad-name>.gumroad.com/l/<lifetime-permalink>`
6. Redeploy so the public checkout URLs are rebuilt.

Gumroad is the merchant of record and handles payment methods, receipts, sales tax/VAT, and refunds
according to your account settings. Confirm its current fees in your dashboard before finalizing prices.
The app treats refunded, charged-back, and cancelled subscriptions as inactive on the next activation
check.

### Test a real key without paying yourself

Create a 100%-off discount code in Gumroad, buy the product with a second email (or your own), and use the
key on `/activate` in the production deployment. Verify that:

- activation succeeds and the header changes to **Pro**;
- reloading keeps Pro active (the license is in `localStorage`);
- the free daily counter is bypassed while Pro is active;
- refunding the sale in Gumroad causes the next check to deactivate it (the client revalidates
  periodically; you can also deactivate and reactivate to force a check).

If activation returns "not open yet", `GUMROAD_PRODUCT_IDS` is missing. If it returns a 502 message,
Gumroad's API is unreachable or rate-limiting; retry after a minute.

## 5. Optional custom domain

A `.app` domain is a strong trust signal for a privacy product, but it is not required for launch. Buy a
domain from any registrar (Cloudflare Registrar, Namecheap, Porkbun) and add it in Vercel → Project →
Settings → Domains. Set the DNS records Vercel shows you.

Then:

1. Set `NEXT_PUBLIC_SITE_URL=https://your-domain.com` in Vercel.
2. Redeploy. This updates canonical URLs, the sitemap, robots, JSON-LD, and the Open Graph image URL.
3. Update the support address if you created `support@your-domain.com`.
4. Update the Gumroad product descriptions and receipt footer with the final URL.

## 6. Post-deploy checklist

- [ ] `https://your-domain.com` loads with no console errors.
- [ ] `https://your-domain.com/api/health` returns a healthy JSON response.
- [ ] Every tool completes one real file end-to-end on desktop and one on mobile.
- [ ] Merge output opens in a PDF reader and has the expected page count.
- [ ] Split ZIP contains the expected files.
- [ ] PDF to images ZIP contains readable images.
- [ ] Free plan stops at 3 tasks and shows the upgrade dialog.
- [ ] A real Gumroad key activates Pro; reload keeps it; deactivation restores the free limit.
- [ ] Checkout buttons open the correct Gumroad products, not mailto fallbacks.
- [ ] `NEXT_PUBLIC_CONTACT_EMAIL` is monitored and not the placeholder.
- [ ] Privacy and terms pages reviewed by counsel for your jurisdiction.
- [ ] Vercel → Settings → Deployment Protection is off for the production domain.
- [ ] Set up a free uptime monitor (UptimeRobot or Better Stack) on `/api/health`.
- [ ] Add the site to Google Search Console and submit `/sitemap.xml`.

## 7. Rollbacks and operations

- **Rollback:** Vercel → Deployments → previous deployment → Promote to Production. No database
  migration is involved.
- **Logs:** Vercel → Project → Logs. The app does not log license keys or document data. Keep it that way.
- **Rate limiting:** `/api/license` uses best-effort in-memory limiting. Serverless instances do not share
  memory, so it deters casual guessing but is not a distributed firewall. If activation abuse becomes a
  real problem, put a free Upstash Redis limiter in front of it.
- **Analytics:** Umami Cloud's free tier is optional. The app sends only event names such as `run_start`,
  `run_success`, and tool slugs; never file names or contents. Leaving analytics empty is a valid choice
  and is the most private default.
- **Costs:** Vercel Hobby is free within its limits. Gumroad charges per sale. There is no object storage,
  database, or worker bill.

## 8. Troubleshooting the build

| Symptom | Likely cause / fix |
| --- | --- |
| Build fails fetching Fraunces/Inter | Vercel build machines usually have network access; if Google Fonts is blocked, replace `next/font/google` with local font files in `src/app/layout.tsx`. |
| `pdf.worker.min.mjs` 404 at runtime | The `prebuild`/`postinstall` copy did not run. Run `node scripts/copy-pdf-worker.mjs`, commit nothing (it is generated), and rebuild. |
| Every tool fails immediately | Open DevTools → Console/Network. A missing worker or an old cached build is the usual cause. Hard-reload and check `/pdf.worker.min.mjs`. |
| Activation 503 | `GUMROAD_PRODUCT_IDS` is not set for the environment you deployed. |
| Activation 502 | Gumroad API unreachable or rate-limited. Retry; check Gumroad's status. |
| Checkout opens email | The matching `NEXT_PUBLIC_CHECKOUT_*_URL` is empty in the build that is deployed. Set it and redeploy. |
| Canonical URLs point at a preview URL | Set `NEXT_PUBLIC_SITE_URL` explicitly and redeploy. |

## 9. What is intentionally missing

- No server-side PDF processing, by design. Do not add an upload route without rewriting the privacy
  claims, the legal pages, and the security model.
- No user accounts or cloud sync. A license is a key in `localStorage`, not an identity.
- No OCR, e-signature, form editing, or redaction. Shipping a half-working version of those would damage
  trust more than it would add revenue.
