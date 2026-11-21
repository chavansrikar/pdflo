import { describe, expect, it } from 'vitest';
import {
  CANONICAL_HOST,
  canonicalRedirectHost,
  SITE_DOMAIN,
} from '@/lib/host-redirect';

describe('canonicalRedirectHost', () => {
  it('keeps the canonical host on the product', () => {
    expect(canonicalRedirectHost(CANONICAL_HOST)).toBeNull();
  });

  it('redirects the apex and every alias subdomain to the canonical host', () => {
    expect(canonicalRedirectHost(SITE_DOMAIN)).toBe(CANONICAL_HOST);
    expect(canonicalRedirectHost(`pdf.${SITE_DOMAIN}`)).toBe(CANONICAL_HOST);
    expect(canonicalRedirectHost(`pdfnest.${SITE_DOMAIN}`)).toBe(CANONICAL_HOST);
    expect(canonicalRedirectHost(`www.${SITE_DOMAIN}`)).toBe(CANONICAL_HOST);
    expect(canonicalRedirectHost(`anything.at.all.${SITE_DOMAIN}`)).toBe(CANONICAL_HOST);
  });

  it('leaves separate projects and unrelated hosts alone', () => {
    expect(canonicalRedirectHost(`docnudge.${SITE_DOMAIN}`)).toBeNull();
    expect(canonicalRedirectHost('sheaf-eight.vercel.app')).toBeNull();
    expect(canonicalRedirectHost('localhost:3000')).toBeNull();
    expect(canonicalRedirectHost(`not${SITE_DOMAIN}`)).toBeNull();
    expect(canonicalRedirectHost(`${SITE_DOMAIN}.example.com`)).toBeNull();
  });

  it('normalizes case, ports, whitespace, and a trailing dot', () => {
    expect(canonicalRedirectHost(`PDF.${SITE_DOMAIN.toUpperCase()}:443`)).toBe(CANONICAL_HOST);
    expect(canonicalRedirectHost(`  pdf.${SITE_DOMAIN}.  `)).toBe(CANONICAL_HOST);
  });

  it('handles a missing host header', () => {
    expect(canonicalRedirectHost(null)).toBeNull();
    expect(canonicalRedirectHost('')).toBeNull();
  });
});
