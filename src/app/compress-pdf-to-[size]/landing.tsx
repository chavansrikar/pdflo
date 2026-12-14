import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/ui';
import { absoluteUrl, site } from '@/lib/site';

// Shared by the five static compress-to-size pages
// (src/app/compress-pdf-to-100kb, -200kb, -500kb, -1mb, -2mb).
// A single `compress-pdf-to-[size]` folder cannot parameterize these URLs:
// Next.js only treats a bracketed segment as dynamic when it is the whole
// segment (see getSegmentParam in next/dist/shared/lib/router/utils), so
// `compress-pdf-to-[size]` is a literal static segment with no params.

type CompressSizePreset = {
  /** URL segment, e.g. `200kb` in `/compress-pdf-to-200kb`. */
  size: string;
  /** Human label, e.g. `200KB` or `1MB`. */
  label: string;
  /** Target size in KB passed to the Compress tool as `?target=`. */
  kb: number;
  description: string;
  /** Guidance wording — limits set by portals/mail providers vary. */
  guidance: string;
  /** What commonly happens to quality when aiming for this size. */
  tradeoff: string;
  /** Size-specific prose so each landing page is not a find-and-replace. */
  detail: string;
};

export const PRESETS: CompressSizePreset[] = [
  {
    size: '100kb',
    label: '100KB',
    kb: 100,
    description:
      'Compress a PDF to 100KB in your browser — free, no upload, no account. Target-size mode steps quality down until the file fits, or reports the smallest possible result.',
    guidance:
      'Guidance only: some application forms and upload portals ask for a single file held to a very small cap. The page asking for your file sets the actual rule — check its stated limit before choosing a target.',
    tradeoff:
      'At 100KB the quality ladder may have to step down a long way on photo-heavy or many-page files, so small text and fine lines can soften or blur. A short, mostly-text document usually fits far more comfortably.',
    detail:
      'Choose 100KB when a form explicitly caps uploads at around this size. If the result is still larger than 100KB, forcing a pretend success helps nobody: PDFNest reports the smallest possible result instead, and removing pages or colour photos first often helps more than pushing quality lower.',
  },
  {
    size: '200kb',
    label: '200KB',
    kb: 200,
    description:
      'Compress a PDF to 200KB in your browser — free, no upload, no account. A preset target for modest email and portal limits, with an honest smallest-possible result if 200KB is out of reach.',
    guidance:
      'Guidance only: people often pick 200KB for email, school, or work gateways with modest attachment caps. Providers set very different limits — and some reject files by type or page count too — so confirm the recipient’s limit first.',
    tradeoff:
      '200KB is a middle ground: ordinary documents often stay readable on screen, but dense scans, detailed tables, and photos may lose sharpness as the ladder steps quality down. Text is rasterized at this target too.',
    detail:
      'A 200KB target suits a short document that must travel by email or a small upload box. Check the result on screen after downloading: if small print has gone soft, keep the original for reading and use the 200KB copy only for sending.',
  },
  {
    size: '500kb',
    label: '500KB',
    kb: 500,
    description:
      'Compress a PDF to 500KB in your browser — free, no upload, no account. Target-size mode starts at the best quality and steps down until the file fits 500KB, or reports the smallest possible.',
    guidance:
      'Guidance only: 500KB is a common pick for web uploads and share links where a few hundred KB is allowed. Every portal and mailbox sets its own cap, so treat this as a starting target, not a promise of acceptance.',
    tradeoff:
      'For a short text document, 500KB can keep pages crisp on screen. For a long, photo-heavy scan the ladder may still step down noticeably — page count and images matter as much as the target number.',
    detail:
      'Pick 500KB when 100–200KB would blur the document but the destination still wants a file well under a megabyte. It is the default balance many people reach for: small enough to upload easily, with more headroom to keep text legible.',
  },
  {
    size: '1mb',
    label: '1MB',
    kb: 1024,
    description:
      'Compress a PDF to 1MB in your browser — free, no upload, no account. Set a 1MB target and PDFNest steps quality down until the file fits, or honestly reports the smallest possible result.',
    guidance:
      'Guidance only: 1MB is a roomier target people choose for sharing when the recipient’s mail, chat, or web limit sits around a megabyte or a few MB. Limits vary widely by service, so confirm the cap that actually applies to you.',
    tradeoff:
      'With more headroom the ladder usually stops at a higher quality than the smaller targets. Even so, a many-page or image-heavy file can end up soft — and at 1MB the pages are still rebuilt as images, so text stops being selectable.',
    detail:
      'A 1MB target makes sense when a 500KB copy would blur too much but the original scan export is far larger than anyone needs to send. You keep more detail for reading while still sending a noticeably smaller file.',
  },
  {
    size: '2mb',
    label: '2MB',
    kb: 2048,
    description:
      'Compress a PDF to 2MB in your browser — free, no upload, no account. A generous target for a smaller sharing copy, processed locally with a smallest-possible report if 2MB cannot be reached.',
    guidance:
      'Guidance only: people pick 2MB when they want a materially smaller sharing copy while keeping as much detail as possible. It is archive-ish, not archival — the cap that matters is still the recipient’s, so check it.',
    tradeoff:
      'At 2MB quality is usually easier to preserve for short documents, because the ladder rarely has to step far down. Large scan exports may still need lower steps, and the raster trade-off applies at this size just as at smaller ones.',
    detail:
      'Treat a 2MB copy as a convenient sharing version, not your record copy: keep the original for searching and archiving, and use the PDF/A tool below when long-term archival compliance — not just size — is the goal.',
  },
];

