# Deploying PDFNest

PDFNest is a Next.js app with no database and no document uploads. A free Vercel Hobby project is enough
to host it. Gumroad handles checkout and license keys. You need three accounts: GitHub, Vercel, and Gumroad.
All three have free tiers.

> Current deployment: <https://sheaf-eight.vercel.app> (Vercel project `sheaf`). The GitHub repository is
> connected to Vercel, so every push to `main` triggers a production deployment.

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
git commit -m "Initial PDFNest release"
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

```bash
npx vercel login
npx vercel link
npx vercel env add NEXT_PUBLIC_CONTACT_EMAIL production
npx vercel env add GUMROAD_DAY_PRODUCT_IDS production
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
| `NEXT_PUBLIC_CHECKOUT_MONTHLY_URL` | Before selling Pro Monthly | Gumroad checkout URL for $6/month Pro. |
| `NEXT_PUBLIC_CHECKOUT_ANNUAL_URL` | Before selling Pro Yearly | Gumroad checkout URL for $36/year Pro. |
| `NEXT_PUBLIC_CHECKOUT_DAY_URL` | Before selling Day Passes | Gumroad checkout URL for the $2 Day Pass. |
| `NEXT_PUBLIC_CHECKOUT_BATCH_URL` | Before selling Batch Packs | Gumroad checkout URL for the $6 / 100-task pack. |
| `NEXT_PUBLIC_CHECKOUT_STUDIO_URL` | Before selling Studio Packs | Gumroad checkout URL for the $24 / 1,000-task pack. |
| `GUMROAD_MONTHLY_PRODUCT_IDS` | Before Pro Monthly activation | Comma-separated Gumroad product IDs for Pro Monthly. |
| `GUMROAD_ANNUAL_PRODUCT_IDS` | Before Pro Yearly activation | Comma-separated Gumroad product IDs for Pro Yearly. |
| `GUMROAD_DAY_PRODUCT_IDS` | Before Day Pass activation | Comma-separated Gumroad product IDs for Day Pass products. |
| `GUMROAD_BATCH_PRODUCT_IDS` | Before Batch activation | Comma-separated Gumroad product IDs for Batch Pack products. |
| `GUMROAD_STUDIO_PRODUCT_IDS` | Before Studio activation | Comma-separated Gumroad product IDs for Studio Pack products. |
| `LICENSE_SIGNING_PRIVATE_KEY` | Strongly recommended | Base64 PKCS#8 ECDSA P-256 private key. Server only. |
| `NEXT_PUBLIC_LICENSE_PUBLIC_KEY` | Strongly recommended | Matching base64 SPKI public key. Safe to ship. |
| `LICENSE_TOKEN_DAYS` | Optional | Token lifetime in days (1–365, default 45). |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | Optional | AdSense client ID (`ca-pub-…`). Empty means no ad script. |
| `NEXT_PUBLIC_ADSENSE_SLOT` | Optional | Default AdSense ad-unit slot ID. |
| `GUMROAD_LIFETIME_PRODUCT_IDS` | Legacy only | Keep for customers who bought the old lifetime plan. |
| `GUMROAD_PRODUCT_IDS`, `GUMROAD_PRODUCT_ID` | Legacy only | Treated as unlimited Pro access. |
| `DEMO_LICENSE_KEY` | Do not set in production | Development-only escape hatch. |
| `NEXT_PUBLIC_UMAMI_SRC`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | Optional | Leave empty for zero analytics. |

There are no other secrets. Do not put a Gumroad access token in the app; license verification uses the
public `/v2/licenses/verify` endpoint and a product ID.

### Generate signing keys

Signed tokens make paid access work without a login and without trusting a raw localStorage value.
Generate a pair once:

```bash
node scripts/generate-license-keys.mjs
```

Copy the printed `LICENSE_SIGNING_PRIVATE_KEY` into Vercel as a sensitive environment variable and the
`NEXT_PUBLIC_LICENSE_PUBLIC_KEY` into the public build variables. Redeploy. Rotating the pair invalidates
existing tokens; customers re-activate with the same key, which is why the key itself is still stored.

If both keys are empty, activation falls back to the legacy saved-key mode. That works, but a user can
edit localStorage to fake a pass. For a revenue launch, configure the keys.

## 4. Set up Gumroad

Create the products you plan to sell. The recommended mix is two subscriptions plus three one-time
passes, matching the pricing page.

1. **PDFNest Pro Monthly** — subscription product, $6/month, license keys enabled. Unlimited tasks and
   no ads while the subscription is active.
2. **PDFNest Pro Yearly** — subscription product, $36/year, license keys enabled. Unlimited tasks, no
   ads, priority support.
3. **PDFNest Day Pass** — digital product, $2, license keys enabled. Unlimited tasks for 24 hours from
   the Gumroad sale timestamp.
4. **PDFNest Batch Pack** — digital product, $6, license keys enabled. 100 tasks, no expiry.
5. **PDFNest Studio Pack** — digital product, $24, license keys enabled. 1,000 tasks, no expiry.
6. In each product, turn on the license-key option (Gumroad labels it "License keys" or "Generate a
   unique license key per sale" depending on the current editor). Gumroad emails the key after purchase.
7. Copy each product's ID from its URL or product settings.
8. In Vercel, set:
   - `GUMROAD_MONTHLY_PRODUCT_IDS=<monthly-id>`
   - `GUMROAD_ANNUAL_PRODUCT_IDS=<annual-id>`
   - `GUMROAD_DAY_PRODUCT_IDS=<day-id>`
   - `GUMROAD_BATCH_PRODUCT_IDS=<batch-id>`
   - `GUMROAD_STUDIO_PRODUCT_IDS=<studio-id>`
   - `NEXT_PUBLIC_CHECKOUT_MONTHLY_URL=https://<your-gumroad-name>.gumroad.com/l/<monthly-permalink>`
   - `NEXT_PUBLIC_CHECKOUT_ANNUAL_URL=https://<your-gumroad-name>.gumroad.com/l/<annual-permalink>`
   - `NEXT_PUBLIC_CHECKOUT_DAY_URL=https://<your-gumroad-name>.gumroad.com/l/<day-permalink>`
   - `NEXT_PUBLIC_CHECKOUT_BATCH_URL=https://<your-gumroad-name>.gumroad.com/l/<batch-permalink>`
   - `NEXT_PUBLIC_CHECKOUT_STUDIO_URL=https://<your-gumroad-name>.gumroad.com/l/<studio-permalink>`
