export const site = {
  name: 'PDFNest',
  legalName: 'PDFNest',
  tagline: 'Free PDF tools that never upload your files.',
  description:
    'Free online PDF tools to merge, split, compress, convert, sign, redact, and edit PDFs, images, Office files, and text. Everything runs in your browser — no uploads, no account.',
  url: (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'https://sheaf.aimldashers.design')
  ).replace(/\/+$/, ''),
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'chavansrikar@gmail.com',
  communityName: 'AIML Dashers Community',
  communityUrl:
    process.env.NEXT_PUBLIC_COMMUNITY_URL ||
    'https://chat.whatsapp.com/KeZZ1kEpmWN4BMtMHZdMMt',
  lastUpdated: 'November 20, 2026',
} as const;

export function absoluteUrl(path = '/'): string {
  return new URL(path, `${site.url}/`).toString();
}
