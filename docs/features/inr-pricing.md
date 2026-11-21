# India-friendly INR pricing display

**Branch:** `feature/inr-pricing`
**Status:** implemented
**Live:** <https://sheaf.aimldashers.design/pricing>

## Why this release exists

PDFNest is used on more than one domain, and a meaningful share of visitors are in India. A straight USD
conversion of the existing prices feels expensive there even though the product's costs are close to zero.
The request was simple: show rupees alongside dollars on every domain, set the India amounts lower than a
currency conversion, and keep the core toolkit completely free.

This release is a **display-only pricing change**. It does not touch checkout environment variables,
Gumroad product IDs, license verification, or the free-tier task counter. Every plan that was free stays
free, and every paid plan still checks out in USD through the existing Gumroad links.

## Prices

| Plan | USD (checkout) | India display price | Access |
| --- | --- | --- | --- |
| Free | $0 | **₹0 — free forever** | 10 tasks/day, every tool, small ads |
| Pro Monthly | $6/month | ₹499/month | Unlimited tasks, no ads |
| Pro Yearly | $36/year ($3/month effective) | ₹2,999/year (about ₹249/month effective) | Unlimited tasks, no ads, priority support |
| Day Pass | $2 | ₹149 | Unlimited tasks for 24 hours |
| Batch Pack | $6 | ₹499 | 100 tasks, no expiry |
| Studio Pack | $24 | ₹1,999 | 1,000 tasks, no expiry |

The India amounts are deliberately below a straight market conversion (for example ₹499/month for a
$6 plan) so the optional upgrades feel fair to local users. The free tier is
always shown as **₹0 — free forever** and stays the most prominent option: the free card keeps the same
position at the front of the grid and its rupee line uses the mint emphasis color.

## Implementation

`src/lib/pricing.ts` exports a single source of truth:

- `PRICING_INR` — numeric values for `free`, `proMonthly`, `proYearly`, `proYearlyMonthly`, `day`,
  `batch`, and `studio`, with a short comment explaining that they are India-friendly regional reference
  prices.
- `formatINR(amount)` — formats with `Intl.NumberFormat('en-IN')` so 2999 renders as `₹2,999`. The same
  helper runs in the server and client bundles, avoiding hydration drift.

`src/components/PricingPlans.tsx` adds one compact line beneath each USD price. Free reads
`₹0 · free forever, for everyone`; paid plans read `₹... · India price`, with Pro Yearly also showing the
`~₹249/mo` effective rate. Existing USD amounts and checkout button labels are untouched.

`src/app/pricing/page.tsx` carries the rupee prices into the hero badge and the sentence below the hero,
the meta description, a new FAQ answer (“Do you have India-friendly pricing?”), the “How the model works”
cards, the “How PDFNest makes money” section, and the market-comparison row. The FAQ states clearly that
Gumroad checkout is in USD and the rupee figures are a display reference, not a second billing currency.

`src/app/tools/page.tsx` shows `10 free tasks a day — ₹0 forever` in the free-tier summary and adds the
India Pro/pass prices to the “Need more than 10 tasks a day?” upgrade callout, so the free message is
consistent on the tools directory on every domain.

## Behavior and responsiveness

- The added lines use `text-[11px]`/`text-xs`, so they read as secondary information without competing
  with the large USD price. The free line is `font-semibold text-mint-700`; the featured Pro Yearly card
  uses `text-mint-300` for contrast on the dark background.
- Every card in the three-column grid gains the same single line. Because the cards are `flex flex-col`
  with a `flex-1` feature list, columns stay aligned on desktop and stack cleanly on mobile.
- No new network request, script, cookie, or locale detection is involved. The rupee text appears on the
  main domain and any other domain serving the same build.
- Structured data keeps its USD `Offer` entries because those reflect the actual checkout currency; the
  visible copy and meta description carry the INR reference prices.

## Files changed

| Area | Files |
| --- | --- |
| Pricing constants | `src/lib/pricing.ts` |
| Plan cards | `src/components/PricingPlans.tsx` |
| Pricing page copy and metadata | `src/app/pricing/page.tsx` |
| Tools directory free/upgrade copy | `src/app/tools/page.tsx` |
| Docs | `docs/features/inr-pricing.md`, `docs/README.md` |

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Manual checks:

1. `/pricing` shows `₹0`, `₹499`, `₹2,999`, `₹249`, `₹149`, `₹499`, and `₹1,999` in the plan grid.
2. The free card still says “free forever” and keeps its position as the first plan.
3. Checkout buttons still read the existing USD labels and use the same Gumroad URLs.
4. The new FAQ answer explains that checkout is USD and the free tier is ₹0 everywhere.
5. Desktop columns stay aligned; mobile cards stack with the INR line fully visible.
6. `/tools` shows `10 free tasks a day — ₹0 forever` and the India prices in the upgrade callout.
7. Live check: `curl -s -o /dev/null -w '%{http_code}' https://sheaf.aimldashers.design/pricing` returns 200
   and the HTML contains `₹0`, `₹499`, and `₹2,999`; the same check on `/tools` returns 200 and contains
   `₹0`.

## Limitations and next steps

- The rupee prices are reference amounts; Gumroad remains the billing currency. A true INR checkout would
  need regional Gumroad products and new env vars, which are intentionally out of scope here.
- Prices are static constants rather than a geo-detected currency switch. That keeps the build simple and
  deterministic, and it means the same INR line is visible on every domain.
- The team/seat quote on `/pricing` stays in USD because it is handled by email, not checkout.
