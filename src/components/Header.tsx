'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { KeyRound, Menu, X } from 'lucide-react';
import { Logo } from './Logo';
import { useLicense } from './LicenseProvider';
import { Badge, Button } from './ui';

const NAV_LINKS = [
  { href: '/tools', label: 'Tools' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/#why-local', label: 'Why local' },
];

export function Header() {
  const { pro, ready } = useLicense();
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
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-4 px-5">
        <Link
          href="/"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
          aria-label="Sheaf home"
        >
          <Logo />
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md text-sm text-ink-soft transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {!ready ? (
            <span className="h-9 w-24 animate-pulse rounded-xl bg-line/60" aria-hidden="true" />
          ) : pro ? (
            <Link
              href="/activate"
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
              aria-label="Manage your Pro license"
            >
              <Badge tone="mint" className="px-3 py-1">
                <KeyRound className="h-3 w-3" aria-hidden="true" />
                Pro
              </Badge>
            </Link>
          ) : (
            <Button href="/pricing" size="sm">
              Get Pro
            </Button>
          )}
        </div>

        <button
          type="button"
          className="inline-grid h-10 w-10 place-items-center rounded-xl text-ink transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open ? (
        <div id="mobile-navigation" className="border-t border-line bg-paper px-5 pb-5 pt-2 md:hidden">
          <nav className="flex flex-col" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-3 text-[15px] text-ink-soft hover:bg-ink/5 hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/activate"
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-3 text-[15px] text-ink-soft hover:bg-ink/5 hover:text-ink"
            >
              Activate a license
            </Link>
          </nav>
          <div className="mt-3 border-t border-line pt-4">
            {pro ? (
              <Badge tone="mint" className="px-3 py-1">
                <KeyRound className="h-3 w-3" aria-hidden="true" />
                Pro unlocked
              </Badge>
            ) : (
              <Button href="/pricing" className="w-full" onClick={() => setOpen(false)}>
                Get Pro
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