9. Redeploy so the public checkout URLs are rebuilt.

Gumroad is the merchant of record and handles payment methods, receipts, sales tax/VAT, and refunds
according to your account settings. Confirm its current fees in your dashboard before finalizing prices.
The app treats refunded, charged-back, and cancelled subscriptions as inactive on the next check.

Day Pass expiry is calculated from Gumroad's sale timestamp plus 24 hours. A Day Pass key cannot be
"paused" or restarted by clearing storage: re-activating after expiry returns an expired message.

### Test a real key without paying yourself

Create a 100%-off discount code in Gumroad, buy each product with a second email (or your own), and use
the key on `/activate` in the production deployment. Verify that:

- activation succeeds and the header changes to **Pass**;
- a Day Pass shows unlimited tasks; a Batch Pack shows 100 credits;
- reloading keeps access (the signed token is in `localStorage`);
- the free daily counter is bypassed while a pass is active;
- one task decrements a pack credit by exactly one;
- a failed task refunds the credit;
- ads disappear for pass holders;
- refunding the sale in Gumroad causes the next check to deactivate it (the client revalidates
  periodically; you can also deactivate and reactivate to force a check).

If activation returns "not open yet", none of the `GUMROAD_*_PRODUCT_IDS` variables are set. If it
returns a 502 message, Gumroad's API is unreachable or rate-limiting; retry after a minute.

## 5. Ads

Ads are optional and deliberately conservative:

- AdSense loads only when `NEXT_PUBLIC_ADSENSE_CLIENT` and a slot are set.
- Placements are limited to public pages: the home page and the tools directory.
- No ad code runs inside a tool workspace, so it cannot touch an in-memory document.
- Pass holders never see ads, and no ad script is requested for them.
- With no configuration, a house message promotes passes and no third-party script loads.

When AdSense is live, add the site to AdSense, wait for review, and keep the privacy policy's advertising
section accurate. If you use a consent-management platform for EEA/UK traffic, load it before AdSense and
gate the ad slot on consent.

## 6. Optional custom domain

The product's canonical custom domain is `sheaf.aimldashers.design`. The apex `aimldashers.design` and the `*.aimldashers.design` wildcard belong to the separate AIML Dashers agency project, which redirects aliases to the apex. Keep `sheaf` and `docnudge` as explicit DNS records so the wildcard does not shadow them.

A `.app` domain is a strong trust signal for a privacy product, but it is not required for launch. Buy a
domain from any registrar (Cloudflare Registrar, Namecheap, Porkbun) and add it in Vercel → Project →
Settings → Domains. Set the DNS records Vercel shows you.

Then:

1. Set `NEXT_PUBLIC_SITE_URL=https://your-domain.com` in Vercel.
2. Redeploy. This updates canonical URLs, the sitemap, robots, JSON-LD, and the Open Graph image URL.
3. Update the support address if you created `support@your-domain.com`.
4. Update the Gumroad product descriptions and receipt footer with the final URL.

