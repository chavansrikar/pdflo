/**
 * Every alias under aimldashers.design points at the same product. Search
 * engines should only ever see one host, so aliases redirect to the canonical
 * subdomain instead of serving duplicate pages.
 *
 * Change these two constants if the product moves to another host.
 */
export const SITE_DOMAIN = 'aimldashers.design';
export const CANONICAL_HOST = 'sheaf.aimldashers.design';

/**
 * Other projects may legitimately live on their own subdomain. Keep them out
 * of the wildcard redirect so a PDF alias never takes over a separate app.
 */
export const REDIRECT_EXEMPT_HOSTS = new Set(['docnudge.aimldashers.design']);

function normalizeHost(hostHeader: string | null): string | null {
  if (!hostHeader) return null;

  const host = hostHeader
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '')
    .replace(/\.$/, '');

  return host || null;
}

/**
 * Returns the canonical host when the request host is an alias under the
 * product domain. Returns null for the canonical host, exempt hosts, preview
 * URLs, localhost, and unrelated domains.
 */
export function canonicalRedirectHost(hostHeader: string | null): string | null {
  const host = normalizeHost(hostHeader);
  if (!host) return null;
  if (host === CANONICAL_HOST || REDIRECT_EXEMPT_HOSTS.has(host)) return null;
  if (host === SITE_DOMAIN || host.endsWith(`.${SITE_DOMAIN}`)) return CANONICAL_HOST;
  return null;
}
