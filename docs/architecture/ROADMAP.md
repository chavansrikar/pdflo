# PDFNest roadmap — next 10 features (2027)

**Status:** research draft, 14 Dec 2026. Doc-only; no code commitments.
**Scope:** `/home/srikar/projects/sheaf` — 69 catalogue tools, local-first invariant
(no upload endpoint, no accounts/paywalls; see `docs/architecture/BLUEPRINT.md`,
`docs/research/competitors.md`). Effort: S ≤1 wk, M 2–4 wk, L 5–8 wk+ (1 dev).
All metrics below must be document-blind aggregates (run/success/size-bucket counts);
never log filenames, text, or content.

## 0. Baseline audit — already shipped (do not re-propose)

| Area | Shipped today | Source in repo |
| --- | --- | --- |
| Catalogue | 69 tools (28 convert, 17 edit, 13 organize, 7 optimize, 4 secure) | `src/lib/tools/entries/*.ts` |
| Compress to KB | PDF target-KB mode, floor **50 KB**, presets 100/200/500 KB + `/compress-pdf-to-[size]` landings; image resize target-KB, floor 10 KB | `src/components/tools/CompressTool.tsx:53`, `ResizeImageTool.tsx:51` |
| Split modes | pages / every-N / ranges / **by size** / **halves**, in one Split tool; by bookmarks is a separate tool | `src/components/tools/SplitTool.tsx:21` |
| Bates | single-file stamp (prefix/digits/corner), manual continuation across files | `src/components/tools/BatesTool.tsx:158` |
| Ebooks/etc. | PDF→EPUB, PDF→Markdown/HTML, deskew, invert, create-fillable-form, OCR-searchable, clean-strips-annotations | catalogue entries |
| Platform | PWA manifest (standalone, **no `share_target`**); pdf.js + tesseract workers only; OPFS/WASM named as future seam | `src/app/manifest.ts`, `BLUEPRINT.md:21` |

**Key finding:** `src/lib/pdf/split-text.ts` + `SplitByTextTool.tsx` + tests exist but have
**no catalogue slug and no registry entry** — an orphaned, nearly-free ship (Rank 1).

## 1. What competitors added (2026 audit, direct fetch)

| Competitor | New / notable | PDFNest read |
| --- | --- | --- |
| iLovePDF [S1] | "New!" PDF Forms (auto-detect fields), AI Summarizer, AI Translate, PDF→Markdown, custom Workflows | Forms already shipped; AI = reject (§3); workflows = local recipes only |
| Smallpdf [S2][S3] | AI PDF / Chat / Summarizer / Translator / Question Generator; Accessible-PDF guide push; scanner | AI = reject; accessibility demand is real (EAA, §4) |
| Sejda [S4–S7] | Split **by text**, by size (KB/MB), by bookmarks, down-the-middle; Rename-by-text; Bates multi-file; Workflows "New!" | Split-by-text/size/halves mostly shipped or orphaned; rename/Bates-multi = Ranks 1, 4 |
| PDF24 [S8–S10] | Overlay PDF (letterhead), Web-optimize/linearize, Webpage→PDF (server fetch, deletes ≤1 h) | Overlay = Rank 5; linearize/webpage-fetch = defer/reject (§3) |
| Stirling-PDF [S11] | 50+ tools, no-code automation, REST API, SSO/enterprise (open-core server) | Model rejected for PDFNest; proves demand for chains — local-only answer in Wave 2 |

Real-world jobs behind the ranks: Indian exam/govt portals cap photo/signature/document
uploads in the tens-to-hundreds of KB (exact cap varies by notification — PDFNest already
publishes honest 100/200/500 KB guidance landings); accountants split monthly invoice/
statement PDFs per invoice; law firms produce Bates-stamped multi-file productions;
students/authors need reflowable ebooks and accessible PDFs (EAA in force Jun 2025 [S3][S12]).

## 2. Ranked next 10