export function getCompressSizePreset(size: string): CompressSizePreset | undefined {
  return PRESETS.find((preset) => preset.size === size);
}

export function compressSizeMetadata(preset: CompressSizePreset): Metadata {
  const title = `Compress PDF to ${preset.label} — Free, No Upload`;
  const path = `/compress-pdf-to-${preset.size}`;

  return {
    title,
    description: preset.description,
    keywords: [
      `compress pdf to ${preset.label.toLowerCase()}`,
      `compress pdf to ${preset.label}`,
      'compress pdf to target size',
      'reduce pdf file size',
      'pdf compressor no upload',
    ],
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      title: `${title} · ${site.name}`,
      description: preset.description,
      url: path,
      siteName: site.name,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} · ${site.name}`,
      description: preset.description,
    },
  };
}

export function CompressToSizeLanding({ preset }: { preset: CompressSizePreset }) {
  const path = `/compress-pdf-to-${preset.size}`;
  const targetLabel = `${preset.kb.toLocaleString()} KB`;
  const otherPresets = PRESETS.filter((item) => item.size !== preset.size);

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
          {
            '@type': 'ListItem',
            position: 2,
            name: `Compress PDF to ${preset.label}`,
            item: absoluteUrl(path),
          },
        ],
      },
      {
        '@type': 'WebPage',
        name: `Compress PDF to ${preset.label}`,
        description: preset.description,
        url: absoluteUrl(path),
        isPartOf: { '@type': 'WebSite', name: site.name, url: site.url },
      },
    ],
  };

  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-12 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="mx-auto max-w-3xl text-center">
        <Badge tone="mint">Target-size compression · runs in your browser</Badge>
        <h1 className="mt-4 font-display text-4xl leading-[1.05] tracking-tight text-ink sm:text-5xl">
          Compress PDF to {preset.label}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-muted">
          This page is a preset, not a different tool: it opens the Compress PDF tool with
          target-size mode already set to {preset.label} ({targetLabel}). Drop in your file in
          that tab and PDFNest steps quality down — starting from the best setting — until the
          file fits {preset.label}, or honestly reports the smallest possible result. Nothing is
          uploaded, and no account is needed.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <a
            href={`/tools/compress-pdf?target=${preset.kb}`}
            className="inline-flex h-12 select-none items-center justify-center gap-2 rounded-xl bg-ink px-6 text-base font-medium text-cream shadow-sm transition-colors hover:bg-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            Compress to {preset.label}
          </a>
          <Link
            href="/tools/compress-pdf"
            className="inline-flex h-12 select-none items-center justify-center gap-2 rounded-xl border border-line bg-white px-6 text-base font-medium text-ink transition-colors hover:border-ink/25 hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            Open Compress PDF without a preset
          </Link>
        </div>
      </div>

      <section className="mx-auto mt-16 max-w-3xl" aria-labelledby="when-this-size">
        <h2 id="when-this-size" className="font-display text-3xl tracking-tight text-ink">
          When {preset.label} makes sense
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">{preset.detail}</p>
      </section>

      <section className="mx-auto mt-12 max-w-3xl" aria-labelledby="tradeoffs">
        <h2 id="tradeoffs" className="font-display text-3xl tracking-tight text-ink">
          The {preset.label} trade-off, honestly
        </h2>
        <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-white shadow-sm">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <caption className="sr-only">
              Trade-offs of compressing a PDF to a target size of {preset.label} (
              {targetLabel})
            </caption>
            <tbody>
              <tr className="border-b border-line/80">
                <th scope="row" className="w-44 px-5 py-4 align-top font-medium text-ink">
                  Target
                </th>
                <td className="px-5 py-4 leading-relaxed text-ink-muted">
                  {preset.label} ({targetLabel}) — a target PDFNest tries to reach, not a
                  guaranteed output size.
                </td>
              </tr>
              <tr className="border-b border-line/80">
                <th scope="row" className="px-5 py-4 align-top font-medium text-ink">
                  Commonly chosen for
                </th>
                <td className="px-5 py-4 leading-relaxed text-ink-muted">{preset.guidance}</td>
              </tr>
              <tr className="border-b border-line/80">
                <th scope="row" className="px-5 py-4 align-top font-medium text-ink">
                  Quality to expect
                </th>
                <td className="px-5 py-4 leading-relaxed text-ink-muted">{preset.tradeoff}</td>
              </tr>
              <tr>
                <th scope="row" className="px-5 py-4 align-top font-medium text-ink">
                  If the target is out of reach
                </th>
                <td className="px-5 py-4 leading-relaxed text-ink-muted">
                  If the file is still larger than {preset.label}, PDFNest reports the smallest
                  possible result — with the DPI and JPEG quality it ended at — instead of
                  pretending the target was met. Keep your original either way.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-3xl" aria-labelledby="limitations">
        <h2 id="limitations" className="font-display text-3xl tracking-tight text-ink">
          Limitations of target-size compression
        </h2>
        <ul className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink-muted">
          <li>
            <strong className="font-medium text-ink">It is lossy.</strong> Target mode rebuilds
            every page as a JPEG image, so text is no longer selectable, searchable, or copyable,
            and interactive elements such as form fields and links should not be relied on in the
            compressed copy.
          </li>
          <li>
            <strong className="font-medium text-ink">No size is guaranteed.</strong> Small
            targets on many-page or photo-heavy files may be unreachable. In that case you get
            the smallest possible result and a clear “target not met” note — the ladder never
            silently degrades past its lowest rung.
          </li>
          <li>
            <strong className="font-medium text-ink">Already-optimized PDFs may not shrink.</strong>{' '}
            If the rebuilt file is not smaller, PDFNest says so. Keep the original rather than
            swapping it for a rasterized copy.
          </li>
          <li>
            <strong className="font-medium text-ink">Keep the original as your record.</strong>{' '}
            Use the {preset.label} file for sending; keep the untouched original for reading,
            searching, and any later re-compression at a different target.
          </li>
        </ul>
      </section>

      <section className="mx-auto mt-12 max-w-3xl" aria-labelledby="related-tools">
        <h2 id="related-tools" className="font-display text-3xl tracking-tight text-ink">
          Related tools
        </h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Link
            href="/tools/compress-pdf"
            className="rounded-2xl border border-line bg-white p-5 shadow-sm transition-colors hover:border-ink/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
          >
            <span className="text-sm font-medium text-ink">Compress PDF</span>
            <span className="mt-1.5 block text-xs leading-relaxed text-ink-muted">
              Preset levels, lossless mode, or your own target — the tool this page presets.
            </span>
          </Link>
          <Link
            href="/tools/pdf-to-pdfa"
            className="rounded-2xl border border-line bg-white p-5 shadow-sm transition-colors hover:border-ink/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
          >
            <span className="text-sm font-medium text-ink">PDF to PDF/A</span>
            <span className="mt-1.5 block text-xs leading-relaxed text-ink-muted">
              For a long-term archive copy, where compliance matters more than the smallest size.
            </span>
          </Link>
          <Link
            href="/tools/repair-pdf"
            className="rounded-2xl border border-line bg-white p-5 shadow-sm transition-colors hover:border-ink/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
          >
            <span className="text-sm font-medium text-ink">Repair PDF</span>
            <span className="mt-1.5 block text-xs leading-relaxed text-ink-muted">
              If the file will not open at all, rebuild its structure before compressing it.
            </span>
          </Link>
        </div>

        <p className="mt-6 text-sm leading-relaxed text-ink-muted">
          Need a different target?{' '}
          {otherPresets.map((item, index) => (
            <span key={item.size}>
              <Link
                href={`/compress-pdf-to-${item.size}`}
                className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-4 hover:decoration-mint-500"
              >
                Compress to {item.label}
              </Link>
              {index < otherPresets.length - 1 ? ' · ' : ''}
            </span>
          ))}
          .
        </p>
      </section>
    </div>
  );
}
