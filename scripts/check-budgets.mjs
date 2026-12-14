/**
 * Per-route initial-JS budget check, run against a production build.
 *
 *   npm run build && node scripts/check-budgets.mjs
 *
 * Rules (gzip sizes via node:zlib):
 *   - `/` initial JS            <= 260 KB gz
 *   - every tool page initial JS <= 450 KB gz
 *   - no tool route's initial chunk set contains a fontkit chunk
 *     (fontkit must stay behind the dynamic `import('@pdf-lib/fontkit')`
 *     calls in src/lib; it must never ride along in a route's first load)
 *
 * "Initial" means the `<script src>` refs in the prerendered HTML under
 * `.next/server/app/`. `<link rel="preload" as="script">` hints are reported
 * for info but not counted unless `--strict-preloads` is passed, in which
 * case preloads are counted toward the budget and the fontkit assert.
 *
 * `.next/build-manifest.json` is parsed when present (it always is after a
 * build); `react-loadable-manifest.json` is parsed if present and skipped
 * otherwise (Turbopack builds omit it). The catalogue "lite" homepage check
 * is intentionally skipped: the `/` budget above covers it.
 *
 * Exits 1 with a clear message when there is no build to measure, a route
 * is over budget, or a fontkit chunk leaks into an initial chunk set.
 */
