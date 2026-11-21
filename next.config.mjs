/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
];

/** Keyword-rich canonical tool slugs. */
const toolSlugs = [
  'merge-pdf',
  'split-pdf',
  'organize-pdf',
  'add-page-numbers-to-pdf',
  'watermark-pdf',
  'jpg-to-pdf',
  'pdf-to-jpg',
  'compress-pdf',
  'rotate-pdf',
  'extract-pdf-pages',
  'delete-pdf-pages',
  'crop-pdf',
  'sign-pdf',
  'add-header-footer-to-pdf',
  'clean-pdf',
  'pdf-to-text',
  'pdf-to-word',
  'n-up-pdf',
  'edit-pdf-metadata',
  'resize-pdf',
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
