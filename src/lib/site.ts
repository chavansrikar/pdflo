export const site = {
  name: 'SheafPDF',
  tagline: 'A sheaf of PDF tools. None of them upload your files.',
  description:
    'Merge, split, rotate, sign, clean, convert, and compress PDFs entirely in your browser. No uploads, no accounts, and a free plan that actually works.',
  url: (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'https://sheaf-eight.vercel.app')
  ).replace(/\/+$/, ''),
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'chavansrikar@gmail.com',
  lastUpdated: 'November 20, 2026',
} as const;

export function absoluteUrl(path = '/'): string {
  return new URL(path, `${site.url}/`).toString();
}
