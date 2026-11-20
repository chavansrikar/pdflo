import type { Metadata } from 'next';
import { ActivateForm } from '@/components/ActivateForm';
import { Badge } from '@/components/ui';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Activate your pass',
  description:
    'Activate a SheafPDF Day Pass, Batch Pack, or Studio Pack key on this browser. No account, no password, and no document data involved.',
  alternates: { canonical: '/activate' },
  robots: { index: false, follow: true },
};

export default function ActivatePage() {
  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-12 sm:pt-16">
      <div className="mx-auto max-w-2xl">
        <Badge tone="outline">Already a customer?</Badge>
        <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          Turn on your pass. Keep your files to yourself.
        </h1>
        <p className="mt-5 text-[17px] leading-relaxed text-ink-muted">
          Activation is deliberately boring: one key, one check, no account. Your pass lives in this
          browser, and your documents are never involved.
        </p>

        <div className="mt-9">
          <ActivateForm />
        </div>

        <div className="mt-8 rounded-2xl border border-line bg-cream p-5 text-xs leading-relaxed text-ink-muted">
          <p>
            <strong className="font-medium text-ink">Troubleshooting:</strong> keys are not case-sensitive in
            most cases, but extra spaces are worth removing. If activation says the pass server is
            unavailable, wait a minute and try again — the Gumroad API occasionally rate-limits. If a key was
            refunded or charged back, Gumroad reports it as inactive and SheafPDF will not unlock.
          </p>
          <p className="mt-2">
            A Day Pass runs for 24 hours from purchase. Batch and Studio Pack tasks do not expire, and the
            remaining count is shown in the header and on this page.
          </p>
          <p className="mt-2">
            Privacy note: activation sends only the pass key and a random local device identifier to
            SheafPDF’s own endpoint, which forwards the key to Gumroad. No file names, document contents, or
            usage history are sent. See the{' '}
            <a href="/privacy" className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-2">
              privacy page
            </a>{' '}
            for the full detail.
          </p>
          <p className="mt-2">
            Need a human?{' '}
            <a
              href={`mailto:${site.contactEmail}`}
              className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-2"
            >
              {site.contactEmail}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
