import type { Metadata } from 'next';
import Link from 'next/link';
import { Lock, ShieldCheck } from 'lucide-react';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy',
  description:
    'How Sheaf handles privacy: PDFs never leave your device, there are no accounts, and the only customer data involved is an optional license key.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-12 sm:pt-16">
      <div className="mx-auto max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">Legal</p>
        <h1 className="mt-3 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          Privacy, without the fog.
        </h1>
        <p className="mt-4 text-sm text-ink-muted">Last updated: {site.lastUpdated}</p>

        <div className="mt-8 rounded-2xl border border-mint-200 bg-mint-50 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-mint-800">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <p className="text-xs font-semibold uppercase tracking-[0.14em]">The short version</p>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            Your documents never leave your device. Sheaf has no file-upload endpoint and no document
            storage. The only customer data we can receive is a license key if you choose to activate Pro,
            plus ordinary web-server logs from our hosting provider. There are no accounts, no tracking
            cookies, and no document analytics.
          </p>
        </div>

        <div className="prose-legal mt-10">
          <h2>1. Who we are</h2>
          <p>
            Sheaf (“Sheaf”, “we”, “us”) is an independent software product that provides browser-based PDF
            tools. This policy explains what happens when you use the website at{' '}
            <a href={site.url}>{site.url.replace(/^https?:\/\//, '')}</a> and the tools on it. You can reach
            us at <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
          </p>
          <p>
            Sheaf is designed so that the privacy answer is mostly structural rather than a promise. If the
            data is never collected, it cannot be misused.
          </p>

          <h2>2. What happens to your files</h2>
          <p>
            When you choose a file, your browser reads it from your device using the standard File API. The
            PDF or image is held in the memory of the browser tab while a tool processes it. Processing is
            performed by JavaScript libraries running on your device (pdf-lib and pdf.js). The result is
            created in memory and offered to you as a download. Nothing is transmitted to Sheaf.
          </p>
          <p>
            There is no upload route in the application. Document work happens entirely on your device, and
            the tools never send the file to a server. Closing the tab discards the in-memory copy; the
            browser may keep downloaded files on disk according to your own download settings.
          </p>
          <p>
            The Scan to PDF tool can use your camera, but only after you press “Start camera”. Camera frames
            are processed in this tab and are never uploaded or recorded. OCR downloads a public language
            model from the Tesseract CDN on first use; your document is not part of that request.
          </p>

          <h2>3. Information we do collect</h2>
          <h3>Hosting logs</h3>
          <p>
            The site is served by a hosting provider, which records standard request information for
            security, abuse prevention, and reliability: IP address, user agent, requested URL, timestamp,
            and response status. These logs do not contain your documents. They are retained according to
            the hosting provider’s standard retention period.
          </p>

          <h3>Browser storage</h3>
          <p>
            Sheaf uses <strong>localStorage</strong> in your browser for two things: a daily free-task
            counter, and a Pro license key if you activate one. This data stays on your device and is not
            transmitted to us by the tools. Clearing site data removes it. The usage counter resets daily in
            your local time.
          </p>

          <h3>License activation</h3>
          <p>
            If you activate Pro, your browser sends the license key to Sheaf’s server endpoint, which
            forwards it to Gumroad for verification. Gumroad returns whether the license is valid and, if
            available, the purchase email. Sheaf does not store that email in a database; it is kept in the
            browser’s local storage so the activation screen can show it. License verification requests may
            be rate-limited and may be logged briefly for abuse prevention.
          </p>

          <h3>Payments</h3>
          <p>
            Purchases are processed by Gumroad, which acts as the merchant of record. Your payment details
            are provided directly to Gumroad and are never seen or stored by Sheaf. Gumroad’s own privacy
            policy governs that processing. We receive purchase status and the email associated with the
            license only insofar as needed to support activation and customer service.
          </p>

          <h3>Optional analytics</h3>
          <p>
            If analytics is enabled in a deployment, Sheaf uses Umami — a cookieless, privacy-oriented
            analytics tool. It records aggregate events such as page views, the tool used, and whether a
            download happened. Event properties never include file names, document contents, license keys, or
            email addresses. When no analytics configuration is present, no analytics script is loaded at
            all.
          </p>

          <h2>4. What we do not collect</h2>
          <ul>
            <li>Document contents, page images, extracted text, or file names.</li>
            <li>Accounts, passwords, or social profiles — there are none.</li>
            <li>Advertising identifiers or cross-site tracking cookies.</li>
            <li>Precise location, contacts, or microphone data.</li>
            <li>Camera frames or images, except while you are actively using Scan to PDF.</li>
            <li>Your files, at any point, in any form.</li>
          </ul>

          <h2>5. Cookies</h2>
          <p>
            Sheaf itself sets no cookies. The Gumroad checkout is a separate hosted page and may set its own
            cookies under Gumroad’s policy. Your hosting provider may use strictly necessary technical
            measures to serve and protect the site.
          </p>

          <h2>6. Third parties</h2>
          <ul>
            <li>
              <strong>Hosting provider</strong> — serves the application and processes standard request
              logs.
            </li>
            <li>
              <strong>Gumroad</strong> — checkout, payment processing, receipts, and license verification.
              See Gumroad’s privacy policy for their practices.
            </li>
            <li>
              <strong>Umami (optional)</strong> — cookieless analytics, only when configured by the site
              operator.
            </li>
            <li>
              <strong>Tesseract language data (OCR only)</strong> — a public language model is downloaded
              from a CDN the first time you use OCR. The request contains the language name, not your
              document.
            </li>
          </ul>
          <p>
            We do not sell personal information. We do not share document data because we never have it.
          </p>

          <h2>7. Retention</h2>
          <p>
            Documents: not retained, because they are never received. License keys: retained in your
            browser’s local storage until you deactivate or clear site data. Support emails: retained only as
            long as needed to resolve the request. Hosting logs: retained by the hosting provider under its
            standard policy. There is no Sheaf customer database to delete.
          </p>

          <h2>8. Your rights</h2>
          <p>
            Depending on where you live, you may have rights to access, correct, delete, or restrict the use
            of personal data, and to object to processing. Because Sheaf does not maintain accounts or
            document records, we often hold no personal data about you beyond a support email or a license
            verification log. To make a request, email{' '}
            <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>. We will respond within the
            period required by applicable law, typically within 30 days.
          </p>
          <p>
            If you are in the European Economic Area or the United Kingdom, our legal bases for the limited
            processing described above are legitimate interests (security and reliability of the service)
            and performance of a contract (license verification and support). If you are in California, we do
            not sell or share personal information as those terms are defined by the CCPA/CPRA.
          </p>

          <h2>9. Security</h2>
          <p>
            The site is served over HTTPS. License verification happens server-side so that the Gumroad
            product identifier is not exposed to the browser. No system is perfectly secure, but the
            strongest security measure here is architectural: your documents stay on hardware you control.
          </p>

          <h2>10. Children</h2>
          <p>
            Sheaf is a general-purpose productivity tool and is not directed at children under 13 (or the
            equivalent minimum age in your jurisdiction). We do not knowingly collect personal information
            from children.
          </p>

          <h2>11. International processing</h2>
          <p>
            The hosting provider and Gumroad may process data in countries other than yours. Where required,
            they rely on appropriate safeguards for international transfers. The documents themselves are
            not transferred at all.
          </p>

          <h2>12. Changes to this policy</h2>
          <p>
            If this policy changes, the “last updated” date above will change and the revised policy will be
            posted on this page. Material changes affecting how license data is handled will be highlighted.
          </p>

          <h2>13. Contact</h2>
          <p>
            Questions, requests, or corrections: <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
            . We would rather answer a privacy question directly than have you guess.
          </p>

          <div className="mt-10 flex items-start gap-3 rounded-xl border border-line bg-cream p-4 not-prose">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-mint-700" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-ink-muted">
              This page is written to describe the product accurately, but it is not legal advice. The
              operator should have local counsel review it before commercial launch. See also the{' '}
              <Link href="/terms" className="font-medium text-mint-700 underline underline-offset-2">
                terms of service
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
