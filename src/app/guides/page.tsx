import type { Metadata } from 'next';
import Link from 'next/link';
import { GuidesBrowser } from '@/components/GuidesBrowser';
import { site } from '@/lib/site';
import { guidesJsonLd } from '@/lib/structured-data';
import { TOOLS } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'Guides & advanced methods',
  description: 'Step-by-step guides for every PDFNest tool, plus how the local page-copy, OCR, and compression logic works.',
  alternates: { canonical: '/guides' },
  openGraph: {
    type: 'website',
    title: 'Guides & advanced methods · PDFNest',
    description: 'Learn how to use every tool and how its local processing works.',
    url: '/guides',
    siteName: site.name,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Guides & advanced methods · PDFNest',
    description: 'Learn how to use every tool and how its local processing works.',
  },
};

export default function GuidesPage() {
  return (
    <div className="mx-auto max-w-content px-5 pb-16 pt-8 sm:pt-12">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">
          PDFNest guides
        </p>
        <h1 className="mt-3 font-display text-3xl tracking-tight text-ink sm:text-4xl">
          How to use the tools — and what happens underneath.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-[15px]">
          Pick a category to see short steps for each tool, read the advanced methods behind the
          processing, or check the privacy model.
        </p>
      </div>

      <div id="guides-browser" className="mx-auto mt-7 max-w-4xl scroll-mt-24">
        <GuidesBrowser />
      </div>

      <div className="mx-auto mt-8 max-w-4xl border-t border-line pt-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
          Every tool guide
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {TOOLS.map((tool) => (
            <li key={tool.slug}>
              <Link
                href={`/tools/${tool.slug}`}
                className="inline-flex min-h-[36px] items-center rounded-full border border-line bg-white px-3 text-xs text-ink-soft hover:border-mint-300 hover:text-mint-700"
              >
                {tool.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(guidesJsonLd()) }}
      />
    </div>
  );
}
