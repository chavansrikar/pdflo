# Launching sheaf - PDF Nest

This is a distribution plan for a free product. The goal is real usage and useful feedback, not a revenue
fantasy. Every tool is free forever — no plans, no passes, no checkout.

The honest goal for the first 30 days is:

1. 100–500 real tool runs,
2. 20–50 people returning to use a second tool,
3. a list of the three tools people actually use, so you can improve those instead of adding features.

## Positioning

**One sentence:** sheaf - PDF Nest is a PDF toolkit that runs entirely in your browser — merge, split,
organize, sign, clean, convert, and compress without uploading your files.

**Who it is for:** people who handle contracts, invoices, applications, scans, or client documents and do
not want them sitting on a random PDF website. Freelancers, small offices, students, privacy-conscious
professionals, and anyone on a locked-down work laptop.

**Why it wins:**

- The privacy claim is architectural, not a policy promise. There is no upload endpoint.
- No account, no email wall, no watermark on the output, and no payment of any kind.
- Every tool is free, unlimited, and ad-free — the whole 57-tool directory, not a trial slice.
- Fast, focused tools instead of a bloated suite.

**What not to claim:** HIPAA, GDPR certification, "military-grade", "bank-level", "unhackable", "Adobe
killer", or that files are "deleted from our servers" (they never arrive). Claims like these invite
scrutiny the product cannot survive.

## Why it is free

There is no server-side PDF processing to pay for: `pdf-lib` and `pdf.js` run in the browser tab, and a
static Next.js site on Vercel's free tier is enough to serve the app. No ads, accounts, or upload
storage means there is no data business hiding behind the tools. See
[docs/features/free-forever.md](docs/features/free-forever.md) and the competitor audit in
[docs/research/competitors.md](docs/research/competitors.md).

## Week 1: make the storefront real

- [ ] Real support email monitored; reply within one business day.
- [ ] Privacy and terms reviewed by a lawyer for your jurisdiction.
- [ ] Custom domain connected (`sheaf.aimldashers.design` is live).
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
  uploads, no account, and no limits — all 57 tools are free.
- **First comment:** explain the architectural choice (pdf-lib + pdf.js, no upload route), the
  compression trade-off, and ask which tool people want next. Be explicit that there are no paid tiers.
- Reply to every comment. Do not ask for upvotes, buy upvotes, or coordinate voting rings.

### Show HN

- **Title:** Show HN: sheaf - PDF Nest – PDF tools that run entirely in your browser
- **Body:** short, technical, and honest. Mention the client-side design, the limits, and that Office,
  HTML, and Markdown conversions are approximations. Be clear that certified PDF/A validation and
  cryptographic signatures are not built, and that the whole toolkit is free. Link the site, not a
  landing-page wrapper.
- Expect skepticism about the privacy claim. Answer with the architecture, not marketing copy.

### Reddit

Post only where self-promotion is allowed and read each community's rules first.

- r/SideProject: "I built a PDF toolkit that never uploads your files" — include what you learned.
- r/privacy: focus on the no-upload architecture and the lack of accounts; disclose that it is your
  product.
- r/productivity or r/freelance: lead with the workflow ("merge client PDFs without uploading them"),
  not a feature list.
- r/InternetIsBeautiful: only if the site genuinely fits; many utility posts are removed.
- Do not cross-post the same text to ten subreddits in an hour. Answer questions; do not drop links and
  leave.

### Directories and communities

Free listings only: AlternativeTo, SaaSHub, Uneed, Tiny Startups, Indie Hackers products, MicroSaaS
directories, and privacy tool lists that accept submissions. Skip paid "launch packages".

### Build in public

Post the demo GIF on X/LinkedIn/Bluesky with a concrete workflow, not a generic "excited to launch".
Example: "Merging 12 client PDFs used to mean uploading them to a random site. I built sheaf - PDF Nest so
it happens in the tab — free, private, and with no account." Include one screenshot, the link, and a reply
with the technical detail.

## Weeks 2–4: search and repetition

Launch traffic decays in 48–72 hours. Search traffic is the only channel that compounds for a utility.

The site already has one page per tool with FAQs, advanced moves, and related links. Improve them based on
real queries:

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
- Offer a free demo to one small law/accounting office per week. Do not claim compliance.
- Add the site to your email signature and every relevant profile.
- Ask people which document workflow brought them in. Build the next tool for that, not for a feature list.

## Launch copy

### 30-second demo script

1. Open Merge, drag in two PDFs, reorder, download. Show the network panel with no upload request.
2. Open Organize, delete a page and rotate another, save.
3. Open Compress, show the "this file is already efficient" message, and explain the rasterizing
   trade-off. Honesty is the differentiator.
4. Open the tools directory and show the sticky category pills, dense card grid, and workflows.

### Short description (directories)

> sheaf - PDF Nest is a private PDF toolkit that runs entirely in your browser. Merge, split, organize,
> sign, clean, convert, and compress PDFs without uploading them. No account, no file storage, no ads,
> and no limits — all 57 tools are free forever.

### Support macros

**"The compressed file is larger."**
> That can happen with text-heavy or vector PDFs. sheaf - PDF Nest rebuilds each page as a JPEG to shrink
> scans and photos; rebuilding clean vector pages usually makes them bigger. The result panel warns you
> when that happens. Keep the original for searchable text.

**"Does this work with confidential client documents?"**
> The document never leaves your browser. There is no upload route in the application; processing uses
> your device's memory and CPU. The only network request during normal use is loading the page itself.
> sheaf - PDF Nest is not certified HIPAA or SOC 2, so check your own obligations before using it for
> regulated data.

## Metrics to watch

Instrumented events (if analytics is enabled): `run_start`, `run_success`, `run_error`, plus tool slugs.
No file names or contents are sent.

| Metric | Why it matters | Early target |
| --- | --- | --- |
| Visits → first tool run | Is the value clear? | 40–60% |
| Run success rate | Is the product reliable? | 95%+ |
| Runs per visitor | Is it useful enough to reuse? | 1.5+ |
| Tool-directory search uses | Do people find what they need? | 10%+ of visits |
| Returning visitors | Does it earn a bookmark? | 15%+ |

Do not optimize any of these before success rate is solid.

## Post-launch roadmap

Build only what people ask for repeatedly:

1. Better compression for scans (the current rasterizer is honest but blunt).
2. Batch page numbering and watermarking across multiple files.
3. Compliance-grade extras — certified PDF/A validation and cryptographic signatures — carry real
   weight. Add them for a concrete use case, not as marketing checkboxes.
4. A desktop wrapper only if offline use becomes a repeated request; the web app already works offline
   after load in many cases.

## Guardrails

- No fake reviews, fake scarcity, or astroturfing. They are easy to detect and impossible to unwind.
- Keep every tool useful and unlimited. A crippled free tier kills word of mouth for a utility.
- Never add an upload route without changing the privacy page, terms, architecture, and claims together.
- Never add an ad script, checkout, or upgrade prompt to the product.
- Have the legal pages reviewed before scaling traffic. "It is just a PDF tool" is not legal advice.
