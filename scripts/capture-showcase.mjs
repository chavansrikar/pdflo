#!/usr/bin/env node
/**
 * Capture real PDFNest tool screenshots for the homepage "See it in action"
 * section. Runs against a production server (default http://127.0.0.1:3217,
 * override with SHOWCASE_BASE_URL), uploads the e2e fixtures, and saves
 * locator-clipped PNGs to public/showcase/, resized to width 760 via PIL
 * when python3/Pillow is available.
 *
 * Start the server first (build only if .next is missing/stale):
 *   npm run build && npx next start -p 3217
 * Then:
 *   node scripts/capture-showcase.mjs
 */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixturesDir = path.join(root, 'tests', 'e2e', 'fixtures');
const outDir = path.join(root, 'public', 'showcase');
const baseURL = (process.env.SHOWCASE_BASE_URL ?? 'http://127.0.0.1:3217').replace(/\/$/, '');

const RESIZE_PY = `
import os, sys
from PIL import Image

path = sys.argv[1]
target_w = 760
max_bytes = 175 * 1024

img = Image.open(path)
if img.mode not in ("RGB", "L"):
    img = img.convert("RGB")
if img.width != target_w:
    h = max(1, round(img.height * target_w / img.width))
    img = img.resize((target_w, h), Image.LANCZOS)
img.save(path, optimize=True)
if os.path.getsize(path) > max_bytes:
    for colors in (256, 128):
        q = img.quantize(colors=colors, method=Image.Quantize.FASTOCTREE)
        q.save(path, optimize=True)
        if os.path.getsize(path) <= max_bytes:
            break
print(f"{img.width}x{img.height}")
`;

function resizeTo760(file) {
  try {
    const out = execFileSync('python3', ['-c', RESIZE_PY, file], { encoding: 'utf8' });
    return out.trim();
  } catch (error) {
    console.warn(`  [warn] PIL resize unavailable for ${path.basename(file)} (${error.message}); keeping original PNG`);
    return null;
  }
}

async function shoot(page, locator, file, { cropToContent = false } = {}) {
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  if (cropToContent) {
    // The tool canvas stretches to the sidebar height, leaving a large empty
    // band under the actual controls. Clip to the bottom of the deepest
    // rendered descendant (excluding the stretched card itself) so the
    // screenshot is all signal. Falls back to the full element if the
    // content already fills it.
    const box = await locator.boundingBox();
    const contentHeight = await locator.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const directChild = el.firstElementChild;
      let bottom = rect.top;
      el.querySelectorAll('*').forEach((node) => {
        if (node === directChild) return;
        const r = node.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) bottom = Math.max(bottom, r.bottom);
      });
      return bottom - rect.top;
    });
    if (box && contentHeight > 0 && contentHeight + 36 < box.height) {
      await page.screenshot({
        path: file,
        clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, contentHeight + 36) },
      });
    } else {
      await locator.screenshot({ path: file });
    }
  } else {
    await locator.screenshot({ path: file });
  }
  const dims = resizeTo760(file);
  const kb = Math.round((statSync(file).size / 1024) * 10) / 10;
  console.log(`  saved ${path.relative(root, file)} (${kb} KB${dims ? `, ${dims}` : ''})`);
}

