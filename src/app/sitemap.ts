import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';
import { POPULAR_SLUGS, TOOLS } from '@/lib/tools';

export default function sitemap(): MetadataRoute.Sitemap {
  // Stable content date so rebuilds do not rewrite every <lastmod>.
  const lastModified = new Date('2026-12-13T00:00:00.000Z');
  const popular = new Set<string>(POPULAR_SLUGS);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: site.url, lastModified, changeFrequency: 'weekly', priority: 1 },
    { url: `${site.url}/tools`, lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${site.url}/guides`, lastModified, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${site.url}/pricing`, lastModified, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${site.url}/privacy`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${site.url}/terms`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
  ];

  const toolRoutes: MetadataRoute.Sitemap = TOOLS.map((tool) => ({
    url: `${site.url}/tools/${tool.slug}`,
    lastModified,
    changeFrequency: 'weekly',
    priority: popular.has(tool.slug) ? 0.95 : 0.8,
  }));

  // Programmatic compress-to-size landing pages (src/app/compress-pdf-to-*).
  // Keep in sync with PRESETS in src/app/compress-pdf-to-[size]/landing.tsx.
  const landingRoutes: MetadataRoute.Sitemap = ['100kb', '200kb', '500kb', '1mb', '2mb'].map(
    (size) => ({
      url: `${site.url}/compress-pdf-to-${size}`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.7,
    }),
  );

  return [...staticRoutes, ...toolRoutes, ...landingRoutes];
}
