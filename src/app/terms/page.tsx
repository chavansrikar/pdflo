import type { Metadata } from 'next';
import { ScrollText } from 'lucide-react';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Terms of service',
  description:
    'The terms for using PDFNest: a free, private, browser-based PDF toolkit with no accounts, payments, or uploads.',
  alternates: { canonical: '/terms' },
  openGraph: {
    type: 'website',
    title: 'Terms of service · PDFNest',
    description: 'The terms for using PDFNest: a free, private, browser-based PDF toolkit with no accounts, payments, or uploads.',
    url: '/terms',
    siteName: site.name,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Terms of service · PDFNest',
    description: 'The terms for using PDFNest: a free, private, browser-based PDF toolkit with no accounts, payments, or uploads.',
  },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-12 sm:pt-16">
      <div className="mx-auto max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">Legal</p>
        <h1 className="mt-3 flex items-center gap-3 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          <ScrollText className="h-10 w-10 text-mint-700" aria-hidden="true" />
          Terms of service.
        </h1>
        <p className="mt-4 text-sm text-ink-muted">Last updated: {site.lastUpdated}</p>

        <div className="prose-legal mt-10">
          <h2>1. Agreement</h2>
          <p>
            These terms govern your use of PDFNest, a free browser-based PDF toolkit available at{' '}
            <a href={site.url}>{site.url.replace(/^https?:\/\//, '')}</a>. By using the site, you agree to
            these terms. If you do not agree, do not use the service.
          </p>

          <h2>2. The service is free</h2>
          <p>
            Every tool is free, unlimited, and available to everyone. There are no subscriptions,
            one-time passes, trials, watermarks, page limits, daily task counters, license keys, or
            payment details. There is no account to create and no plan to activate.
          </p>
          <p>
            Processing happens entirely in your browser tab. There is no file-upload endpoint, no
            document database, and no queue. Your original files stay on your device, and downloaded
            results are ordinary files saved by your browser.
          </p>

          <h2>3. Your responsibilities</h2>
          <ul>
            <li>Use the tools only for documents you are allowed to process.</li>
            <li>Do not use the site for unlawful content or to infringe someone else’s rights.</li>
            <li>
              Do not try to disrupt the site, overload it with automated traffic, or reverse-engineer the
              hosting beyond what your browser normally does.
            </li>
          </ul>

          <h2>4. No warranties</h2>
          <p>
            The tools are provided “as is”. They run in a browser using open-source libraries, and
            results depend on your device, browser, and the source files. Some conversions — especially
            PDF to Word and Word to PDF — are text-first and do not preserve exact layouts, images, or
            fonts. Keep original copies of important documents.
          </p>
          <p>
            We do not guarantee uninterrupted availability or specific business outcomes, and we are not
            liable for decisions made using converted documents.
          </p>

          <h2>5. Limitation of liability</h2>
          <p>
            To the extent permitted by law, PDFNest and its operators are not liable for
            indirect, incidental, or consequential damages arising from use of the site. Because the
            service is free and your files never leave your device, there is no document data for us to
            lose, leak, or misuse.
          </p>

          <h2>6. Changes</h2>
          <p>
            We may update these terms or the toolkit. New tools will be free as well. Material changes
            will be reflected on this page with a new date.
          </p>

          <h2>7. Contact</h2>
          <p>
            Questions about these terms: <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
          </p>
        </div>
      </div>
    </div>
  );
}
