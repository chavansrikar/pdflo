import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description:
    'PDF files never leave your device on PDFNest. No accounts, no uploads, no ads, no document data — just local processing in your browser.',
  alternates: { canonical: '/privacy' },
  openGraph: {
    type: 'website',
    title: 'Privacy policy · PDFNest',
    description: 'PDF files never leave your device on PDFNest. No accounts, no uploads, no ads, no document data.',
    url: '/privacy',
    siteName: site.name,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Privacy policy · PDFNest',
    description: 'PDF files never leave your device on PDFNest. No accounts, no uploads, no ads, no document data.',
  },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-12 sm:pt-16">
      <div className="mx-auto max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">Legal</p>
        <h1 className="mt-3 flex items-center gap-3 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          <ShieldCheck className="h-10 w-10 text-mint-700" aria-hidden="true" />
          Privacy policy.
        </h1>
        <p className="mt-4 text-sm text-ink-muted">Last updated: {site.lastUpdated}</p>

        <div className="prose-legal mt-10">
          <h2>The short version</h2>
          <p>
            Your documents never leave your device. There is no upload endpoint, no account, no license
            key, no advertising network, and no document analytics. We cannot see your files because we
            never receive them.
          </p>

          <h2>What happens when you use a tool</h2>
          <p>
            The page and its processing code load from the site. When you choose a file, your browser
            reads it from disk with the standard File API. Libraries such as pdf-lib and pdf.js process
            it inside your tab, using your device’s memory and CPU. The result is saved straight back to
            your device. Closing the tab discards the in-memory copy; your original file is untouched.
          </p>
          <p>
            No file name, file content, or derived document data is sent to a server, stored in a
            database, or shared with a third party.
          </p>

          <h2>Information we may receive</h2>
          <p>
            We do not ask for an email address, name, or account details. If you contact us by email, we
            receive whatever you choose to send in that message so we can reply.
          </p>
          <p>
            Our hosting provider processes basic technical request data such as IP address, browser
            type, and requested pages, as needed to serve the site and keep it secure. This is ordinary
            web-server data and is not document content.
          </p>

          <h2>Analytics</h2>
          <p>
            The code can emit four aggregate events when analytics is configured: <code>run_start</code>,
            <code>run_success</code>, <code>run_error</code>, and <code>download</code>. Their only
            properties are the tool slug, the action name, and the output type — never a file name, file
            size, document content, hash, or personal detail. A <code>page_error</code> event carries only
            a server digest. Analytics is disabled unless a site owner configures it, and it is skipped
            when your browser sends a Do Not Track signal. No advertising or cross-site tracking scripts
            are loaded.
          </p>

          <h2>Cookies</h2>
          <p>
            The site does not set advertising or tracking cookies. Any cookies set by the hosting
            infrastructure are strictly necessary for delivery and security.
          </p>

          <h2>Your choices</h2>
          <p>
            You can use every tool without signing up, without providing an email address, and without
            enabling analytics in your browser. You can also block scripts with a browser extension if
            you prefer; the core tools still work in a modern browser.
          </p>

          <h2>Children</h2>
          <p>
            The site is a general-purpose utility and is not directed at children. It does not collect
            personal information from anyone.
          </p>

          <h2>Changes</h2>
          <p>
            If this policy changes, the new version will appear on this page with an updated date. The
            local-only promise — no uploads, no document data — is the principle we will not change
            quietly.
          </p>

          <h2>Contact</h2>
          <p>
            Questions about privacy: <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
          </p>
        </div>
      </div>
    </div>
  );
}
