/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  // script-src allows https://* for the optional Umami operator script
  // (NEXT_PUBLIC_UMAMI_SRC, loaded only when configured in Analytics.tsx).
  {
    key: 'Content-Security-Policy',
    value:
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' https:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
];

/**
 * Keyword-rich canonical tool slugs. Keep in sync with
 * src/lib/tools/index.ts and the entries in src/lib/tools/entries/.
 * 'edit-pdf' is anticipated: its 301 is harmless until that tool lands.
 */
const toolSlugs = [
  'merge-pdf',
  'split-pdf',
  'organize-pdf',
  'edit-pdf-metadata',
  'add-page-numbers-to-pdf',
  'watermark-pdf',
  'jpg-to-pdf',
  'pdf-to-jpg',
  'compress-pdf',
  'rotate-pdf',
  'extract-pdf-pages',
  'delete-pdf-pages',
  'crop-pdf',
  'add-header-footer-to-pdf',
  'sign-pdf',
  'clean-pdf',
  'pdf-to-text',
  'pdf-to-word',
  'docx-to-pdf',
  'n-up-pdf',
  'booklet-pdf',
  'resize-pdf',
  'reverse-pdf-pages',
  'remove-blank-pages',
  'interleave-pdf-pages',
  'fill-pdf-forms',
  'make-pdf-searchable',
  'grayscale-pdf',
  'invert-pdf',
  'add-page-labels',
  'compare-pdfs',
  'extract-images-from-pdf',
  'pdf-to-csv',
  'pdf-to-markdown',
  'add-image-to-pdf',
  'csv-to-pdf',
  'repair-pdf',
  'flatten-pdf',
  'pdf-to-pdfa',
  'redact-pdf',
  'annotate-pdf',
  'flip-pdf',
  'pdf-info',
  'pdf-attachments',
  'protect-pdf',
  'unlock-pdf',
  'pdf-to-excel',
  'pdf-to-powerpoint',
  'excel-to-pdf',
  'powerpoint-to-pdf',
  'html-to-pdf',
  'text-to-pdf',
  'markdown-to-pdf',
  'scan-to-pdf',
  'jpeg-to-jpg',
  'png-to-jpg',
  'jpg-to-png',
  'webp-to-jpg',
  'jpg-to-webp',
  'png-to-webp',
  'webp-to-png',
  'edit-pdf',
  'split-by-bookmarks',
  'create-fillable-form',
  'bates-numbering',
  'pdf-to-html',
  'pdf-to-epub',
  'resize-image',
  'deskew-pdf',
  'split-by-text',
  'verify-signatures',
  'pdf-to-svg',
];

/**
 * Old slugs stay reachable forever. Both the bare path and the old /tools path
 * permanently redirect to the new keyword-rich URL, so existing links and
 * search results do not break.
 */
const renamedTools = {
  merge: 'merge-pdf',
  split: 'split-pdf',
  organize: 'organize-pdf',
  metadata: 'edit-pdf-metadata',
  'page-numbers': 'add-page-numbers-to-pdf',
  watermark: 'watermark-pdf',
  'images-to-pdf': 'jpg-to-pdf',
  'pdf-to-images': 'pdf-to-jpg',
  compress: 'compress-pdf',
  rotate: 'rotate-pdf',
  'extract-pages': 'extract-pdf-pages',
  'delete-pages': 'delete-pdf-pages',
  crop: 'crop-pdf',
  'header-footer': 'add-header-footer-to-pdf',
  sign: 'sign-pdf',
  'n-up': 'n-up-pdf',
  'page-size': 'resize-pdf',
};

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        source: '/pdf.worker.min.mjs',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
          { key: 'Content-Type', value: 'text/javascript; charset=utf-8' },
        ],
      },
      {
        source: '/tesseract/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/fonts/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/templates/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      ...toolSlugs.map((slug) => ({
        source: `/${slug}`,
        destination: `/tools/${slug}`,
        statusCode: 301,
      })),
      ...Object.entries(renamedTools).flatMap(([oldSlug, newSlug]) => [
        {
          source: `/tools/${oldSlug}`,
          destination: `/tools/${newSlug}`,
          statusCode: 301,
        },
        {
          source: `/${oldSlug}`,
          destination: `/tools/${newSlug}`,
          statusCode: 301,
        },
      ]),
    ];
  },
};

export default nextConfig;
