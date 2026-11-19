'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, KeyRound, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useLicense } from './LicenseProvider';
import { Alert, Badge, Button, Card, Field, Input } from './ui';
import { PRICING } from '@/lib/pricing';
import { site } from '@/lib/site';

export function ActivateForm() {
  const { pro, email, ready, activate, deactivate } = useLicense();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setSuccess(null);
    setBusy(true);
    const result = await activate(key);
    setBusy(false);
    if (result.ok) {
      setKey('');
      setSuccess(result.message);
    } else {
      setError(result.message);
    }
  }

  if (!ready) {
    return (
      <Card className="p-6 sm:p-8">
        <div className="h-6 w-40 animate-pulse rounded-md bg-line/60" aria-hidden="true" />
        <div className="mt-4 h-11 w-full animate-pulse rounded-xl bg-line/40" aria-hidden="true" />
        <p className="sr-only">Checking this browser for a saved license…</p>
      </Card>
    );
  }

  if (pro) {
    return (
      <Card className="p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-mint-600 text-white">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <Badge tone="mint">Pro active</Badge>
            <h2 className="mt-2 font-display text-2xl tracking-tight text-ink">
              This browser is unlocked.
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              No daily task limit on any tool.{email ? ` License email: ${email}.` : ''} The license is
              stored locally in this browser; nothing about your documents is attached to it.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Button href="/tools" variant="secondary">
            Open the toolkit
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button href="/pricing" variant="outline">
            Compare plans
          </Button>
        </div>

        <div className="mt-7 border-t border-line pt-5">
          <p className="text-xs leading-relaxed text-ink-muted">
            Moving to another device? Paste the same key there. If you need to remove the license from this
            browser — for example on a shared computer — deactivate it below. You can reactivate later.
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Remove the Pro license from this browser? You can activate it again with the same key.')) {
                deactivate();
                setSuccess('License removed from this browser. The free daily limit now applies.');
              }
            }}
            className="mt-3 rounded-lg text-xs font-medium text-rose-600 underline decoration-rose-200 underline-offset-4 hover:decoration-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
          >
            Deactivate on this browser
          </button>
        </div>

        {success ? (
          <Alert tone="success" className="mt-4">
            {success}
          </Alert>
        ) : null}
      </Card>
    );
  }

  return (
    <Card className="p-6 sm:p-8">
      <div className="flex items-center gap-2 text-mint-700">
        <KeyRound className="h-4 w-4" aria-hidden="true" />
        <span className="text-xs font-semibold uppercase tracking-[0.14em]">License activation</span>
      </div>
      <h2 className="mt-2 font-display text-2xl tracking-tight text-ink">Paste the key from your receipt.</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        Gumroad emails a key after purchase. It looks like a block of letters and numbers. Activation makes
        one short request to verify the key with Gumroad, then stores it locally in this browser.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field
          label="License key"
          htmlFor="license-key"
          hint={
            process.env.NODE_ENV !== 'production'
              ? 'Development build: SHEAF-PRO-DEMO unlocks Pro without Gumroad.'
              : 'Find it in the receipt email from Gumroad. Subject line: “Your Gumroad purchase”.'
          }
        >
          <Input
            id="license-key"
            name="license-key"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="font-mono text-sm tracking-wide"
            required
            minLength={6}
            maxLength={256}
            disabled={busy}
          />
        </Field>

        {error ? <Alert tone="error">{error}</Alert> : null}
        {success ? <Alert tone="success">{success}</Alert> : null}

        <Button type="submit" variant="secondary" size="lg" loading={busy} className="w-full sm:w-auto">
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          Activate Pro
        </Button>
      </form>

      <div className="mt-7 grid gap-3 border-t border-line pt-5 text-xs leading-relaxed text-ink-muted sm:grid-cols-3">
        <p className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" aria-hidden="true" />
          The key is the only data involved. Documents are never part of activation.
        </p>
        <p className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" aria-hidden="true" />
          One license covers the devices you personally work on.
        </p>
        <p className="flex items-start gap-2">
          <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" aria-hidden="true" />
          Key not arriving?{' '}
          <a
            href={`mailto:${site.contactEmail}?subject=License%20key%20help`}
            className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-2"
          >
            {site.contactEmail}
          </a>
        </p>
      </div>

      <p className="mt-5 text-xs text-ink-muted">
        No key yet?{' '}
        <Link href="/pricing" className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-4">
          See the plans
        </Link>{' '}
        — lifetime is <span className="font-medium text-ink">${PRICING.lifetime}</span> at launch, with a
        14-day refund.
      </p>
    </Card>
  );
}
