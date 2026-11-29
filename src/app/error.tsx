'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui';
import { track } from '@/lib/analytics';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Keep the report free of file names or document data. The digest is a
    // server-side reference, safe to log.
    console.error('PDFNest page error', error.digest ?? 'no-digest');
    track('page_error', { digest: error.digest ?? 'no-digest' });
  }, [error]);

  return (
    <div className="mx-auto flex max-w-content flex-col items-center px-5 py-24 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
        <TriangleAlert className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="mt-6 font-display text-4xl tracking-tight text-ink">Something went wrong.</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-muted">
        This was a page error, not a file problem. Your documents never left your device. Try again — if it
        keeps happening, email support with the time it occurred.
      </p>
      <div className="mt-7 flex flex-col gap-2 sm:flex-row">
        <Button type="button" onClick={reset} variant="secondary">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </Button>
        <Button href="/" variant="outline">
          Back to home
        </Button>
      </div>
      <p className="mt-5 text-xs text-ink-muted">
        Or{' '}
        <Link href="/tools" className="font-medium text-mint-700 underline underline-offset-4">
          open another tool
        </Link>
        .
      </p>
    </div>
  );
}
