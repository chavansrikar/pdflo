import type { Metadata } from 'next';
import Link from 'next/link';
import { ScrollText } from 'lucide-react';
import { site } from '@/lib/site';
import { PRICING } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'Terms of service',
  description:
    'The terms for using PDFNest: free plan, Pro subscriptions, one-time passes, acceptable use, payments and refunds, warranties, and liability.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-12 sm:pt-16">
      <div className="mx-auto max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">Legal</p>
        <h1 className="mt-3 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          Terms of service.
        </h1>
        <p className="mt-4 text-sm text-ink-muted">Last updated: {site.lastUpdated}</p>

        <div className="prose-legal mt-10">
          <h2>1. Agreement</h2>
          <p>
            These terms govern your use of PDFNest, a browser-based PDF toolkit available at{' '}
            <a href={site.url}>{site.url.replace(/^https?:\/\//, '')}</a>. By using the site or purchasing a
            plan, you agree to these terms. If you do not agree, do not use the service.
          </p>
          <p>
            “You” means the person using PDFNest. “We”, “us”, and “PDFNest” mean the operator of the service.
          </p>

          <h2>2. What PDFNest does</h2>
          <p>
            PDFNest provides tools for merging, splitting, organizing, numbering, watermarking, converting, and
            compressing PDF and image files. Processing is performed locally in your browser. We do not
            receive, store, inspect, or transmit your files.
          </p>
          <p>
            You are responsible for keeping backups of your original files. Although the tools are designed
            not to modify originals, you should not rely on any software — including this one — as your only
            copy of important documents.
          </p>

          <h2>3. Free plan</h2>
          <p>
            The free plan allows up to ten completed tasks per day, tracked locally in your browser, and
            is supported by clearly marked ads on public pages. The limit resets at midnight in your local
            time and applies per browser profile. We may change the free allowance in future with reasonable
            notice on the site.
          </p>
          <p>
            The free plan is not a trial that expires. It is a genuine way to use the product within the
            stated limit.
          </p>

          <h2>4. Pro plans and passes</h2>
          <p>
            Pro Monthly is ${PRICING.proMonthly} per month and Pro Yearly is ${PRICING.proYearly} per year.
            Both grant unlimited tasks and remove ads while the subscription is active. Pro subscriptions
            renew automatically through Gumroad until cancelled. Cancelling stops future renewals; access
            continues until the end of the period already paid for.
          </p>
          <p>
            A Day Pass unlocks unlimited tasks for 24 hours from the time of purchase. A Batch Pack adds{' '}
            {PRICING.batchTasks} tasks, and a Studio Pack adds {PRICING.studioTasks.toLocaleString()} tasks;
            pack tasks do not expire. Passes remove ads and apply to every tool available at the time of use,
            including tools added later.
          </p>
          <p>
            A plan is a personal, non-transferable right for the individual who purchased it. You may
            activate the same key on the devices you personally work on, but you may not publish, resell,
            sublicense, or share the key publicly. Activation issues a signed token bound to each browser;
            clearing site data or moving to another browser may require re-activation with the same key.
          </p>
          <p>
            A plan does not grant ownership of the software, source code, brand, or content. It grants a
            limited, revocable right to use the service under these terms.
          </p>

          <h2>5. Payments and refunds</h2>
          <p>
            Purchases are processed by Gumroad, which is the merchant of record. Prices are shown in US
            dollars unless stated otherwise. Local taxes may be added by Gumroad according to your location.
          </p>
          <p>
            Pro Monthly is ${PRICING.proMonthly} per month and Pro Yearly is ${PRICING.proYearly} per year.
            Pro subscriptions renew automatically through Gumroad until cancelled. The Day Pass is{' '}
            ${PRICING.day}, the Batch Pack is ${PRICING.batch} for {PRICING.batchTasks} tasks, and the
            Studio Pack is ${PRICING.studio} for {PRICING.studioTasks.toLocaleString()} tasks. Passes are
            one-time payments with no recurring charge. PDFNest never sees or stores your card details.
          </p>
          <p>
            <strong>Refunds:</strong> if you are not satisfied, email{' '}
            <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a> within {PRICING.refundDays} days
            of purchase and we will refund the payment through Gumroad. We do not require a reason.
          </p>

          <h2>6. Acceptable use</h2>
          <p>You agree not to:</p>
          <ul>
            <li>Use PDFNest to process material you do not have the right to process.</li>
            <li>Attempt to disrupt, overload, or reverse-engineer the hosted service.</li>
            <li>Circumvent the free-plan limit through automated means or resale of access.</li>
            <li>Share a license key publicly or use PDFNest as part of a competing paid service without permission.</li>
            <li>Use the service in violation of applicable law.</li>
          </ul>
          <p>
            Because files are processed locally, you retain full responsibility for the content you process.
          </p>

          <h2>7. Intellectual property</h2>
          <p>
            You retain all rights to your documents and to the outputs you create. We claim no ownership over
            them. The PDFNest name, logo, site design, and original code are owned by the operator and may not
            be copied or reused without permission. Open-source dependencies remain subject to their own
            licenses.
          </p>

          <h2>8. Third-party services</h2>
          <p>
            PDFNest links to and relies on third-party services, including Gumroad for payments and the
            hosting provider for delivery. If ad units are enabled, Google AdSense may serve ads on public
            pages. Those services have their own terms and privacy policies. We are not responsible for their
            availability or conduct, though we choose providers carefully.
          </p>

          <h2>9. Availability and changes</h2>
          <p>
            We aim to keep PDFNest available, but the service is provided on an “as available” basis. We may
            change, suspend, or discontinue features, and may perform maintenance without prior notice.
            Because processing is local, a temporary outage of the website does not affect files you have
            already downloaded.
          </p>

          <h2>10. Disclaimer of warranties</h2>
          <p>
            To the maximum extent permitted by law, PDFNest is provided “as is” and “as available”, without
            warranties of any kind, express or implied, including merchantability, fitness for a particular
            purpose, and non-infringement. We do not warrant that output will be error-free, that a
            particular PDF feature will be preserved, or that the service will be uninterrupted.
          </p>
          <p>
            Some jurisdictions do not allow the exclusion of certain warranties, so parts of this section may
            not apply to you.
          </p>

          <h2>11. Limitation of liability</h2>
          <p>
            To the maximum extent permitted by law, we will not be liable for indirect, incidental, special,
            consequential, or punitive damages, or for loss of data, profits, revenue, or goodwill, arising
            from your use of PDFNest. Our total liability for any claim relating to the service will not exceed
            the greater of (a) the amount you paid us in the twelve months before the claim, or (b) USD 30.
          </p>
          <p>
            Nothing in these terms limits liability that cannot lawfully be limited.
          </p>

          <h2>12. Termination</h2>
          <p>
            You may stop using PDFNest at any time; no account needs to be closed. We may suspend access to the
            hosted service if these terms are materially violated. Because documents never reach us,
            termination does not involve deleting your files.
          </p>

          <h2>13. Governing law</h2>
          <p>
            These terms are governed by the laws of India, without regard to its conflict-of-law rules.
            Disputes will be subject to the exclusive jurisdiction of the courts located in India, unless
            mandatory consumer law in your country gives you a different forum. Before filing a claim, please
            contact us — most issues are easy to resolve by email.
          </p>

          <h2>14. Changes to these terms</h2>
          <p>
            We may update these terms from time to time. The “last updated” date will reflect the change, and
            material changes will be described on this page. Continued use after a change means you accept
            the revised terms.
          </p>

          <h2>15. Contact</h2>
          <p>
            Questions about these terms: <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
          </p>

          <div className="mt-10 flex items-start gap-3 rounded-xl border border-line bg-cream p-4 not-prose">
            <ScrollText className="mt-0.5 h-4 w-4 shrink-0 text-mint-700" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-ink-muted">
              This is a plain-language template that reflects how the product actually works, but it is not
              legal advice. Before commercial launch, have local counsel review it. See also the{' '}
              <Link href="/privacy" className="font-medium text-mint-700 underline underline-offset-2">
                privacy policy
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
