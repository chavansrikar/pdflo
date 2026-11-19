import Script from 'next/script';

/**
 * Umami is cookie-free and privacy-friendly. Analytics is entirely optional:
 * with no env vars set, no third-party script is loaded at all.
 */
export function Analytics() {
  const src = process.env.NEXT_PUBLIC_UMAMI_SRC;
  const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;
  if (!src || !websiteId) return null;

  return <Script src={src} data-website-id={websiteId} strategy="afterInteractive" />;
}
