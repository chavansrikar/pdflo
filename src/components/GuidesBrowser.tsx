'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { ToolIcon } from '@/components/ToolIcon';
import { Badge, Card } from '@/components/ui';
import { TOOLS_BY_CATEGORY, type ToolCategory } from '@/lib/tools';

type Tab = 'tools' | 'advanced' | 'privacy';

const ADVANCED = [
  {
    title: 'Page-copy merges',
    body: 'Merge, split, reverse, and interleave copy page objects with pdf-lib. Because nothing is re-encoded, text stays selectable and images keep their original resolution. Interactive forms, signatures, and outlines are the exception — they may not carry over.',
    tools: ['merge-pdf', 'reverse-pdf-pages', 'interleave-pdf-pages'],
  },
  {
    title: 'Blank-page detection',
    body: 'Each page is rendered at a small scale into an off-screen canvas. If every sampled pixel is near white, the page is flagged. This catches empty scans that have no text layer, which a text-only check would miss.',
    tools: ['remove-blank-pages'],
  },
  {
    title: 'Text editing in place',
    body: 'pdf.js extracts text lines with their baseline and width. Changed lines are covered with a white patch and retyped in Helvetica at the original position. Latin, unrotated pages work best; complex scripts may not.',
    tools: ['edit-pdf', 'pdf-to-text'],
  },
  {
    title: 'Local OCR',
    body: 'A page is rendered to a canvas and recognised by tesseract.js. The worker, core, and English model are served from this site, so recognition never needs a CDN and the page image never leaves the tab.',
    tools: ['make-pdf-searchable', 'edit-pdf'],
  },
  {
    title: 'Large-file pacing',
    body: 'Long conversions process one page at a time and yield to the browser between pages. pdf.js already parses in its own worker; cooperative yielding lets the progress bar, scroll, and buttons keep responding even on a 200-page document.',
    tools: ['compress-pdf', 'pdf-to-jpg'],
  },
  {
    title: 'Compression trade-off',
    body: 'Compress rebuilds each page as a JPEG. That is why image-heavy scans shrink dramatically while selectable text disappears. Keep the original if you need to search or copy text later, or OCR the compressed copy.',
    tools: ['compress-pdf', 'make-pdf-searchable'],
  },
];

export function GuidesBrowser() {
  const [tab, setTab] = useState<Tab>('tools');
  const [category, setCategory] = useState<ToolCategory>('organize');

  const tools = TOOLS_BY_CATEGORY.find((group) => group.category === category)?.tools ?? [];

  return (
    <Card className="p-4 sm:p-6" data-has-result={undefined}>
      <div
        className="flex flex-wrap gap-1 border-b border-line px-1 pt-1"
        role="tablist"
        aria-label="Guide sections"
        onKeyDown={(event) => {
          if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
          event.preventDefault();
          const tabs: Tab[] = ['tools', 'advanced', 'privacy'];
          const index = tabs.indexOf(tab);
          const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]!;
          setTab(next);
          document.getElementById(`guide-tab-${next}`)?.focus();
        }}
      >
        {(
          [
            { id: 'tools' as const, label: 'How to use' },
            { id: 'advanced' as const, label: 'Advanced methods' },
            { id: 'privacy' as const, label: 'Privacy model' },
          ]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            role="tab"
            id={`guide-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`guide-panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            className={`min-h-[44px] rounded-t-lg border-b-2 px-3 text-xs font-semibold transition-colors sm:text-sm ${
              tab === item.id
                ? 'border-mint-600 text-mint-800'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'tools' ? (
        <div id="guide-panel-tools" role="tabpanel" aria-labelledby="guide-tab-tools" className="pt-5">
          <div className="flex flex-wrap gap-2">
            {TOOLS_BY_CATEGORY.map((group) => (
              <button
                key={group.category}
                type="button"
                onClick={() => setCategory(group.category)}
                aria-pressed={category === group.category}
                className={`min-h-[44px] rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  category === group.category
                    ? 'border-ink bg-ink text-cream'
                    : 'border-line bg-white text-ink-soft hover:border-mint-400'
                }`}
              >
                {group.label}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-3">
            {tools.map((tool) => (
              <details key={tool.slug} className="group rounded-xl border border-line bg-white">
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 px-4 py-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mint-50 text-mint-700">
                    <ToolIcon name={tool.icon} className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">{tool.name}</span>
                    <span className="block truncate text-[11px] text-ink-muted">{tool.blurb}</span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-90"
                    aria-hidden="true"
                  />
                </summary>
                <div className="border-t border-line px-4 py-4">
                  <ol className="space-y-3">
                    {tool.steps.map((step, index) => (
                      <li key={step.title} className="flex gap-3">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-mint-100 text-[10px] font-bold text-mint-800">
                          {index + 1}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-ink">{step.title}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{step.body}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                  {tool.faqs.length ? (
                    <div className="mt-4 border-t border-line pt-3">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                        Good to know
                      </p>
                      <ul className="mt-2 space-y-2">
                        {tool.faqs.slice(0, 3).map((faq) => (
                          <li key={faq.q} className="text-xs leading-relaxed text-ink-soft">
                            <span className="font-semibold">{faq.q}</span> {faq.a}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <Link
                    href={`/tools/${tool.slug}`}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-mint-700 hover:underline"
                  >
                    Open {tool.name}
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </details>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'advanced' ? (
        <div id="guide-panel-advanced" role="tabpanel" aria-labelledby="guide-tab-advanced" className="grid gap-3 pt-5 md:grid-cols-2">
          {ADVANCED.map((item) => (
            <div key={item.title} className="rounded-xl border border-line bg-white p-4">
              <p className="text-sm font-semibold text-ink">{item.title}</p>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">{item.body}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.tools.map((slug) => (
                  <Link
                    key={slug}
                    href={`/tools/${slug}`}
                    className="inline-flex min-h-[36px] items-center rounded-full border border-line bg-cream px-2.5 text-[10px] font-medium text-mint-700 hover:border-mint-300"
                  >
                    {slug.replace(/-/g, ' ')}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'privacy' ? (
        <div id="guide-panel-privacy" role="tabpanel" aria-labelledby="guide-tab-privacy" className="space-y-4 pt-5">
          <div className="rounded-xl border border-mint-200 bg-mint-50/70 p-5">
            <h2 className="text-sm font-semibold text-ink">One rule: no upload endpoint</h2>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              Every tool reads your file from disk into this browser tab, processes it with pdf-lib,
              pdf.js, or tesseract.js, and saves the result back to disk. There is no server copy to
              delete because none is ever made.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Badge tone="mint" className="justify-center py-2">No accounts</Badge>
            <Badge tone="outline" className="justify-center py-2">No quotas</Badge>
            <Badge tone="neutral" className="justify-center py-2">No watermarks</Badge>
          </div>
          <p className="text-xs leading-relaxed text-ink-muted">
            The only network requests are for the page itself and its local assets (the pdf.js worker
            and the OCR model). Your document bytes are never part of a request.
          </p>
        </div>
      ) : null}
    </Card>
  );
}
