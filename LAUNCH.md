# Launching PDFNest

This is a distribution plan, not a growth fantasy. A new PDF utility with no audience usually earns
**$0–$150 in its first month**, even with a good launch. The product is priced and built to be useful
regardless; revenue compounds only if you keep showing up in search results and communities where people
already have the problem.

The honest goal for the first 30 days is:

1. 100–500 real tool runs,
2. 20–50 pass activations or checkout attempts,
3. 5–20 paying customers,
4. a list of the three tools people actually use, so you can improve those instead of adding features.

## Positioning

**One sentence:** PDFNest is a PDF toolkit that runs entirely in your browser — merge, split, organize,
sign, clean, convert, and compress without uploading your files.

**Who it is for:** people who handle contracts, invoices, applications, scans, or client documents and do
not want them sitting on a random PDF website. Freelancers, small offices, students, privacy-conscious
professionals, and anyone on a locked-down work laptop.

**Why it wins:**

- The privacy claim is architectural, not a policy promise. There is no upload endpoint.
- No account, no email wall, no watermark on the output.
- A genuinely usable free plan: 10 tasks a day, supported by small clearly marked ads.
- Fast, focused tools instead of a bloated suite.
- Pro for regular users at $6/month or $36/year, plus one-time passes for people who hate
  subscriptions: $2 for a day, $6 for 100 tasks, $24 for 1,000.

**What not to claim:** HIPAA, GDPR certification, "military-grade", "bank-level", "unhackable", "Adobe
killer", or that files are "deleted from our servers" (they never arrive). Claims like these invite
scrutiny the product cannot survive.

## Pricing

| Plan | Price | Notes |
| --- | --- | --- |
| Free | $0 | 10 tasks/day, all tools, no account, small ads. |
| Pro Monthly | $6/month | Unlimited tasks, no ads, cancel anytime. |
| Pro Yearly | $36/year | About $3/month, unlimited tasks, no ads, priority support. |
| Day Pass | $2 | Unlimited tasks for 24 hours. No ads, no renewal. |
| Batch Pack | $6 | 100 tasks, no expiry, no ads. About 6¢ per task. |
| Studio Pack | $24 | 1,000 tasks, no expiry, no ads, priority support. About 2.4¢ per task. |

Why this structure:

- It follows the iLovePDF playbook: a free tier with ads, an optional subscription for regular users, and
  lower-pressure one-time options. A person with one urgent PDF job can pay $2 without thinking about
  next month's bill.
- Pro Yearly is the anchor for recurring use: $36/year is half the monthly price of iLovePDF Premium.
- The Batch Pack is the impulse buy: 100 tasks for $6 is large enough to cover a real project. The Studio
  Pack exists for freelancers and offices who batch work.
- Ads keep the free tier alive without punishing casual users. They are placed only on public pages and
  never inside the processing workspace.
- Gumroad takes a per-sale fee plus processing. At $6, plan on roughly $1 in fees; at $24, roughly $2–$3.
  Price accordingly rather than pretending fees do not exist.
- Do not discount below $4 for the Batch Pack in the first month. Deep discounts attract refunds and make
  the regular price look fake.

**Subscriptions are optional.** Pro Monthly and Pro Yearly sit beside the three one-time passes, so a
visitor can choose recurring or single-payment. Legacy lifetime products still work for customers who
bought them earlier.

## Week 1: make the storefront real

- [ ] Gumroad Day Pass, Batch Pack, and Studio Pack created, license keys enabled.
- [ ] Checkout URLs and product IDs set in Vercel.
- [ ] `LICENSE_SIGNING_PRIVATE_KEY` and `NEXT_PUBLIC_LICENSE_PUBLIC_KEY` generated and set.
- [ ] Real purchase tested end-to-end with a 100%-off code; key activates the right pass.
- [ ] Day Pass expiry tested with a backdated sale; Batch credits tested by running 3+ tasks.
- [ ] Refund tested; the key stops working after Gumroad marks it refunded.
- [ ] Ads verified: visible on free pages, hidden for pass holders, absent inside tools.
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
- **Description:** Merge, split, organize, sign, clean, convert, and compress PDFs in your browser. No
  uploads, no account, 10 free tasks a day. Need more? Pro from $3/month, or pay once from $2.
- **First comment:** explain the architectural choice (pdf-lib + pdf.js, no upload route), the
  compression trade-off, the optional Pro plans and one-time passes, and ask which tool people want next.
  Be explicit that the free plan does not require a subscription.
- Reply to every comment. Do not ask for upvotes, buy upvotes, or coordinate voting rings.

### Show HN

- **Title:** Show HN: PDFNest – PDF tools that run entirely in your browser
- **Body:** short, technical, and honest. Mention the client-side design, the limits, what is not built
  (OCR, redaction), the free plan, and the one-time passes. Link the site, not a landing-page wrapper.
- Expect skepticism about the privacy claim. Answer with the architecture, not marketing copy.

### Reddit

Post only where self-promotion is allowed and read each community's rules first.

- r/SideProject: "I built a PDF toolkit that never uploads your files" — include what you learned.
- r/privacy: focus on the no-upload architecture and the lack of accounts; disclose that it is your
  product and that passes exist.
- r/productivity or r/freelance: lead with the workflow ("merge client PDFs without uploading them"),
  not the price.