async function gotoTool(page, slug) {
  await page.goto(`${baseURL}/tools/${slug}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForLoadState('networkidle').catch(() => {});
  const workspace = page.locator('#tool-workspace');
  await workspace.waitFor({ state: 'visible', timeout: 60_000 });
  const tool = await workspace.getAttribute('data-tool');
  if (tool !== slug) throw new Error(`expected #tool-workspace data-tool=${slug}, got ${tool}`);
  await page.locator('input[type=file]').first().waitFor({ state: 'attached', timeout: 60_000 });
}

/**
 * Upload via input[type=file]. Uploading before React hydrates loses the
 * change event, and the input is cleared/replaced once handled — that is
 * the accepted signal. Retry only while the input still holds a value.
 */
async function upload(page, files) {
  const paths = files.map((f) => path.join(fixturesDir, f));
  for (const p of paths) {
    if (!existsSync(p)) throw new Error(`fixture missing: ${p}`);
  }
  const input = page.locator('input[type=file]').first();
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    await input.setInputFiles(paths);
    const accepted = await page
      .waitForFunction(
        () => {
          const el = document.querySelector('input[type=file]');
          return !el || el.value === '';
        },
        undefined,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    if (accepted) return;
    const nameVisible = await page
      .getByText(path.basename(files[0]), { exact: false })
      .first()
      .isVisible()
      .catch(() => false);
    if (nameVisible) return;
    console.log(`  upload not accepted yet (attempt ${attempt}), retrying…`);
  }
  throw new Error(`React never handled the upload for ${files.join(', ')}`);
}

async function waitForFileCard(page, name) {
  await page.getByText(name, { exact: false }).first().waitFor({ state: 'visible', timeout: 30_000 });
}

async function waitForEnabledButton(page, pattern) {
  await page.waitForFunction(
    (reSource) => {
      const re = new RegExp(reSource);
      const btn = [...document.querySelectorAll('button')].find((b) => re.test(b.textContent ?? '') && !b.disabled);
      return Boolean(btn);
    },
    pattern.source,
    { timeout: 30_000 },
  );
}

const canvas = (page) => page.locator('#tool-workspace .tool-canvas').first();

const SHOTS = [
  {
    name: 'merge',
    slug: 'merge-pdf',
    primary: async (page, out) => {
      await gotoTool(page, 'merge-pdf');
      await upload(page, ['sample.pdf', 'sample-b.pdf']);
      await waitForFileCard(page, 'sample-b.pdf');
      await waitForEnabledButton(page, /^Merge/);
      await page.waitForTimeout(800);
      await shoot(page, canvas(page), out, { cropToContent: true });
    },
  },
  {
    name: 'compress',
    slug: 'compress-pdf',
    primary: async (page, out) => {
      await gotoTool(page, 'compress-pdf');
      await upload(page, ['sample.pdf']);
      await waitForFileCard(page, 'sample.pdf');
      // Target-size mode if it is easy to select, else keep the default preset.
      try {
        const radio = page.locator('input[name="compression-mode"][value="target"]');
        if ((await radio.count()) > 0) {
          await radio.check({ timeout: 5_000 });
          await page.getByText('Target file size', { exact: false }).first().waitFor({ state: 'visible', timeout: 5_000 });
          console.log('  compress: target-size mode selected');
        }
      } catch {
        console.log('  compress: target-size mode unavailable, using default preset');
      }
      await page.waitForTimeout(500);
      await shoot(page, canvas(page), out, { cropToContent: true });
    },
  },
  {
    name: 'editor',
    slug: 'edit-pdf',
    primary: async (page, out) => {
      await gotoTool(page, 'edit-pdf');
      await upload(page, ['sample.pdf']);
      await waitForFileCard(page, 'sample.pdf');
      const open = page.getByRole('button', { name: /^Open editor/ }).first();
      await open.waitFor({ state: 'visible', timeout: 30_000 });
      await open.click();
      const dialog = page.getByRole('dialog').first();
      await dialog.waitFor({ state: 'visible', timeout: 60_000 });
      await dialog
        .getByRole('button', { name: /^Edit line:/ })
        .first()
        .waitFor({ state: 'visible', timeout: 30_000 })
        .catch(() => console.log('  editor: no edit-line buttons yet, capturing dialog as-is'));
      await page.waitForTimeout(800);
      await shoot(page, dialog, out);
    },
  },
];

async function fallback(page, shot, out) {
  await gotoTool(page, shot.slug);
  await page.waitForTimeout(500);
  await shoot(page, canvas(page), out, { cropToContent: true });
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  console.log(`Showcase capture against ${baseURL} → ${path.relative(root, outDir)}/`);
  const browser = await chromium.launch({ headless: true });
  const results = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(60_000);

    for (const shot of SHOTS) {
      const out = path.join(outDir, `${shot.name}.png`);
      let status = null;
      for (let attempt = 1; attempt <= 2 && !status; attempt += 1) {
        try {
          console.log(`[${shot.name}] primary attempt ${attempt} (${shot.slug})`);
          await shot.primary(page, out);
          status = `primary (attempt ${attempt})`;
        } catch (error) {
          console.warn(`  [warn] ${shot.name} primary attempt ${attempt} failed: ${error.message}`);
        }
      }
      if (!status) {
        try {
          console.log(`[${shot.name}] fallback: tool-page dropzone state`);
          await fallback(page, shot, out);
          status = 'fallback (dropzone)';
        } catch (error) {
          console.error(`  [error] ${shot.name} fallback also failed: ${error.message}`);
          status = 'FAILED';
        }
      }
      const kb = existsSync(out) ? Math.round((statSync(out).size / 1024) * 10) / 10 : 0;
      results.push({ name: shot.name, file: `${shot.name}.png`, status, kb });
    }
  } finally {
    await browser.close();
  }

  console.log('\nResults:');
  let failed = 0;
  for (const r of results) {
    if (r.status === 'FAILED') failed += 1;
    console.log(`  ${r.file}: ${r.status} — ${r.kb} KB`);
  }
  if (failed > 0) {
    console.error(`\n${failed} shot(s) failed. Is the production server running? (npx next start -p 3217)`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(`Capture failed: ${error.message}`);
  console.error('Is the production server running on port 3217? Start it with: npx next start -p 3217');
  process.exit(1);
});