| # | Feature | Demand evidence | Effort | Local-first fit | SEO value | Acceptance metric (30 d post-ship) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Ship Split by text** (+ v1.1 regex capture→filename, e.g. invoice no.) | Sejda split-by-text [S4]; invoice/statement packs are a daily accounting job | S (engine+UI+tests exist, unwired) | Perfect — pdf.js text extract + pdf-lib copy | High: "split pdf by text / by invoice" | ≥5% of split runs use text mode; ZIP (multi-file) share reported; zero dropped-page bug reports |
| 2 | **Exam-upload KB pack**: PDF floor 50→10 KB, sub-50 KB presets, per-type guidance (photo/signature/document), honest "smallest possible" | PDF floor (50 KB) still above tiny signature caps; portal caps vary by notification [S13]; Sejda by-size accepts KB/MB [S5] | S–M | Perfect — extends existing quality ladder | Very high (IN intent: SSC/bank/railway forms) | ≥10% of compress runs target <100 KB; target-met rate ≥90% on ≤10-page docs; no fake-success reports |
| 3 | **Passport/ID photo maker**: crop templates (51×51 mm, 35×45 mm), 300 dpi JPG + print-sheet PDF, exact-KB export via existing resize engine | Universal exam/visa/passport job; complaints are size/crop rejection, not editing | M | Perfect — canvas crop, manual bg guidance only (no AI) | Very high ("passport photo size kb") | Runs & sheet-download rate; ≥80% exports land in chosen KB band; crop-abandon rate tracked |
| 4 | **Bates 2.0**: multi-file queue (continuous sequence + per-file counter), CSV/TXT production log (file → Bates range) | Sejda: "stamp multiple files at once" with separate file/Bates counters [S6]; today PDFNest is 1-file-at-a-time | S–M (`batch.ts` exists) | Perfect | Medium (niche legal, low competition, high intent) | ≥25% of Bates runs multi-file; log-download rate ≥50% of multi-file runs |
| 5 | **Overlay PDF** (letterhead/underlay page, order + opacity) | PDF24 overlay with company-letterhead testimonial [S8]; watermark ≠ letterhead | S (stamp engine exists) | Perfect — pdf-lib embed | Medium ("overlay pdf", "add letterhead") | Runs vs. watermark tool ratio; repeat-use (same browser, aggregate) ≥15% |
| 6 | **Accessibility checker (report-first)** → fix-lite: title/language set, alt-text prompt, OCR-first for untagged scans. **Not** certified PDF/UA | Smallpdf: EAA Jun 2025; "<20% of PDFs meet even basic criteria" [S3]; Directive 2019/882 [S12] | M (report) → L (fixes) | Perfect (pdf.js/pdf-lib audit) | Medium-high ("check pdf accessibility") | Audits run/week; % users applying ≥1 fix; zero "PDF/UA certified" claims in copy review |
| 7 | **EPUB→PDF** + ebook polish (bookmark→chapter map in existing PDF→EPUB) | PDF→EPUB shipped; reverse missing; Smallpdf lists EPUB→PDF [S2] | M | Perfect | Medium ("epub to pdf") | Runs ≥3% of PDF→EPUB runs within 90 d; failure rate <2% on text EPUBs |
| 8 | **Web Worker engine**: move compress/render/OCR loops off main thread, progress + cancel | MDN: workers keep UI unblocked for "laborious processing" [S14]; today only pdf.js/tesseract run in workers (BLUEPRINT) | L | Perfect — same code, new seam | Indirect (success on large files, INP) | p95 task time on 100-page fixture ↓ ≥30%; long-task count ↓; crash/freeze reports ↓ |
| 9 | **WASM compress-kernel spike** (benchmark-gated): palette/JPEG kernels behind Rank-8 worker seam. Candidates: krilla ecosystem [S15], imagequant [S16] — see license risk §5 | Squoosh proves in-browser imagequant-class kernels [S17]; krilla 0.8.2 active (crates.io, verified) | M spike / L ship | Perfect if shipped client-side | None directly; enables Rank 2 quality | **Gate:** ≥30% smaller at equal quality *or* ≥2× faster on fixture corpus, bundle within budget — else drop |
| 10 | **Save/share platform pack**: `share_target` in manifest + File System Access save/dir pickers (progressive); OPFS staging only behind worker seam for >100 MB files | MDN share_target [S18], File System/OPFS [S19][S20]; mobile share-in is the IN photo workflow | S (share) / M (FS Access) | Perfect (user-granted handles only) | None; install/share acquisition | Share-intent opens/week; save-picker success on Chromium; Safari fallback unchanged |

