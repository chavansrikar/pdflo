# Launching Sheaf

This is a distribution plan, not a growth fantasy. A new PDF utility with no audience usually earns
**$0–$150 in its first month**, even with a good launch. The product is priced and built to be useful
regardless; revenue compounds only if you keep showing up in search results and communities where people
already have the problem.

The honest goal for the first 30 days is:

1. 100–500 real tool runs,
2. 20–50 activated Pro trials or purchases,
3. 5–20 paying customers,
4. a list of the three tools people actually use, so you can improve those instead of adding features.

## Positioning

**One sentence:** Sheaf is a PDF toolkit that runs entirely in your browser — merge, split, organize,
number, watermark, convert, and compress without uploading your files.

**Who it is for:** people who handle contracts, invoices, applications, scans, or client documents and do
not want them sitting on a random PDF website. Freelancers, small offices, students, privacy-conscious
professionals, and anyone on a locked-down work laptop.

**Why it wins:**

- The privacy claim is architectural, not a policy promise. There is no upload endpoint.
- No account, no email wall, no watermark on the output.
- A genuinely usable free plan: 3 tasks a day.
- Fast, focused tools instead of a bloated suite.
- A one-time lifetime option for people who hate subscriptions.

**What not to claim:** HIPAA, GDPR certification, "military-grade", "bank-level", "unhackable", "Adobe
killer", or that files are "deleted from our servers" (they never arrive). Claims like these invite
scrutiny the product cannot survive.

## Pricing

| Plan | Price | Notes |
| --- | --- | --- |
| Free | $0 | 3 tasks/day, all tools, no account. |
| Pro monthly | $8/month | Gumroad membership. Cancel anytime. |
| Pro lifetime | $29 launch price | Normally $59. One payment; 14-day refund. |

Why this structure:

- $29 is an impulse purchase for a professional tool and avoids the "another subscription" objection.
- The $59 compare-at price is real only if you intend to charge it later. Raise it after the launch
  cohort, and grandfather early customers. Do not fake a countdown.
- Monthly exists for people who prefer subscriptions and for future recurring revenue. It will be the
  minority at launch.
- Gumroad takes a per-sale fee plus processing. At $29, plan on roughly $3–$4 in fees; net is about $25.
  Forty lifetime sales is roughly $1,000 gross, not $1,000 profit.

Do not discount below $19 in the first month. A $9 lifetime price attracts refunds and anchor problems.

## Week 1: make the storefront real

- [ ] Gumroad monthly and lifetime products created, license keys enabled, checkout URLs set.
- [ ] Real purchase tested end-to-end with a 100%-off code; key activates Pro.
- [ ] Refund tested; the key stops working after Gumroad marks it refunded.
- [ ] Support email monitored; reply within one business day.
- [ ] Privacy and terms reviewed by a lawyer for your jurisdiction.
- [ ] Custom domain connected (optional but recommended).
- [ ] 3 screenshots and one 30–60 second demo GIF/video recorded at 1440px wide.
- [ ] OG image checked in a social preview debugger.
- [ ] Google Search Console verified; sitemap submitted.
- [ ] Free uptime monitor on `/api/health`.
- [ ] Ask 10 people who handle PDFs to complete one task without guidance. Watch where they hesitate.

## Launch day

Pick a Tuesday, Wednesday, or Thursday. Launch at 12:01am Pacific for Product Hunt; post Show HN and
Reddit later the same morning, spaced by at least an hour so you can reply thoughtfully.

### Product Hunt

- **Tagline:** PDF tools that never upload your files.
- **Description:** Merge, split, organize, number, watermark, convert, and compress PDFs in your browser.
  No uploads, no account, 3 free tasks a day.
- **First comment:** explain the architectural choice (pdf-lib + pdf.js, no upload route), the
  compression trade-off, the pricing, and ask which tool people want next. Include the free plan.
- Reply to every comment. Do not ask for upvotes, buy upvotes, or coordinate voting rings.

### Show HN

- **Title:** Show HN: Sheaf – PDF tools that run entirely in your browser
- **Body:** short, technical, and honest. Mention the client-side design, the limits, what is not built
  (OCR, signing), the free plan, and the lifetime price. Link the site, not a landing-page wrapper.
- Expect skepticism about the privacy claim. Answer with the architecture, not marketing copy.

### Reddit

Post only where self-promotion is allowed and read each community's rules first.

- r/SideProject: "I built a PDF toolkit that never uploads your files" — include what you learned.
- r/privacy: focus on the no-upload architecture and the lack of accounts; disclose that it is your
  product and that Pro exists.
- r/productivity or r/freelance: lead with the workflow ("merge client PDFs without uploading them"),
  not the price.
- r/InternetIsBeautiful: only if the site genuinely fits; many utility posts are removed.
- Do not cross-post the same text to ten subreddits in an hour. Answer questions; do not drop links and
  leave.

### Directories and communities

Free listings only: AlternativeTo, SaaSHub, Uneed, Tiny Startups, Indie Hackers products, MicroSaaS
directories, privacy tool lists that accept submissions. Skip paid "launch packages"; they rarely pay
back for a $29 product.

### Build in public

