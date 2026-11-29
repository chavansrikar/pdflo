import Link from 'next/link';
import { ArrowUpRight, Lock, Mail, ShieldCheck, Users } from 'lucide-react';
import { Logo } from './Logo';
import { POPULAR_TOOLS, TOOLS } from '@/lib/tools';
import { site } from '@/lib/site';

const LEGAL_LINKS = [
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-line bg-cream">
      <div className="mx-auto max-w-content px-5 py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link
              href="/"
              className="inline-block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
              aria-label="PDFNest home"
            >
              <Logo />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-muted">
              Private PDF tools that run in your browser. Your files never touch a server — not even
              ours.
            </p>
            <div className="mt-5 flex items-center gap-2 text-xs text-ink-muted">
              <ShieldCheck className="h-4 w-4 text-mint-600" aria-hidden="true" />
              No uploads. No accounts. No nonsense.
            </div>
            <a
              href={site.communityUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-mint-200 bg-mint-50 px-3.5 py-1.5 text-xs font-semibold text-mint-800 transition-colors hover:border-mint-300 hover:bg-mint-100"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Join the AIML Dashers community
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Tools</p>
            <ul className="mt-4 space-y-2.5">
              {POPULAR_TOOLS.slice(0, 5).map((tool) => (
                <li key={tool.slug}>
                  <Link
                    href={`/tools/${tool.slug}`}
                    className="text-sm text-ink-soft transition-colors hover:text-mint-700"
                  >
                    {tool.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/tools" className="text-sm font-medium text-mint-700 hover:text-mint-800">
                  All {TOOLS.length} tools →
                </Link>
              </li>
              <li>
                <Link href="/guides" className="text-sm text-ink-soft transition-colors hover:text-mint-700">
                  Guides & advanced methods
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Company</p>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link href="/pricing" className="text-sm text-ink-soft transition-colors hover:text-mint-700">
                  Always free
                </Link>
              </li>
              <li>
                <Link href="/#why-local" className="text-sm text-ink-soft transition-colors hover:text-mint-700">
                  Why local processing
                </Link>
              </li>
              <li>
                <a
                  href={site.communityUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-mint-700"
                >
                  Community
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${site.contactEmail}`}
                  className="inline-flex items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-mint-700"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  Contact
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Legal</p>
            <ul className="mt-4 space-y-2.5">
              {LEGAL_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-ink-soft transition-colors hover:text-mint-700">
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href="/api/health"
                  className="text-sm text-ink-soft transition-colors hover:text-mint-700"
                  rel="nofollow"
                >
                  Service health
                </a>
              </li>
            </ul>
            <p className="mt-5 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-muted">
              <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
              Built with pdf-lib and pdf.js. Files are processed on your device.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {site.legalName}. PDF tools that stay on your device.</p>
          <p>
            Questions?{' '}
            <a href={`mailto:${site.contactEmail}`} className="underline decoration-line underline-offset-4 hover:text-ink">
              {site.contactEmail}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