import { existsSync, readFileSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nextDir = path.join(root, '.next');
const appDir = path.join(nextDir, 'server', 'app');
const chunksDir = path.join(nextDir, 'static', 'chunks');

const KB = 1024;
const HOME_BUDGET_KB = 260;
const TOOL_BUDGET_KB = 450;
const STRICT_PRELOADS = process.argv.includes('--strict-preloads');

// Strings that only appear in a chunk containing the real @pdf-lib/fontkit
// implementation (its filename is hashed under Turbopack, so name alone is
// not enough in production builds). pdf-lib chunks merely *mentioning*
// fontkit (e.g. "registerFontkit") do not match.
const FONTKIT_MARKERS = ['fontkit.create() returned null'];

const failures = [];
function fail(message) {
  failures.push(message);
  console.error(`  FAIL  ${message}`);
}

/** Gzip size (bytes) of a chunk file, memoised — routes share most chunks. */
const gzipCache = new Map();
function gzipSize(absPath) {
  if (!gzipCache.has(absPath)) {
    gzipCache.set(absPath, gzipSync(readChunk(absPath), { level: 9 }).length);
  }
  return gzipCache.get(absPath);
}
function readChunk(absPath) {
  return readFileSync(absPath);
}

function resolveChunk(src) {
  const clean = src.split('?')[0];
  if (clean.startsWith('/_next/')) return path.join(nextDir, clean.slice('/_next/'.length));
  if (clean.startsWith('_next/')) return path.join(nextDir, clean.slice('_next/'.length));
  if (/^https?:\/\//.test(clean)) return null; // external scripts are not ours to size
  return path.join(nextDir, clean.replace(/^\/+/, ''));
}

function scriptRefs(html) {
  return [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
}

function preloadRefs(html) {
  const refs = new Set();
  for (const m of html.matchAll(/<link[^>]*\shref="([^"]+\.js[^"]*)"[^>]*>/g)) {
    if (/rel="preload"/.test(m[0]) && /as="script"/.test(m[0])) refs.add(m[1]);
  }
  return [...refs];
}

/** Basenames of chunks that ship the real fontkit implementation. */
async function findFontkitChunks() {
  const found = new Set();
  if (!existsSync(chunksDir)) return found;
  for (const name of await readdir(chunksDir)) {
    if (!name.endsWith('.js')) continue;
    if (/fontkit/i.test(name)) {
      found.add(name);
      continue;
    }
    const source = readChunk(path.join(chunksDir, name)).toString('utf8');
    if (FONTKIT_MARKERS.some((marker) => source.includes(marker))) found.add(name);
  }
  return found;
}

function measureRoute(label, htmlFile, budgetKb, fontkitChunks, { assertFontkit, verbose = true }) {
  const html = readChunk(htmlFile).toString('utf8');
  const scripts = scriptRefs(html);
  const preloads = preloadRefs(html);
  const refs = STRICT_PRELOADS ? [...new Set([...scripts, ...preloads])] : scripts;

  let total = 0;
  const missing = [];
  for (const src of refs) {
    const abs = resolveChunk(src);
    if (abs === null) continue;
    if (!existsSync(abs)) {
      missing.push(src);
      continue;
    }
    total += gzipSize(abs);
    const base = path.basename(abs);
    if (assertFontkit && fontkitChunks.has(base)) {
      fail(`${label}: fontkit chunk ${base} is in the initial chunk set (via ${src})`);
    }
  }
  for (const src of missing) fail(`${label}: referenced chunk not found on disk: ${src}`);

  const kb = total / KB;
  const line = `${label}: ${kb.toFixed(1)} KB gz initial JS (${refs.length} chunks, budget ${budgetKb} KB)`;
  if (kb > budgetKb) fail(line);
  else if (verbose) console.log(line);

  if (!STRICT_PRELOADS && preloads.length && verbose) {
    const preloadOnly = preloads.filter((src) => !scripts.includes(src));
    const fontkitPreloads = preloadOnly.filter((src) =>
      fontkitChunks.has(path.basename(resolveChunk(src) ?? '')),
    );
    if (fontkitPreloads.length) {
      console.log(
        `  note: ${label} preloads (not counted) include fontkit chunk(s): ${fontkitPreloads.join(', ')}`,
      );
    }
  }
  return kb;
}

async function main() {
  console.log('check-budgets: measuring prerendered routes in .next/');

  const buildManifestPath = path.join(nextDir, 'build-manifest.json');
  const homeHtml = path.join(appDir, 'index.html');
  if (!existsSync(buildManifestPath) || !existsSync(homeHtml)) {
    console.error(
      [
        '  FAIL  no production build found (missing .next/build-manifest.json and/or',
        '        .next/server/app/index.html).',
        '  Run `npm run build` first, then re-run `node scripts/check-budgets.mjs`.',
      ].join('\n'),
    );
    process.exit(1);
  }

  const buildManifest = JSON.parse(readChunk(buildManifestPath).toString('utf8'));
  const rootMain = Array.isArray(buildManifest.rootMainFiles) ? buildManifest.rootMainFiles : [];
  console.log(`  build-manifest.json: rootMainFiles=${rootMain.length} chunk(s)`);

  const loadablePath = [
    path.join(nextDir, 'react-loadable-manifest.json'),
    path.join(nextDir, 'server', 'react-loadable-manifest.json'),
  ].find((candidate) => existsSync(candidate));
  if (loadablePath) {
    const loadable = JSON.parse(readChunk(loadablePath).toString('utf8'));
    console.log(
      `  react-loadable-manifest.json: parsed (${Object.keys(loadable).length} entries)`,
    );
  } else {
    console.log('  react-loadable-manifest.json: not present (Turbopack build) — skipped');
  }
  console.log('  catalogue lite check: skipped by design (the `/` budget covers it)');
  if (STRICT_PRELOADS) console.log('  --strict-preloads: counting <link rel="preload"> chunks too');

  const fontkitChunks = await findFontkitChunks();
  console.log(
    fontkitChunks.size
      ? `  fontkit chunk(s) detected in build: ${[...fontkitChunks].join(', ')}`
      : '  fontkit chunk(s) detected in build: none found by marker scan',
  );

  measureRoute('/', homeHtml, HOME_BUDGET_KB, fontkitChunks, { assertFontkit: true });

  const toolsDir = path.join(appDir, 'tools');
  const toolHtmls = existsSync(toolsDir)
    ? (await readdir(toolsDir)).filter((name) => name.endsWith('.html')).sort()
    : [];
  if (!toolHtmls.length) {
    fail('no prerendered tool pages found under .next/server/app/tools/*.html');
  }

  // Check every prerendered tool page, but print a line only for the sample
  // route (merge-pdf when present, else the first) plus any failures — the
  // summary below reports the heaviest route found.
  const sample = toolHtmls.includes('merge-pdf.html') ? 'merge-pdf.html' : toolHtmls[0];
  let worst = { kb: 0, slug: '(none)' };
  for (const name of toolHtmls) {
    const slug = name.replace(/\.html$/, '');
    const kb = measureRoute(
      `/tools/${slug}`,
      path.join(toolsDir, name),
      TOOL_BUDGET_KB,
      fontkitChunks,
      { assertFontkit: true, verbose: name === sample },
    );
    if (kb > worst.kb) worst = { kb, slug };
  }
  if (toolHtmls.length) {
    console.log(
      `  checked ${toolHtmls.length} tool route(s); heaviest initial JS: ` +
        `${worst.kb.toFixed(1)} KB gz (/tools/${worst.slug}, budget ${TOOL_BUDGET_KB} KB)`,
    );
  }

  if (failures.length) {
    console.error(`\ncheck-budgets: ${failures.length} failure(s).`);
    process.exit(1);
  }
  console.log('\ncheck-budgets: PASS — all routes within budget, no fontkit chunk in any initial set.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
