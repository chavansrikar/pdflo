import { expect, test } from './support';
import { TOOLS } from '../../src/lib/tools';

test.describe('deployment smoke (local server or E2E_BASE_URL)', () => {
  test('health endpoint is ok', async ({ request }) => {
    const response = await request.get('/api/health');
    expect(response.status()).toBe(200);
    const body = (await response.json()) as { status: string; service: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('sheaf');
  });

  test('sitemap lists every catalogue tool', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    const xml = await response.text();
    const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!);
    // Derive the expected count instead of hard-coding it: the 6 static
    // routes in src/app/sitemap.ts, one URL per catalogue tool, plus the 5
    // compress-to-size landing pages. Stays correct as the catalogue grows.
    const staticRouteCount = 6;
    const landingSlugs = ['100kb', '200kb', '500kb', '1mb', '2mb'];
    expect(locations.length).toBe(staticRouteCount + TOOLS.length + landingSlugs.length);
    expect(new Set(locations).size).toBe(locations.length);
    for (const tool of TOOLS) {
      expect(
        locations.some((location) => location.endsWith(`/tools/${tool.slug}`)),
        `missing ${tool.slug} in sitemap`,
      ).toBe(true);
    }
    for (const size of landingSlugs) {
      expect(
        locations.some((location) => location.endsWith(`/compress-pdf-to-${size}`)),
        `missing compress-pdf-to-${size} in sitemap`,
      ).toBe(true);
    }
  });

  test('all tool routes return 200', async ({ request }) => {
    for (const tool of TOOLS) {
      const response = await request.get(`/tools/${tool.slug}`);
      expect(response.status(), `/tools/${tool.slug}`).toBe(200);
    }
  });

  test('bare slug redirects permanently to the canonical tool route', async ({ request }) => {
    const response = await request.get('/merge-pdf', { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers()['location']).toBe('/tools/merge-pdf');
  });

  test('home page has an absolute canonical URL and og:url', async ({ request }) => {
    const response = await request.get('/');
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toMatch(/<link rel="canonical" href="https:\/\/[^\"]+"\/>/);
    expect(html).toMatch(/property="og:url" content="https:\/\/[^\"]+"/);
    expect(html).toContain('PDFNest');
  });

  test('tool workspaces mount with the right slug and category', async ({ page }) => {
    // One representative per category; the full route matrix is covered by
    // tool-matrix.spec.ts on both viewports.
    for (const tool of [TOOLS[0]!, TOOLS[11]!, TOOLS[22]!, TOOLS[39]!, TOOLS[44]!]) {
      await page.goto(`/tools/${tool.slug}`);
      const workspace = page.locator('#tool-workspace');
      await expect(workspace).toHaveAttribute('data-tool', tool.slug);
      await expect(workspace).toHaveAttribute('data-category', tool.category);
    }
  });
});
