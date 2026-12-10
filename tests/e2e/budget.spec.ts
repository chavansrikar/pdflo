import { expect, test } from './support';
import { TOOLS } from '../../src/lib/tools';

const JS_BUDGET_BYTES = 750 * 1024;

/**
 * Per-route bundle budget. Tools are separate dynamic chunks, so opening one
 * tool must not pull in the whole converter stack. Measured from the browser's
 * own resource timings on the production build.
 */
test('every tool route stays under the per-route JavaScript budget', async ({ page }) => {
  for (const tool of TOOLS) {
    await page.goto(`/tools/${tool.slug}`);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const bytes = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((entry): entry is PerformanceResourceTiming => /\.js(\?|$)/.test(entry.name))
        .reduce((total, entry) => total + (entry.transferSize || entry.encodedBodySize || 0), 0),
    );
    expect(
      bytes,
      `[${tool.slug}] loaded ${Math.round(bytes / 1024)} KB of JS (budget ${JS_BUDGET_BYTES / 1024} KB)`,
    ).toBeLessThan(JS_BUDGET_BYTES);
  }
});
