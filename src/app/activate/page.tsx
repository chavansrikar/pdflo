import type { Metadata } from 'next';
import { ArrowRight, Check, KeyRound, Lock, Sparkles } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'No key needed',
  description:
    'sheaf - PDF Nest is completely free. There is no license key, activation, or account — open any tool and start working. Your files never leave your device.',
  alternates: { canonical: '/activate' },
};

export default function ActivatePage() {
  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-12 sm:pt-16">
      <div className="mx-auto max-w-2xl text-center">
        <Badge tone="mint">
          <KeyRound className="h-3 w-3" aria-hidden="true" />
          No key needed
        </Badge>
        <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          Nothing to activate. Everything is already on.
        </h1>
        <p className="mt-5 text-[17px] leading-relaxed text-ink-muted">
          There is no license key, no receipt to paste, and no plan to turn on. sheaf - PDF Nest is free for
          everyone, with every tool unlimited and ad-free. Pick a tool and drop in a file — that is the whole
          process.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button href="/tools" size="lg">
            Browse the tools
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button href="/pricing" size="lg" variant="outline">
            Why it’s free
          </Button>
        </div>
      </div>

      <div className="mx-auto mt-14 grid max-w-4xl gap-3 sm:grid-cols-3">
        {[
          {
            icon: Sparkles,
            title: 'Already unlocked',
            body: 'All tools are open from the moment the page loads. No counter, no sign-up, and no waiting.',
          },
          {
            icon: Lock,
            title: 'Private by default',
            body: 'Files are read and processed in your browser. Nothing is uploaded, so there is nothing to activate.',
          },
          {
            icon: Check,
            title: 'Free forever',
            body: 'No subscriptions and no one-time passes exist. New tools are free for everyone, too.',
          },
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <item.icon className="h-5 w-5 text-mint-700" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-ink">{item.title}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{item.body}</p>
          </div>
        ))}
      </div>

      <div className="mx-auto mt-10 max-w-4xl rounded-2xl border border-line bg-cream p-5 text-xs leading-relaxed text-ink-muted">
        <p>
          Older bookmarks to this page still work — it is now simply a short explanation instead of an
          activation form. If you are looking for a PDF job, the{' '}
          <a href="/tools" className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-2">
            tools directory
          </a>{' '}
          has categories, popular tools, and ready-made workflows with all {site.name} tools free.
        </p>
        <p className="mt-2">
          Questions?{' '}
          <a
            href={`mailto:${site.contactEmail}`}
            className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-2"
          >
            {site.contactEmail}
          </a>
        </p>
      </div>
    </div>
  );
}
