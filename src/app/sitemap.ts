import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';
import { TOOLS } from '@/lib/tools';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: site.url, lastModified, changeFrequency: 'weekly', priority: 1 },
    { url: `${site.url}/tools`, lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${site.url}/pricing`, lastModified, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${site.url}/privacy`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${site.url}/terms`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
  ];

  const toolRoutes: MetadataRoute.Sitemap = TOOLS.map((tool) => ({
    url: `${site.url}/tools/${tool.slug}`,
    lastModified,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...toolRoutes];
}
