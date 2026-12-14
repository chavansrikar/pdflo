import path from 'node:path';
import { expect, test, FIXTURES, assertCleanConsole, assertLocalOnly } from './support';

async function openAndUpload(page: import('@playwright/test').Page, slug: string, file: string) {
  await page.goto(`/tools/${slug}`);
  await page.waitForLoadState('networkidle').catch(() => undefined);
  const input = page.locator('input[type=file]').first();
  await expect(input).toBeAttached({ timeout: 45_000 });
  await input.setInputFiles(path.join(FIXTURES, file));
}

async function expectFailure(page: import('@playwright/test').Page, message: RegExp) {
  await expect(page.locator('[data-result-panel]')).toHaveCount(0);
  await expect(
    page.locator('[role="alert"], .text-rose-700').filter({ hasText: message }).first(),
  ).toBeVisible({ timeout: 20_000 });
}

test('a damaged PDF shows a clear error instead of a result', async ({
  page,
  consoleErrors,
  requests,
  baseURL,
}) => {
  await openAndUpload(page, 'merge-pdf', 'invalid.pdf');
  await expectFailure(page, /could not be read|invalid|damaged|not a pdf/i);
  await expect(page.getByRole('button', { name: /^Merge/ })).toBeDisabled();
  assertCleanConsole(consoleErrors, 'merge-pdf/invalid');
  assertLocalOnly(requests, 'merge-pdf/invalid', baseURL ?? 'http://127.0.0.1:3100');
});

test('an empty file is rejected with a human message', async ({ page, consoleErrors }) => {
  await openAndUpload(page, 'compress-pdf', 'empty.pdf');
  await expectFailure(page, /empty|could not be read|invalid|damaged/i);
  await expect(page.locator('[data-result-panel]')).toHaveCount(0);
  assertCleanConsole(consoleErrors, 'compress-pdf/empty');
});

test('an encrypted PDF points to Unlock first in a tool that cannot read it', async ({
  page,
  consoleErrors,
}) => {
  await openAndUpload(page, 'pdf-to-text', 'protected.pdf');
  await expectFailure(page, /unlock|password|encrypt/i);
  await expect(page.locator('[data-result-panel]')).toHaveCount(0);
  assertCleanConsole(consoleErrors, 'pdf-to-text/encrypted');
});

test('a scanned PDF with no text layer fails honestly', async ({ page, consoleErrors }) => {
  await openAndUpload(page, 'pdf-to-text', 'blank.pdf');
  await expect(page.locator('[data-result-panel]')).toHaveCount(0);
  await expect(page.locator('[role="alert"], .text-rose-700').first()).toBeVisible({ timeout: 20_000 });
  assertCleanConsole(consoleErrors, 'pdf-to-text/no-text');
});

test('a wrong password cannot unlock the protected fixture', async ({ page, consoleErrors }) => {
  await openAndUpload(page, 'unlock-pdf', 'protected.pdf');
  await page.locator('#unlock-password').fill('wrong-password');
  await page.getByRole('button', { name: /^Unlock PDF/ }).click();
  await expect(page.locator('[data-result-panel]')).toHaveCount(0);
  await expect(page.locator('[role="alert"], .text-rose-700').first()).toBeVisible({ timeout: 30_000 });
  assertCleanConsole(consoleErrors, 'unlock-pdf/wrong-password');
});

test('mismatched confirmation blocks Protect', async ({ page, consoleErrors }) => {
  await openAndUpload(page, 'protect-pdf', 'sample.pdf');
  await page.locator('#protect-password').fill('e2epassword123');
  await page.locator('#protect-confirmation').fill('not-the-same');
  await expect(page.getByRole('button', { name: /^Protect PDF/ })).toBeDisabled();
  await expect(page.getByText(/match|same/i).first()).toBeVisible();
  assertCleanConsole(consoleErrors, 'protect-pdf/mismatch');
});

test('merge stays disabled until a second PDF is added', async ({ page, consoleErrors }) => {
  await openAndUpload(page, 'merge-pdf', 'sample.pdf');
  await expect(page.getByRole('button', { name: /^Merge/ })).toBeDisabled();
  assertCleanConsole(consoleErrors, 'merge-pdf/single-file');
});