## 7. Post-deploy checklist

- [ ] `https://your-domain.com` loads with no console errors.
- [ ] `https://your-domain.com/api/health` returns a healthy JSON response.
- [ ] Every tool completes one real file end-to-end on desktop and one on mobile.
- [ ] Merge output opens in a PDF reader and has the expected page count.
- [ ] Split ZIP contains the expected files.
- [ ] PDF to images ZIP contains readable images.
- [ ] Individual outputs download without forcing a ZIP.
- [ ] Free plan stops at 10 tasks and shows the upgrade dialog.
- [ ] A real Day Pass key activates unlimited access for 24 hours.
- [ ] A real Batch Pack key shows 100 tasks and decrements on use.
- [ ] Reloading keeps the pass active; deactivation restores the free limit.
- [ ] Checkout buttons open the correct Gumroad products, not mailto fallbacks.
- [ ] Ads appear on free public pages and disappear after activation.
- [ ] `NEXT_PUBLIC_CONTACT_EMAIL` is monitored and not the placeholder.
- [ ] Privacy and terms pages reviewed by counsel for your jurisdiction.
- [ ] Vercel → Settings → Deployment Protection is off for the production domain.
- [ ] Set up a free uptime monitor (UptimeRobot or Better Stack) on `/api/health`.
- [ ] Add the site to Google Search Console and submit `/sitemap.xml`.

## 8. Rollbacks and operations

- **Rollback:** Vercel → Deployments → previous deployment → Promote to Production. No database
  migration is involved.
- **Logs:** Vercel → Project → Logs. The app does not log license keys or document data. Keep it that way.
- **Rate limiting:** `/api/license` uses best-effort in-memory limiting. Serverless instances do not share
  memory, so it deters casual guessing but is not a distributed firewall. If activation abuse becomes a
  real problem, put a free Upstash Redis limiter in front of it.
- **Analytics:** Umami Cloud's free tier is optional. The app sends only event names such as `run_start`,
  `run_success`, and tool slugs; never file names or contents. Leaving analytics empty is a valid choice
  and is the most private default.
- **Credits:** pack balances live in `localStorage` and are not a server-side wallet. Clearing site data
  resets them, and a determined user can edit them. The signed token protects plan and unlimited access;
  it does not make local counters tamper-proof. For a high-volume commercial launch, move credit
  accounting to a small database keyed by the signed token.
- **Costs:** Vercel Hobby is free within its limits. Gumroad charges per sale. There is no object storage,
  database, or worker bill.

## 9. Troubleshooting the build

| Symptom | Likely cause / fix |
| --- | --- |
| Build fails fetching Fraunces/Inter | Vercel build machines usually have network access; if Google Fonts is blocked, replace `next/font/google` with local font files in `src/app/layout.tsx`. |
| `pdf.worker.min.mjs` 404 at runtime | The `prebuild`/`postinstall` copy did not run. Run `node scripts/copy-pdf-worker.mjs`, commit nothing (it is generated), and rebuild. |
| Every tool fails immediately | Open DevTools → Console/Network. A missing worker or an old cached build is the usual cause. Hard-reload and check `/pdf.worker.min.mjs`. |
| Activation 503 | None of the pass product ID variables are set for the environment you deployed. |
| Activation 502 | Gumroad API unreachable or rate-limited. Retry; check Gumroad's status. |
| Activation works but access drops after reload | `NEXT_PUBLIC_LICENSE_PUBLIC_KEY` does not match `LICENSE_SIGNING_PRIVATE_KEY`, or the public key was not present at build time. Regenerate, set both, redeploy. |
| Day Pass says expired immediately | The Gumroad product is in `GUMROAD_DAY_PRODUCT_IDS` but the sale is older than 24 hours. Use a fresh test sale. |
| Checkout opens email | The matching `NEXT_PUBLIC_CHECKOUT_*_URL` is empty in the build that is deployed. Set it and redeploy. |
| Ads never appear | `NEXT_PUBLIC_ADSENSE_CLIENT` or the slot is empty, a pass is active, or an ad blocker is on. |
| Canonical URLs point at a preview URL | Set `NEXT_PUBLIC_SITE_URL` explicitly and redeploy. |

## 10. What is intentionally missing

- No server-side PDF processing, by design. Do not add an upload route without rewriting the privacy
  claims, the legal pages, and the security model.
- No user accounts or cloud sync. A pass is a key plus a signed token in `localStorage`, not an identity.
- No OCR, e-signature, form editing, or redaction. Shipping a half-working version of those would damage
  trust more than it would add revenue.
