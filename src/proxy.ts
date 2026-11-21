import { NextResponse, type NextRequest } from 'next/server';
import { canonicalRedirectHost } from '@/lib/host-redirect';

/**
 * Wildcard subdomains are useful as short links, but they must not compete
 * with the canonical host in search results. Redirect them permanently while
 * preserving the path and query string.
 */
export function proxy(request: NextRequest) {
  const redirectHost = canonicalRedirectHost(request.headers.get('host'));
  if (!redirectHost) return NextResponse.next();

  const target = new URL(
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
    `https://${redirectHost}`,
  );

  return NextResponse.redirect(target, 301);
}

export const config = {
  matcher: ['/((?!api/|_next/static|_next/image|favicon.ico|pdf.worker.min.mjs).*)'],
};