Post the demo GIF on X/LinkedIn/Bluesky with a concrete workflow, not a generic "excited to launch".
Example: "Merging 12 client PDFs used to mean uploading them to a random site. I built Sheaf so it happens
in the tab. Free, 3 tasks a day." Include one screenshot, the link, and a reply with the technical detail.

## Weeks 2–4: search and repetition

Launch traffic decays in 48–72 hours. Search traffic is the only channel that compounds for a utility.

The site already has one page per tool with FAQs and related links. Improve them based on real queries:

- "merge PDF without uploading"
- "split PDF offline"
- "add page numbers to PDF without Adobe"
- "watermark PDF free no upload"
- "JPG to PDF no email"
- "PDF to JPG 150 dpi"
- "compress scanned PDF on Chromebook"
- "PDF tools that work without internet"

Write comparison and how-to content only when you can make it genuinely better than the top results:
screenshots of the actual tool, honest limitations, and a clear answer above the fold. Add internal links
from each guide to the relevant tool page.

Other repeatable channels:

- Answer real questions in PDF, freelancing, and privacy communities. Link only when the tool is the
  answer; disclose that you built it.
- Offer a free team demo to one small law/accounting office per week. Do not claim compliance.
- Add Sheaf to your email signature and every relevant profile.
- Ask every paying customer which document workflow brought them in. Build the next tool for that, not
  for a feature list.

## Launch copy

### 30-second demo script

1. Open Merge, drag in two PDFs, reorder, download. Show the network panel with no upload request.
2. Open Organize, delete a page and rotate another, save.
3. Open Compress, show the "this file is already efficient" message, and explain the rasterizing
   trade-off. Honesty is the differentiator.

### Short description (directories)

> Sheaf is a private PDF toolkit that runs entirely in your browser. Merge, split, organize, number,
> watermark, convert, and compress PDFs without uploading them. No account, no file storage, 3 free tasks
> per day. Pro is $8/month or $29 lifetime at launch.

### Support macros

**"Activation says the license server is unavailable."**
> Thanks for the key. Gumroad's verification API occasionally rate-limits. Wait two minutes, then try
> once more on /activate. If it still fails, reply with the error text (not the key) and I will check the
> product configuration.

**"The compressed file is larger."**
> That can happen with text-heavy or vector PDFs. Sheaf rebuilds each page as a JPEG to shrink scans and
> photos; rebuilding clean vector pages usually makes them bigger. The result panel warns you when that
> happens. Keep the original for searchable text.

**"Can I get a refund?"**
> Yes — the lifetime license has a 14-day refund window. Reply with the Gumroad receipt email and I will
> process it. No interrogation.

**"Does this work with confidential client documents?"**
> The document never leaves your browser. There is no upload route in the application; processing uses
> your device's memory and CPU. The only network request during normal use is loading the page itself.
> Activation sends only the license key to verify it with Gumroad. That said, Sheaf is not certified
> HIPAA or SOC 2, so check your own obligations before using it for regulated data.

## Metrics to watch

Instrumented events (if analytics is enabled): `run_start`, `run_success`, `run_error`, plus tool slugs.
No file names or contents are sent.

| Metric | Why it matters | Early target |
| --- | --- | --- |
| Visits → first tool run | Is the value clear? | 40–60% |
| Run success rate | Is the product reliable? | 95%+ |
| Runs per visitor | Is it useful enough to reuse? | 1.5+ |
| Upgrade dialog views | Are people hitting the free limit? | 20–35% of active users |
| Checkout click → purchase | Is the price/checkout working? | 5–15% |
| Refund rate | Is the promise honest? | under 5% |

Do not optimize conversion before the success rate is solid. A refund is more expensive than a slow
checkout.

## Realistic revenue scenarios

| Month | Scenario | Lifetime sales | Monthly subscribers | Gross |
| --- | --- | --- | --- | --- |
| 1 | Quiet launch, no audience | 3–10 | 0–2 | $87–$306 |
| 2 | Search pages indexed, repeat posts | 8–20 | 2–5 | $248–$620 |
| 3 | One post or directory hits | 15–40 | 5–12 | $475–$1,256 |

These are gross, before Gumroad fees and before your time. Most launches land at the low end. If the
numbers are lower, the fix is distribution and a sharper niche, not a new feature.

## Post-launch roadmap

The expanded toolkit now includes OCR, form filling, visible signatures, redaction, PDF/A, and Office
conversion. Keep the honest limits visible, and have legal review the signature and redaction copy before
scaling paid traffic. Build only what customers ask for repeatedly:

1. Better compression for scans (the current rasterizer is honest but blunt).
2. Batch page numbering and watermarking across multiple files.
3. Higher-fidelity Office import: charts, SmartArt, exact theme fonts, and multi-column Word layouts.
4. Broader OCR language coverage and a PDF/A validation workflow.
5. A desktop wrapper only if offline use becomes a repeated request; the web app already works offline
   after load in many cases.

## Guardrails

- No fake reviews, fake scarcity, or astroturfing. They are easy to detect and impossible to unwind.
- Honor the 14-day refund without argument; the goodwill is worth more than $29.
- Keep the free plan useful. A crippled free tier kills word of mouth for a utility.
- Never add an upload route without changing the privacy page, terms, architecture, and claims together.
- Have the legal pages reviewed before scaling paid traffic. "It is just a PDF tool" is not legal advice.