*Platform notes:* krilla is a PDF **creation** library (built on typst's pdf-writer) — it does
not edit/merge existing PDFs, so its realistic PDFNest use is Markdown/HTML/Text→PDF and
future tagged output, not a pdf-lib replacement [S15]. OPFS sync access is worker-only and
Chromium-first; treat as progressive enhancement, never a requirement [S19].

## 3. Explicit reject list

| Rejected | Why competitors do it | Decision |
| --- | --- | --- |
| Cloud AI (summarize/chat/translate/question-gen) [S1][S2] | iLovePDF/Smallpdf "AI PDF" tiers | **Reject.** Requires upload or API keys; breaks no-upload invariant. Revisit only for a genuinely on-device extractive feature with honest naming |
| Server conversion, URL fetch-to-PDF, storage, accounts, eSign tracking, teams, developer API [S8][S11] | PDF24 server tools; Stirling automation/API | **Reject.** Architecture is static-only + `/api/health` |
| Certified claims: PDF/A-2b & PDF/UA validation, PAdES/qualified signatures, HIPAA/SOC 2/"government-grade" | Enterprise suites | **Reject as claims.** Ship honest "PDF/A-style" / checker-report language only (per README legal note) |
| AI passport-photo background removal | Photo-app upsell | **Reject.** Manual crop + guidance; avoids fake-compliance and model payloads |
| Linearize/fast-web-view optimizer [S9] | PDF24 web-optimize | **Defer.** Needs low-level xref rewrite pdf-lib doesn't offer; low demand vs. risk |
| Native desktop/mobile apps | iLovePDF desktop/mobile [S1] | **Reject for now.** PWA (Rank 10) first; store apps fork the privacy story |
| Ads, task limits, paywalls, watermarks | Every hosted rival [S4] | **Reject permanently** — core positioning |

## 4. Quarterly waves (2027)

| Wave | Ship | Rationale |
| --- | --- | --- |
| Q1 — Harvest | Ranks 1, 2, 4 (split-by-text, KB pack, Bates 2.0) | Mostly wiring existing engines; immediate SEO + legal/accounting jobs |
| Q2 — Daily jobs | Ranks 3, 5, 7 (photo maker, overlay, EPUB→PDF) + workflows-as-local-recipes *spike only* (no saved server chains) | Broader IN exam season + office reuse; stamp/resize engines reused |
| Q3 — Platform | Ranks 8, 10 (worker engine, then share/save/OPFS seam) | Workers unlock large-file reliability before any WASM swap |
| Q4 — Depth | Rank 6 fix-lite (if checker metrics pass), Rank 9 **only if spike gate passes** | Accessibility/WASM are the two L-effort, claim/license-sensitive items — earn them last |

## 5. Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Browser memory / tab OOM on 100 MB+ files | Silent failure on the exact files Ranks 2/8 target | Worker seam + OPFS staging (Rank 10); honest size caps; fixture-corpus tests |
| Safari/Firefox lack FS Access, OPFS-sync, reliable share_target | Feature gaps read as bugs | Progressive enhancement + `<a download>` fallback forever; feature-detect copy |
| **imagequant license**: Rust crate is GPL-3.0-or-later (crates.io metadata, verified) vs. this repo's MIT | License contamination if linked | Spike must include license review; prefer MIT/Apache alternatives (e.g. color_quant-class) or keep kernel out |
| Krilla scope mismatch (creation-only) | Wasted L effort replacing pdf-lib editing | Spike scoped to creation tools only; gate in Rank 9 |
| Overclaiming compliance (PDF/UA, Bates-as-legal-advice, portal acceptance) | Trust/legal exposure | Checker reports issues, never certifies; log is a manifest, not advice; KB guidance says "the portal's rule wins" |
| Portal KB caps drift per notification | Presets go stale | Date-stamp guidance, no portal names in URLs/titles as promises; keep custom-KB primary |
| WASM/engine bundle blows per-route JS budgets (`scripts/check-budgets.mjs`) | Perf/SEO regression | Dynamic-import in worker only; budget check is a release gate |
| SEO doorway risk on compress-to-size pages | Quality-rater penalty | Each landing needs unique, honest tradeoff prose (existing pattern) — no auto-generated variants |

## Sources (accessed 14 Dec 2026)

- [S1] iLovePDF — https://www.ilovepdf.com/ (AI Summarizer/Translate, PDF Forms, Workflows marked "New!")
- [S2] Smallpdf — https://smallpdf.com/ (AI PDF tools, EPUB→PDF in tool list)
- [S3] Smallpdf, Accessible PDFs guide — https://smallpdf.com/accessible-pdf (EAA Jun 2025; <20% basic-criteria stat)
- [S4] Sejda, Split by text — https://www.sejda.com/split-pdf-by-text
- [S5] Sejda, Split by size — https://www.sejda.com/split-pdf-by-size (KB/MB max-size input)
- [S6] Sejda, Bates numbering — https://www.sejda.com/bates-numbering-pdf (multi-file, file counter)
- [S7] Sejda — https://www.sejda.com/ and https://www.sejda.com/workflows (rename-by-text, workflows)
- [S8] PDF24, Overlay PDF — https://tools.pdf24.org/en/overlay-pdf
- [S9] PDF24, Web optimize — https://tools.pdf24.org/en/web-optimize-pdf (linearize)
- [S10] PDF24 — https://tools.pdf24.org/en/ (compare "without uploading", webpage-to-pdf)
- [S11] Stirling-PDF — https://github.com/Stirling-Tools/Stirling-PDF (50+ tools, automation, REST API, open-core)
- [S12] EUR-Lex, Directive (EU) 2019/882 (European Accessibility Act) — https://eur-lex.europa.eu/eli/dir/2019/882/oj
- [S13] Staff Selection Commission (portal context) — https://ssc.gov.in/ — exact KB caps are per-notification
- [S14] MDN, Web Workers API — https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API
- [S15] Krilla — https://github.com/LaurenzV/krilla and https://docs.rs/krilla/latest/krilla/ (crates.io: krilla 0.8.2, MIT OR Apache-2.0)
- [S16] libimagequant (Rust `imagequant`) — https://github.com/ImageOptim/libimagequant (crates.io: 4.4.1, GPL-3.0-or-later); https://pngquant.org/
- [S17] Squoosh — https://squoosh.app/ (in-browser codec/WASM precedent)
- [S18] MDN, manifest `share_target` — https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/share_target
- [S19] MDN, File System API / OPFS — https://developer.mozilla.org/en-US/docs/Web/API/File_System_API and https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system
- [S20] web.dev, Origin Private File System — https://web.dev/articles/origin-private-file-system

*Local evidence (same repo): `src/lib/pdf/split-text.ts`, `src/components/tools/SplitByTextTool.tsx`
(unregistered), `CompressTool.tsx:53`, `SplitTool.tsx:21`, `BatesTool.tsx:158`,
`src/app/manifest.ts`, `docs/architecture/BLUEPRINT.md:21`, `docs/research/competitors.md`.*

*Method note: web-search API returned HTTP 402 during research; all sources above were
fetched/verified directly (HTTP status + page content, crates.io API for versions/licenses).*
