import { expect, test } from './support';
import { TOOLS } from '../../src/lib/tools';
import type { Page } from '@playwright/test';

const JS_BUDGET_BYTES = 750 * 1024;
// Measured cold-context transfer size on the production build (2026-12-14):
// "/" = 256,510 bytes, "/tools" = 264,890 bytes — only ~0.5% under a 260 KB
// cap, which any small shared-chunk change would trip. Budget is therefore
// the measured maximum +10%, rounded up to whole KB.
const INDEX_JS_BUDGET_BYTES = 285 * 1024;

/**
 * Cold-context transfer size of the JS a route loads on first visit. A fresh
 * BrowserContext per route is essential: in a warm cache Chrome reports
 * decoded sizes for cache-served chunks, which inflates later routes ~3x and
 * measures the cache, not the route.
 */
async function measureColdJsBytes(page: Page, route: string): Promise<number> {
  const browser = page.context().browser();
  if (!browser) throw new Error('budget spec requires a headed browser instance');
  const context = await browser.newContext();
  try {
    const routePage = await context.newPage();
    await routePage.goto(route, { waitUntil: 'load' });
    await routePage.waitForTimeout(500);
    return await routePage.evaluate(() => {
      const seen = new Map<string, number>();
      for (const entry of performance.getEntriesByType('resource')) {
        if (!(/\.js(\?|$)/.test(entry.name) && entry instanceof PerformanceResourceTiming)) continue;
        const size = entry.transferSize || entry.encodedBodySize || 0;
        seen.set(entry.name, Math.max(seen.get(entry.name) ?? 0, size));
      }
      return [...seen.values()].reduce((total, size) => total + size, 0);
    });
  } finally {
    await context.close();
  }
}

test('homepage initial JavaScript stays under the index budget', async ({ page }) => {
  const bytes = await measureColdJsBytes(page, '/');
  expect(
    bytes,
    `[/] loaded ${bytes} bytes (${Math.round(bytes / 1024)} KB) of JS (budget ${INDEX_JS_BUDGET_BYTES / 1024} KB)`,
  ).toBeLessThanOrEqual(INDEX_JS_BUDGET_BYTES);
});

test('tools index initial JavaScript stays under the index budget', async ({ page }) => {
  const bytes = await measureColdJsBytes(page, '/tools');
  expect(
    bytes,
    `[/tools] loaded ${bytes} bytes (${Math.round(bytes / 1024)} KB) of JS (budget ${INDEX_JS_BUDGET_BYTES / 1024} KB)`,
  ).toBeLessThanOrEqual(INDEX_JS_BUDGET_BYTES);
});

/**
 * Per-route bundle budget. Tools are separate dynamic chunks, so opening one
 * tool must not pull in the whole converter stack. Measured from the browser's
 * own resource timings on the production build.
 */
test('every tool route stays under the per-route JavaScript budget', async ({ page }) => {
  test.setTimeout(300_000);
  for (const tool of TOOLS) {
    const bytes = await measureColdJsBytes(page, `/tools/${tool.slug}`);
    expect(
      bytes,
      `[${tool.slug}] loaded ${Math.round(bytes / 1024)} KB of JS (budget ${JS_BUDGET_BYTES / 1024} KB)`,
    ).toBeLessThan(JS_BUDGET_BYTES);
  }
});
