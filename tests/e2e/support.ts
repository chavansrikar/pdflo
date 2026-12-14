import { test as base, expect, type Page } from '@playwright/test';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

export { expect };

// Playwright runs from the project root; avoid import.meta so this file also
// works when the repo is loaded as CommonJS by the test runner.
export const FIXTURES = path.join(process.cwd(), 'tests', 'e2e', 'fixtures');

/** Unique text embedded in the PDF fixtures so the privacy guard can spot a leak. */
export const MARKER = 'PDFNEST_E2E_MARKER_7f3a9c';

export type ToolCase = {
  slug: string;
  inputs: { files: string[]; selector?: string }[];
  run: RegExp;
  ext: string[];
  waitFor?: string;
  prepare?: (page: Page) => Promise<void>;
  /** Extra steps after the Run click, before the result panel is expected (e.g. tools that open an in-page editor modal first). */
  afterRun?: (page: Page) => Promise<void>;
  timeout?: number;
};

type RecordedRequest = { url: string; method: string; postData: string | null };

type Guards = {
  consoleErrors: string[];
  requests: RecordedRequest[];
};

/**
 * Records browser diagnostics for every matrix test. Assertions are explicit
 * helpers below so negative-case specs can opt out cleanly.
 */
export const test = base.extend<Guards>({
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    await use(errors);
  },
  requests: async ({ page }, use) => {
    const requests: RecordedRequest[] = [];
    page.on('request', (request) => {
      requests.push({
        url: request.url(),
        method: request.method(),
        postData: request.postData(),
      });
    });
    await use(requests);
  },
});

export function assertCleanConsole(errors: string[], slug: string): void {
  expect(errors, `[${slug}] browser console errors`).toEqual([]);
}

/**
 * Proof that no document bytes leave the browser: every request must be a
 * same-origin GET with no body, and must not contain the fixture marker.
 * Static asset fetches (fonts, worker, template) are same-origin GETs too.
 */
export function assertLocalOnly(requests: RecordedRequest[], slug: string, baseURL: string): void {
  const origin = new URL(baseURL).origin;
  const offenders = requests.filter((request) => {
    if (/^(data|blob):/.test(request.url)) return false;
    if (request.method !== 'GET' && request.method !== 'HEAD') return true;
    try {
      if (new URL(request.url).origin !== origin) return true;
    } catch {
      return true;
    }
    if (request.postData && (request.postData.includes(MARKER) || request.postData.length > 1024)) {
      return true;
    }
    return false;
  });
  expect(
    offenders.map((request) => `${request.method} ${request.url}`),
    `[${slug}] requests carrying document bytes or leaving the app origin`,
  ).toEqual([]);
}

/**
 * Uploading before React has hydrated loses the native change event. Every
 * Dropzone/input here clears its value (or is replaced by a file list) once
 * React handles the event, so that is a reliable "accepted" signal. Retry a
 * few times when hydration is still in progress under CI load.
 */
async function uploadWhenHydrated(page: Page, target: ReturnType<Page['locator']>, files: string[]) {
  const paths = files.map((file) => path.join(FIXTURES, file));
  await target.evaluate((element) => element.setAttribute('data-e2e-upload', '1'));

  for (let attempt = 0; attempt < 4; attempt += 1) {
    await page.locator('[data-e2e-upload="1"]').setInputFiles(paths);
    const accepted = await page
      .waitForFunction(
        () => {
          const input = document.querySelector('input[data-e2e-upload="1"]') as HTMLInputElement | null;
          return !input || input.value === '';
        },
        undefined,
        { timeout: 2500 },
      )
      .then(() => true)
      .catch(() => false);
    if (accepted) return;
  }
  throw new Error(`[upload] React never handled the change event for ${files.join(', ')}`);
}

/**
 * Byte-level sanity for a downloaded result, chosen by extension. Extension
 * and size alone cannot tell a corrupt/truncated file from a real one (e.g. an
 * HTML error page saved as .pdf), so every case also checks the file magic —
 * and, for PDFs, that pdf-lib can actually parse it and find pages.
 */
