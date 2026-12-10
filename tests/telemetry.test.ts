import { describe, expect, it, vi } from 'vitest';
import { errorCode, PdfError } from '@/lib/pdf/errors';
import { track } from '@/lib/analytics';

describe('privacy-safe error telemetry', () => {
  it('reduces errors to a bounded code without leaking their text', () => {
    const secret = 'secret-document-text-from-a-user-file.pdf';
    expect(errorCode(new PdfError(secret, 'encrypted'))).toBe('encrypted');
    expect(errorCode(new RangeError(secret))).toBe('too-large');
    expect(errorCode(new Error(`No PDF header in ${secret}`))).toBe('invalid');
    expect(errorCode(new Error(`Unsupported ${secret}`))).toBe('unsupported');
    expect(errorCode(new Error(secret))).toBe('unknown');
  });

  it('never forwards raw error text through the analytics shim', () => {
    const spy = vi.fn();
    vi.stubGlobal('window', { navigator: {}, umami: { track: spy } });

    track('run_error', { tool: 'merge-pdf', action: 'merge', code: errorCode(new Error('Top secret')) });
    expect(spy).toHaveBeenCalledWith('run_error', {
      tool: 'merge-pdf',
      action: 'merge',
      code: 'unknown',
    });
    expect(JSON.stringify(spy.mock.calls)).not.toContain('Top secret');
    vi.unstubAllGlobals();
  });
});
