import Link from 'next/link';
import { ArrowRight, ChevronDown, Lightbulb, Route } from 'lucide-react';
import { Button, Badge } from '@/components/ui';
import { getRelatedTools, type Tool } from '@/lib/tools';
import { getToolExtra } from '@/lib/tool-extras';
import { ToolIcon } from '@/components/ToolIcon';
import { FREE_DAILY_TASKS, PRICING } from '@/lib/pricing';

export function ToolGuide({ tool }: { tool: Tool }) {
  const related = getRelatedTools(tool);
  const extra = getToolExtra(tool.slug);

  return (
    <>
      <section className="mt-6 border-t border-line bg-cream/60">
        <div className="mx-auto max-w-content px-5 py-16">
          <div className="grid gap-12 lg:grid-cols-2">
            <div>
              <Badge tone="outline">The process</Badge>
              <h2 className="mt-3 font-display text-3xl tracking-tight text-ink">How it works</h2>
              <ol className="mt-7 space-y-6">
                {tool.steps.map((step, index) => (
                  <li key={step.title} id={`step-${index + 1}`} className="flex gap-4 scroll-mt-24">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-mint-200 bg-white font-display text-sm text-mint-700">
                      {index + 1}
                    </span>
                    <div>
                      <p className="font-medium text-ink">{step.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-ink-muted">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <Badge tone="outline">Good to know</Badge>
              <h2 className="mt-3 font-display text-3xl tracking-tight text-ink">Common questions</h2>
              <div className="mt-7 space-y-3">
                {tool.faqs.map((faq) => (
                  <details
                    key={faq.q}
                    className="group rounded-xl border border-line bg-white px-5 py-4 shadow-sm [&_summary::-webkit-details-marker]:hidden"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-ink">
                      {faq.q}
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-ink-muted">{faq.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>

          {extra ? (
            <div className="mt-14 grid gap-8 lg:grid-cols-2">
              <section aria-labelledby={`advanced-${tool.slug}`}>
                <div className="flex items-center gap-2 text-mint-700">
                  <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">
                    Advanced moves
                  </span>
                </div>
                <h2
                  id={`advanced-${tool.slug}`}
                  className="mt-2 font-display text-3xl tracking-tight text-ink"
                >
                  Get more from this tool
                </h2>
                <ul className="mt-6 space-y-3">
                  {extra.advanced.map((item) => (
                    <li key={item.title} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
                      <p className="text-sm font-medium text-ink">{item.title}</p>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{item.body}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby={`alternatives-${tool.slug}`}>
                <div className="flex items-center gap-2 text-ink-muted">
                  <Route className="h-4 w-4" aria-hidden="true" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">
                    Alternative routes
                  </span>
                </div>
                <h2
                  id={`alternatives-${tool.slug}`}
                  className="mt-2 font-display text-3xl tracking-tight text-ink"
                >
                  If this is not quite the job
                </h2>
                <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
                  {extra.alternatives.map((item) => {
                    const body = (
                      <>
                        <span className="flex items-center justify-between gap-2 text-sm font-medium text-ink">
                          {item.name}
                          {item.href ? (
                            <ArrowRight
                              className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                              aria-hidden="true"
                            />
                          ) : (
                            <span className="rounded-full border border-line px-2 py-0.5 text-[9px] uppercase tracking-[0.08em] text-ink-muted">
                              elsewhere
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">
                          {item.note}
                        </span>
                      </>
                    );
                    return (
                      <li key={item.name}>
                        {item.href ? (
                          <Link
                            href={item.href}
                            className="block px-4 py-3.5 transition-colors hover:bg-mint-50/50"
                          >
                            {body}
                          </Link>
                        ) : (
                          <div className="px-4 py-3.5">{body}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
                  PDFNest does not upload your file to any of these routes. External tools have their own
                  privacy terms — read them before sending anything sensitive.
                </p>
              </section>
            </div>
          ) : null}

          <div className="mt-14 flex flex-col gap-5 rounded-3xl bg-ink p-7 text-cream sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mint-300">
                PDFNest plans
              </p>
              <h2 className="mt-2 font-display text-3xl leading-tight tracking-tight text-cream">
                For the days when {FREE_DAILY_TASKS} free tasks is not enough.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-cream/65">
                Pro is ${PRICING.proMonthly}/month or ${PRICING.proYearly}/year ($
                {PRICING.proYearlyMonthly}/month) for unlimited tasks and no ads. Prefer to pay once? A $
                {PRICING.day} Day Pass for one urgent job, ${PRICING.batch} for {PRICING.batchTasks}{' '}
                tasks, or ${PRICING.studio} for {PRICING.studioTasks.toLocaleString()}. No ads on any paid
                plan. {PRICING.refundDays}-day refund.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
              <Button href="/pricing" variant="secondary">
                See plans
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button href="/activate" variant="onDark">
                Activate a key
              </Button>
            </div>
          </div>

          {related.length ? (
            <div className="mt-14">
              <h2 className="font-display text-2xl tracking-tight text-ink">Related tools</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((item) => (
                  <Link
                    key={item.slug}
                    href={`/tools/${item.slug}`}
                    className="group flex items-start gap-3 rounded-2xl border border-line bg-white p-4 transition-colors hover:border-mint-300 hover:bg-mint-50/40"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mint-50 text-mint-700">
                      <ToolIcon name={item.icon} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 font-medium text-ink">
                        {item.name}
                        <ArrowRight
                          className="h-3.5 w-3.5 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-mint-600"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="mt-0.5 block line-clamp-2 text-xs leading-relaxed text-ink-muted">
                        {item.blurb}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}
