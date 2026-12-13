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
  // Exclude API and static asset prefixes (tesseract worker/lang data,
  // fonts, templates, the pdf.js worker, icons and the service worker)
  // from the host-redirect so they are served as-is on any host.
  matcher: [
    '/((?!api/|_next/static|_next/image|favicon\\.ico|pdf\\.worker\\.min\\.mjs|tesseract/|fonts/|templates/|icon\\.svg|apple-icon|sw\\.js|manifest\\.webmanifest).*)',
  ],
};