- r/InternetIsBeautiful: only if the site genuinely fits; many utility posts are removed.
- Do not cross-post the same text to ten subreddits in an hour. Answer questions; do not drop links and
  leave.

### Directories and communities

Free listings only: AlternativeTo, SaaSHub, Uneed, Tiny Startups, Indie Hackers products, MicroSaaS
directories, privacy tool lists that accept submissions. Skip paid "launch packages"; they rarely pay
back for a $6 product.

### Build in public

Post the demo GIF on X/LinkedIn/Bluesky with a concrete workflow, not a generic "excited to launch".
Example: "Merging 12 client PDFs used to mean uploading them to a random site. I built PDFNest so it
happens in the tab. Free, 10 tasks a day, Pro from $3/month, and a $2 day pass if you have a pile of
them." Include one
screenshot, the link, and a reply with the technical detail.

## Weeks 2–4: search and repetition

Launch traffic decays in 48–72 hours. Search traffic is the only channel that compounds for a utility.

The site already has one page per tool with FAQs, advanced moves, alternatives, and related links.
Improve them based on real queries:

- "merge PDF without uploading"
- "split PDF offline"
- "add page numbers to PDF without Adobe"
- "watermark PDF free no upload"
- "sign PDF without account"
- "clean PDF metadata"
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
- Add PDFNest to your email signature and every relevant profile.
- Ask every paying customer which document workflow brought them in. Build the next tool for that, not
  for a feature list.

## Launch copy

### 30-second demo script

1. Open Merge, drag in two PDFs, reorder, download. Show the network panel with no upload request.
2. Open Organize, delete a page and rotate another, save.
3. Open Compress, show the "this file is already efficient" message, and explain the rasterizing
   trade-off. Honesty is the differentiator.
4. Optional: open a pass and show that ads disappear and the task counter changes.

### Short description (directories)

> PDFNest is a private PDF toolkit that runs entirely in your browser. Merge, split, organize, sign,
> clean, convert, and compress PDFs without uploading them. No account, no file storage, 10 free tasks per
> day. Need more? Pro from $3/month, or a one-time $2 Day Pass / $6 pack of 100 tasks.

### Support macros

**"Activation says the activation server is unavailable."**
> Thanks for the key. Gumroad's verification API occasionally rate-limits. Wait two minutes, then try
> once more on /activate. If it still fails, reply with the error text (not the key) and I will check the
> product configuration.

**"My Day Pass says it expired immediately."**
> Day Passes run for 24 hours from the Gumroad purchase time, not from first use. If you bought it more
> than a day ago, that is expected. A Batch Pack gives you 100 tasks with no expiry if you need more time.

**"How do I know how many tasks I have left?"**
> The header and the activation page show your remaining pack tasks. Each completed output uses one task;
> failed runs are refunded automatically. Batch and Studio tasks do not expire.

**"The compressed file is larger."**
> That can happen with text-heavy or vector PDFs. PDFNest rebuilds each page as a JPEG to shrink scans and
> photos; rebuilding clean vector pages usually makes them bigger. The result panel warns you when that
> happens. Keep the original for searchable text.

**"Can I get a refund?"**
> Yes — passes have a 14-day refund window. Reply with the Gumroad receipt email and I will process it.
> No interrogation.

**"Does this work with confidential client documents?"**
> The document never leaves your browser. There is no upload route in the application; processing uses
> your device's memory and CPU. The only network request during normal use is loading the page itself.
> Activation sends only the license key and a random device ID to verify the key with Gumroad. That said,
> PDFNest is not certified HIPAA or SOC 2, so check your own obligations before using it for regulated
> data.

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
| Day Pass → Batch Pack upgrade | Does the short pass lead to a bigger pack? | 5–15% |

Do not optimize conversion before the success rate is solid. A refund is more expensive than a slow
checkout.

## Realistic revenue scenarios

| Month | Scenario | Day Passes | Batch Packs | Studio Packs | Gross |
| --- | --- | --- | --- | --- | --- |
| 1 | Quiet launch, no audience | 5–15 | 3–8 | 0–2 | $28–$126 |
| 2 | Search pages indexed, repeat posts | 10–30 | 8–20 | 1–4 | $92–$276 |
| 3 | One post or directory hits | 20–60 | 15–40 | 3–10 | $202–$600 |

These are gross, before Gumroad fees and before your time. Most launches land at the low end. If the
numbers are lower, the fix is distribution and a sharper niche, not a new feature.

## Post-launch roadmap

Build only what customers ask for repeatedly:

1. Better compression for scans (the current rasterizer is honest but blunt).
2. Batch page numbering and watermarking across multiple files.
3. OCR and redaction are separate products with real compliance weight. Do not bolt them on as marketing
   checkboxes.
4. A desktop wrapper only if offline use becomes a repeated request; the web app already works offline
   after load in many cases.

## Guardrails

- No fake reviews, fake scarcity, or astroturfing. They are easy to detect and impossible to unwind.
- Honor the 14-day refund without argument; the goodwill is worth more than a single sale.
- Keep the free plan useful. A crippled free tier kills word of mouth for a utility.
- Never add an upload route without changing the privacy page, terms, architecture, and claims together.
- Do not let ads become the product. If an ad placement makes the tool slower or less trustworthy, remove
  it.
- Have the legal pages reviewed before scaling paid traffic. "It is just a PDF tool" is not legal advice.
