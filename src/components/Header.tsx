'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Logo } from './Logo';
import { Badge } from './ui';

const NAV_LINKS = [
  { href: '/tools', label: 'All tools' },
  { href: '/guides', label: 'Guides' },
  { href: '/tools/merge-pdf', label: 'Merge PDF' },
  { href: '/tools/compress-pdf', label: 'Compress PDF' },
  { href: '/tools', label: 'Convert tools' },
  { href: '/pricing', label: 'Always free' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-4 px-5">
        <Link
          href="/"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
          aria-label="PDFNest home"
        >
          <Logo />
        </Link>

        <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === '/tools'
                ? link.label === 'All tools' && pathname === '/tools'
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.label}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`-my-2 rounded-md py-3 text-sm transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 ${
                  active ? 'font-medium text-ink' : 'text-ink-soft'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            href="/pricing"
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
            aria-label="Learn why PDFNest is 100% free"
          >
            <Badge tone="mint" className="px-3 py-1">
              100% Free
            </Badge>
          </Link>
        </div>

        <button
          type="button"
          className="inline-grid h-11 w-11 min-h-[44px] min-w-[44px] place-items-center rounded-xl text-ink transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open ? (
        <div id="mobile-navigation" className="border-t border-line bg-paper px-5 pb-5 pt-2 lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-3 text-[15px] text-ink-soft hover:bg-ink/5 hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 border-t border-line pt-4">
            <Link
              href="/pricing"
              onClick={() => setOpen(false)}
              className="inline-flex items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
            >
              <Badge tone="mint" className="px-3 py-1">
                100% Free · no sign-up, no limits
              </Badge>
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
