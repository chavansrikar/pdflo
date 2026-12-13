import Link from 'next/link';
import { FileQuestion } from 'lucide-react';
import { Button } from '@/components/ui';
import { POPULAR_TOOLS } from '@/lib/tools';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-content flex-col items-center px-5 py-24 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-mint-50 text-mint-700">
        <FileQuestion className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-mint-700">404</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight text-ink">This page is not in the nest.</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-muted">
        The link may be old, or the tool may have moved. Nothing is broken on your device.
      </p>
      <div className="mt-7 flex flex-col gap-2 sm:flex-row">
        <Button href="/tools" variant="secondary">
          Browse the tools
        </Button>
        <Button href="/" variant="outline">
          Back to home
        </Button>
      </div>
      <p className="mt-10 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
        Most-used tools
      </p>
      <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-ink-muted">
        {POPULAR_TOOLS.map((tool) => (
          <Link
            key={tool.slug}
            href={`/tools/${tool.slug}`}
            className="underline decoration-line underline-offset-4 hover:text-ink"
          >
            {tool.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
