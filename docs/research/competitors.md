# Competitor audit: who else organizes files and documents

**Branch:** `feature/free-forever`
**Purpose:** understand the PDF-tool market before deciding what to build next.

PDF tools are a crowded category. Most IT and software companies that touch documents offer a PDF
utility of some kind: either a full editor, a converter suite, or a free web tool funded by ads and
uploads. The table below is a snapshot of the products people compare against sheaf - PDF Nest. Prices
and limits change often — treat them as directional, not contractual.

## Products doing similar work

| Company / product | What it does | Typical price or limit | What it requires |
| --- | --- | --- | --- |
| **iLovePDF** | Merge, split, compress, convert, sign, organize, watermark | Free tier with daily task limits and ads; Premium roughly €4–€7/month; one-time packs | Web uploads; account for premium |
| **Smallpdf** | Convert, compress, edit, sign, eSign | Free trial with limited tasks per day; Pro roughly $7–$12/month billed annually | Uploads; account for Pro |
| **Adobe Acrobat** | Full PDF editor, OCR, eSign, conversion | Acrobat Pro roughly $20+/month; free reader only | Desktop/web; Adobe account |
| **PDF24 Tools** | Browser and desktop utilities: merge, compress, convert, edit | Free, ad-supported; desktop tools free for personal use | Browser uploads or desktop app |
| **Sejda** | Merge, split, compress, edit, convert | Free tier limited to a few tasks per day and a file-size cap; web ~$8/month, desktop ~$6/month | Uploads; account for paid |
| **PDF.io / PDF2Go / PDF Candy** | Long-tail utility sites for merge, compress, convert | Free with ads and per-file limits; paid tiers remove limits | Uploads |
| **ILovePDF API / PDF.co / PDFRest** | Developer APIs for PDF automation | Metered API plans, usually per document or per 1,000 calls | API keys, server integration |
| **Microsoft Word / Google Docs** | Export documents to PDF | Included with existing office subscriptions | Existing office account |
| **Apple Preview / macOS, Linux print-to-PDF** | Basic merge, rotate, export | Free with the operating system | Local desktop only |
| **Nitro PDF / Foxit** | Desktop PDF editing and conversion | Paid perpetual licenses or subscriptions | Desktop install, account |
| **pdf-lib / pdf.js based open-source tools** | Local-in-browser utilities | Free and open source | Developer setup, no hosted UI |

## What the common pattern is

Nearly every hosted competitor follows the same playbook:

1. Ask the visitor to **upload** their document to a server.
2. Show **ads** or a **daily task limit** on the free tier.
3. Sell a **subscription, one-time pack, or per-document API call** to remove the limit.
4. Require an **account** to manage purchases and store files.

That model is reasonable for products with servers to pay for. It also means the file leaves the
device, a copy exists somewhere else, and "free" usually means "a few tasks per day".

## How sheaf - PDF Nest differs

- **Local-only:** all processing happens in the tab with `pdf-lib` and `pdf.js`. There is no upload
  endpoint, no document database, and no file storage.
- **Free forever:** all 55 tools are free, unlimited, and ad-free. No Pro tier, day passes, credit
  packs, checkout, license keys, or activation.
- **No account:** nothing to sign up for, nothing to log in to, no device binding.
- **No watermarks or limits:** output files are complete, with no page caps or daily counters.
- **Private by architecture:** with no file transfer, there is no copy of the document to leak, log, or
  retain. Closing the tab discards the working copy.
- **Fast by default:** no queue and no upload spinner. The file never travels anywhere.

## Positioning takeaway

Compete on **privacy and friction**, not on price alone. The honest line is not "cheaper than iLovePDF"
but "your file never leaves your device, and there is nothing to buy". The tools directory is designed
to feel as fast to scan as iLovePDF — sticky category pills, a dense card grid, clear icons, popular
tools, and ready-made workflows — while the product stays quiet about money.

## Where competitors still win

Be honest about the gaps when planning features:

- **Certified compliance work** — PDF/A validation, cryptographic signatures, and audit trails — plus
  server-side batch automation are still stronger in paid suites. Local OCR, redaction, and form filling
  are practical, not certified; PDF/A conversion is archival-style, and redaction permanently rasterizes
  marked pages.
- **Cloud storage, eSign compliance, and team workflows** are real paid needs for enterprises.
- **Developer APIs** and batch automation are a separate product from a consumer tool directory.

Those are future product decisions, not reasons to add paywalls to the existing free tools.