async function assertValidDownloadBytes(slug: string, filename: string, bytes: Buffer): Promise<void> {
  const ext = path.extname(filename.toLowerCase());
  const check = (condition: boolean, expectation: string) =>
    expect(condition, `[${slug}] download "${filename}": ${expectation}`).toBe(true);

  if (ext === '.pdf') {
    check(bytes.subarray(0, 5).toString('latin1') === '%PDF-', 'missing %PDF- header');
    let pageCount = 0;
    let loadError: string | null = null;
    try {
      const { PDFDocument } = await import('pdf-lib');
      const document = await PDFDocument.load(new Uint8Array(bytes));
      pageCount = document.getPageCount();
    } catch (error) {
      loadError = error instanceof Error ? error.message : String(error);
    }
    expect(loadError, `[${slug}] download "${filename}": pdf-lib could not load PDF: ${loadError}`).toBeNull();
    expect(pageCount, `[${slug}] download "${filename}": PDF has no pages`).toBeGreaterThanOrEqual(1);
    return;
  }

  if (ext === '.zip') {
    check(
      bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04,
      'missing PK\\x03\\x04 local-file-header magic',
    );
    // First local file header: filename length at offset 26, name at offset 30.
    // Full entry parse is skipped, but the declared first entry name must fit
    // in the file and be printable/non-empty.
    const nameLength = bytes.length >= 30 ? bytes.readUInt16LE(26) : 0;
    const entryName = nameLength > 0 ? bytes.subarray(30, 30 + nameLength).toString('utf8') : '';
    check(
      nameLength > 0 &&
        30 + nameLength <= bytes.length &&
        entryName.trim().length > 0 &&
        !/[\u0000-\u001f\u007f]/.test(entryName) &&
        !entryName.startsWith('/') &&
        !entryName.split('/').includes('..'),
      'first ZIP entry name is missing or implausible',
    );
    return;
  }

  if (ext === '.docx' || ext === '.xlsx' || ext === '.pptx') {
    check(bytes[0] === 0x50 && bytes[1] === 0x4b, 'missing PK (ZIP) magic');
    return;
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    check(bytes[0] === 0xff && bytes[1] === 0xd8, 'missing JPEG FFD8 magic');
    return;
  }

  if (ext === '.png') {
    check(
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47,
      'missing PNG 89504E47 magic',
    );
    return;
  }

  if (ext === '.webp') {
    check(
      bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP',
      'missing RIFF/WEBP magic',
    );
    return;
  }

  if (ext === '.txt' || ext === '.md' || ext === '.csv' || ext === '.json') {
    let decoded: string | null = null;
    let decodeError: string | null = null;
    try {
      decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (error) {
      decodeError = error instanceof Error ? error.message : String(error);
    }
    expect(decodeError, `[${slug}] download "${filename}": not valid UTF-8: ${decodeError}`).toBeNull();
    expect(decoded!.trim().length, `[${slug}] download "${filename}": empty text content`).toBeGreaterThan(0);
    if (ext === '.json') {
      expect(() => JSON.parse(decoded!), `[${slug}] download "${filename}": invalid JSON`).not.toThrow();
    }
    return;
  }

  expect(false, `[${slug}] download "${filename}": no byte validator for extension "${ext}"`).toBe(true);
}

/** Uploads the case's fixtures, applies options, runs the tool, and checks the download. */
export async function runToolCase(page: Page, toolCase: ToolCase) {
  await page.goto(`/tools/${toolCase.slug}`);
  // Let the lazy chunks finish loading and React hydrate before touching a
  // file input. Without this, an early change event is silently dropped.
  await page.waitForLoadState('networkidle').catch(() => undefined);
  const workspace = page.locator('#tool-workspace');
  await expect(workspace).toHaveAttribute('data-tool', toolCase.slug);

  // Wait for the lazy client chunk to mount before looking for inputs.
  await expect(page.locator(toolCase.waitFor ?? 'input[type=file], textarea').first()).toBeAttached({
    timeout: 45_000,
  });

  for (const [index, input] of toolCase.inputs.entries()) {
    // An explicit selector already identifies one input; without one, inputs
    // are addressed by their position in the default file-input list.
    const target = input.selector
      ? page.locator(input.selector).first()
      : page.locator('input[type=file]').nth(index);
    await expect(target).toBeAttached({ timeout: 45_000 });
    await uploadWhenHydrated(page, target, input.files);
  }

  if (toolCase.prepare) await toolCase.prepare(page);

  const run = page.getByRole('button', { name: toolCase.run });
  await expect(run).toBeEnabled({ timeout: 60_000 });

  await run.click();

  if (toolCase.afterRun) await toolCase.afterRun(page);

  const panel = page.locator('[data-result-panel]');
  await expect(panel).toBeVisible({ timeout: 90_000 });
  await expect(panel.locator('h1, h2').first()).toBeVisible();

  // The result panel has its own explicit download action; a programmatic
  // <a download> click emits a Playwright "download" event, not a navigation.
  // Match the primary label exactly: multi-file result cards also have small
  // "Download <filename>" icons that appear first on mobile.
  const downloadButton = panel
    .getByRole('button', { name: /^(Download result|Download anyway|Download all as ZIP|Download JSON report)$/ })
    .first();
  await expect(downloadButton).toBeVisible();
  const downloadPromise = page.waitForEvent('download', { timeout: 90_000 });
  await downloadButton.click();

  const download = await downloadPromise;
  const filename = download.suggestedFilename().toLowerCase();
  expect(
    toolCase.ext.some((extension) => filename.endsWith(extension)),
    `[${toolCase.slug}] unexpected download name "${download.suggestedFilename()}"`,
  ).toBe(true);

  const downloadPath = await download.path();
  expect(downloadPath, `[${toolCase.slug}] download had no path`).not.toBeNull();
  const { size } = await stat(downloadPath!);
  expect(size, `[${toolCase.slug}] empty download`).toBeGreaterThan(0);
  await assertValidDownloadBytes(
    toolCase.slug,
    download.suggestedFilename(),
    await readFile(downloadPath!),
  );

  return { filename: download.suggestedFilename(), size };
}
