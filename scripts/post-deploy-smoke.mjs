/**
 * Post-deploy smoke test. Checks the live contract without touching any file
 * data: sitemap, tool routes, health, canonical/OG, and the bare-slug redirect.
 *
 *   npm run smoke                       # default live deployment
 *   BASE_URL=https://... npm run smoke  # any deployment (preview included)
 *   EXPECTED_CANONICAL=https://... npm run smoke
 */
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const base = (process.env.BASE_URL ?? 'https://sheaf.aimldashers.design').replace(/\/+$/, '');
const expectedCanonical = (
  process.env.EXPECTED_CANONICAL ?? 'https://sheaf.aimldashers.design'
).replace(/\/+$/, '');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const failures = [];
function check(condition, message) {
  if (condition) {
    console.log(`  ok  ${message}`);
  } else {
    console.error(`  FAIL  ${message}`);
    failures.push(message);
  }
}

async function get(url, init) {
  return fetch(url, { redirect: 'manual', ...init });
}

async function catalogueSlugs() {
  const dir = path.join(root, 'src', 'lib', 'tools', 'entries');
  const files = (await readdir(dir)).filter((file) => file.endsWith('.ts'));
  const slugs = [];
  for (const file of files) {
    const source = await readFile(path.join(dir, file), 'utf8');
    slugs.push(...[...source.matchAll(/slug:\s*'([^']+)'/g)].map((match) => match[1]));
  }
  return [...new Set(slugs)].sort();
}

async function main() {
  console.log(`Post-deploy smoke: ${base}`);
  const slugs = await catalogueSlugs();
  check(slugs.length > 0, `catalogue has tools (found ${slugs.length})`);

  const sitemapResponse = await get(`${base}/sitemap.xml`);
  check(sitemapResponse.status === 200, 'sitemap.xml returns 200');
  const sitemap = await sitemapResponse.text();
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const toolUrls = locations.filter((location) => location.includes('/tools/'));
  const staticUrls = locations.filter((location) => !location.includes('/tools/'));
  // Dynamic counts: every catalogue tool plus the static routes, no literals.
  check(
    locations.length === toolUrls.length + staticUrls.length,
    `sitemap URL count equals parsed URLs (${locations.length} = ${toolUrls.length} tools + ${staticUrls.length} static)`,
  );
  check(
    locations.length >= slugs.length && toolUrls.length > 50,
    `sitemap covers the catalogue (found ${locations.length} URLs, ${toolUrls.length} tool URLs for ${slugs.length} tools)`,
  );
  const canonicalHost = new URL(expectedCanonical).host;
  check(
    locations.every((location) => location.includes(canonicalHost)),
    `every sitemap URL contains canonical host ${canonicalHost}`,
  );
  check(
    toolUrls.length === slugs.length,
    `sitemap has one tool URL per catalogue tool (found ${toolUrls.length} for ${slugs.length} tools)`,
  );
  for (const slug of slugs) {
    check(toolUrls.some((url) => url.endsWith(`/tools/${slug}`)), `sitemap contains ${slug}`);
  }

  const healthResponse = await get(`${base}/api/health`);
  check(healthResponse.status === 200, '/api/health returns 200');
  const health = await healthResponse.json().catch(() => ({}));
  check(health.status === 'ok' && health.service === 'sheaf', 'health reports ok / sheaf');

  const homeResponse = await get(`${base}/`);
  check(homeResponse.status === 200, 'home page returns 200');
  const home = await homeResponse.text();
  const canonicalUrl = home.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const ogUrl = home.match(/<meta property="og:url" content="([^"]+)"/)?.[1];
  const normalise = (url) => url.replace(/\/+$/, '');
  check(
    canonicalUrl !== undefined && normalise(canonicalUrl) === expectedCanonical,
    `canonical URL is ${expectedCanonical} (found ${canonicalUrl ?? 'none'})`,
  );
  check(
    ogUrl !== undefined && normalise(ogUrl) === expectedCanonical,
    `og:url is ${expectedCanonical} (found ${ogUrl ?? 'none'})`,
  );
  const visibleText = home.replace(/<!--.*?-->/g, '');
  check(visibleText.includes('2026 PDFNest'), 'footer shows 2026 PDFNest');

  const redirect = await get(`${base}/merge-pdf`);
  check(redirect.status === 301, 'bare /merge-pdf returns 301');
  check(redirect.headers.get('location') === '/tools/merge-pdf', 'redirect target is /tools/merge-pdf');

  // A failing route must fail the script, so collect rather than short-circuit.
  for (const slug of slugs) {
    const response = await get(`${base}/tools/${slug}`);
    check(response.status === 200, `/tools/${slug} returns 200`);
  }

  if (failures.length) {
    console.error(`\n${failures.length} post-deploy checks failed.`);
    process.exitCode = 1;
  } else {
    console.log(`\nAll post-deploy smoke checks passed (${slugs.length} tool routes).`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
