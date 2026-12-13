import { expect, test } from './support';
import { TOOLS } from '../../src/lib/tools';

const JS_BUDGET_BYTES = 750 * 1024;

/**
 * Per-route bundle budget. Tools are separate dynamic chunks, so opening one
 * tool must not pull in the whole converter stack. Measured from the browser's
 * own resource timings on the production build.
 */
test('every tool route stays under the per-route JavaScript budget', async ({ page }) => {
  test.setTimeout(300_000);
  for (const tool of TOOLS) {
    // Fresh BrowserContext per route (cold HTTP cache): in a warm cache
    // Chrome reports decoded sizes for cache-served chunks, which inflates
    // later routes ~3x and measures the cache, not the route. A cold context
    // per route measures what a first visit to that tool actually transfers.
    const browser = page.context().browser();
    if (!browser) throw new Error('budget spec requires a headed browser instance');
    const context = await browser.newContext();
    const routePage = await context.newPage();
    await routePage.goto(`/tools/${tool.slug}`, { waitUntil: 'load' });
    await routePage.waitForTimeout(500);
    const bytes = await routePage.evaluate(() => {
      const seen = new Map<string, number>();
      for (const entry of performance.getEntriesByType('resource')) {
        if (!(/\.js(\?|$)/.test(entry.name) && entry instanceof PerformanceResourceTiming)) continue;
        const size = entry.transferSize || entry.encodedBodySize || 0;
        seen.set(entry.name, Math.max(seen.get(entry.name) ?? 0, size));
      }
      return [...seen.values()].reduce((total, size) => total + size, 0);
    });
    expect(
      bytes,
      `[${tool.slug}] loaded ${Math.round(bytes / 1024)} KB of JS (budget ${JS_BUDGET_BYTES / 1024} KB)`,
    ).toBeLessThan(JS_BUDGET_BYTES);
    await context.close();
  }
});
