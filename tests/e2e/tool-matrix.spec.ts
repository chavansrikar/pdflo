import { TOOLS } from '../../src/lib/tools';
import {
  assertCleanConsole,
  assertLocalOnly,
  expect,
  runToolCase,
  test,
  type ToolCase,
} from './support';

const pdf = (name = 'sample.pdf') => name;
const image = 'sample.png';

/**
 * One row per tool. Every slug in the catalogue must appear here exactly once;
 * the coverage test at the bottom enforces that, so a newly added tool cannot
 * silently escape E2E verification.
 */
export const CASES: ToolCase[] = [
  // ---- Organize -------------------------------------------------------------
  {
    slug: 'merge-pdf',
    inputs: [{ files: [pdf(), 'sample-b.pdf'] }],
    run: /^Merge/,
    ext: ['.pdf'],
  },
  {
    slug: 'split-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Split/,
    ext: ['.zip'],
  },
  {
    slug: 'organize-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Save/,
    ext: ['.pdf'],
  },
  {
    slug: 'rotate-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Rotate/,
    ext: ['.pdf'],
  },
  {
    slug: 'flip-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Flip pages/,
    ext: ['.pdf'],
  },
  {
    slug: 'extract-pdf-pages',
    inputs: [{ files: [pdf()] }],
    run: /^Extract pages/,
    ext: ['.pdf'],
    prepare: async (page) => {
      // The default range (1-3, 5) is wider than the fixture; keep page 1.
      await page.locator('#extract-pages').fill('1');
    },
  },
  {
    slug: 'delete-pdf-pages',
    inputs: [{ files: [pdf()] }],
    run: /^Delete pages/,
    ext: ['.pdf'],
    prepare: async (page) => {
      // Page 2 of sample.pdf is the deliberately blank page.
      await page.locator('#delete-pages').fill('2');
    },
  },
  {
    slug: 'n-up-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Make .* sheet/,
    ext: ['.pdf'],
  },
  {
    slug: 'booklet-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Make booklet/,
    ext: ['.pdf'],
  },
  {
    slug: 'resize-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Resize/,
    ext: ['.pdf'],
  },
  {
    slug: 'reverse-pdf-pages',
    inputs: [{ files: [pdf()] }],
    run: /^Reverse/,
    ext: ['.pdf'],
  },
  {
    slug: 'remove-blank-pages',
    inputs: [{ files: [pdf()] }],
    run: /^Remove .*blank page/,
    ext: ['.pdf'],
  },
  {
    slug: 'interleave-pdf-pages',
    inputs: [{ files: [pdf(), 'sample-b.pdf'] }],
    run: /^Interleave/,
    ext: ['.pdf'],
  },

  // ---- Edit -----------------------------------------------------------------
  {
    slug: 'edit-pdf-metadata',
    inputs: [{ files: [pdf()] }],
    run: /^Save metadata/,
    ext: ['.pdf'],
    prepare: async (page) => {
      await page.locator('#metadata-title').fill('E2E fixture');
    },
  },
  {
    slug: 'pdf-info',
    inputs: [{ files: [pdf()] }],
    run: /^Download result/,
    ext: ['.json'],
  },
  {
    slug: 'edit-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Open editor/,
    ext: ['.pdf'],
    afterRun: async (page) => {
      // Run opens the PdfEditor modal: edit one line, save the edited copy
      // (which downloads itself and hands the bytes back), then close the
      // editor so the result panel with its download button appears.
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible({ timeout: 60_000 });
      await dialog.getByRole('button', { name: /^Edit line:/ }).first().dblclick();
      const inline = dialog.getByLabel(/^Inline text editor/);
      await inline.fill('Edited by E2E test');
      await inline.press('Enter');
      await dialog.getByRole('button', { name: 'Save edited copy' }).click();
      await expect(dialog.getByText(/Saved \d+ edited line/)).toBeVisible({ timeout: 60_000 });
      await dialog.getByRole('button', { name: /close/i }).first().click();
    },
  },
  {
    slug: 'add-page-numbers-to-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Add page numbers/,
    ext: ['.pdf'],
  },
  {
    slug: 'watermark-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Watermark/,
    ext: ['.pdf'],
    prepare: async (page) => {
      await page.locator('#watermark-text').fill('E2E');
    },
  },
  {
    slug: 'crop-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Crop PDF/,
    ext: ['.pdf'],
  },
  {
    slug: 'add-header-footer-to-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Add header/,
    ext: ['.pdf'],
  },
  {
    slug: 'sign-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Sign PDF/,
    ext: ['.pdf'],
    prepare: async (page) => {
      // Typing a signature avoids freehand canvas drawing but exercises the
      // same hasInk gate a drawn signature uses.
      await page.locator('input[name="signature-mode"][value="type"]').check();
      await page.locator('#signature-name').fill('E2E Signer');
    },
  },
  {
    slug: 'fill-pdf-forms',
    inputs: [{ files: ['form.pdf'] }],
    run: /^Fill PDF form/,
    ext: ['.pdf'],
    prepare: async (page) => {
      await expect(page.getByText('2 fillable fields found')).toBeVisible();
      await page.getByPlaceholder('Enter a value').first().fill('E2E User');
    },
  },
  {
    slug: 'add-page-labels',
    inputs: [{ files: [pdf()] }],
    run: /^Add page labels/,
    ext: ['.pdf'],
  },
  {
    slug: 'compare-pdfs',
    inputs: [
      { selector: 'input[aria-label="Drop the original PDF here"]', files: [pdf()] },
      { selector: 'input[aria-label="Drop the revised PDF here"]', files: ['sample-b.pdf'] },
    ],
    run: /^Compare PDFs/,
    ext: ['.txt'],
  },
  {
    slug: 'add-image-to-pdf',
    inputs: [
      { files: [pdf()] },
      { selector: 'input[aria-label="Add a PNG, JPG, or WebP image"]', files: [image] },
    ],
    run: /^Add image/,
    ext: ['.pdf'],
  },
  {
    slug: 'annotate-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Save annotated/,
    ext: ['.pdf'],
    prepare: async (page) => {
      await expect(page.locator('img[alt="PDF page 1"]')).toBeVisible({ timeout: 45_000 });
      const overlay = page.locator('div.cursor-copy').first();
      await overlay.scrollIntoViewIfNeeded();
      const box = await overlay.boundingBox();
      if (!box) throw new Error('Annotation overlay did not render');
      await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.3);
      await page.getByPlaceholder('Write the note…').fill('E2E note');
      await page.getByRole('button', { name: 'Add note' }).click();
    },
  },
  {
    slug: 'pdf-attachments',
    inputs: [{ files: [pdf('with-attachments.pdf')] }],
    run: /^Extract/,
    ext: ['.zip'],
  },

  // ---- Convert --------------------------------------------------------------
  {
    slug: 'jpg-to-pdf',
    inputs: [{ files: [image] }],
    run: /^Create/,
    ext: ['.pdf'],
  },
  {
    slug: 'pdf-to-jpg',
    inputs: [{ files: [pdf()] }],
    run: /^Export images/,
    ext: ['.zip'],
    prepare: async (page) => {
      // One ZIP archive gives a single deterministic download.
      await page.locator('input[name="image-package"][value="zip"]').check();
    },
  },
  {
    slug: 'jpeg-to-jpg',
    inputs: [{ files: [image] }],
    run: /^Convert/,
    ext: ['.jpg'],
  },
  {
    slug: 'png-to-jpg',
    inputs: [{ files: [image] }],
    run: /^Convert/,
    ext: ['.jpg'],
  },
  {
    slug: 'jpg-to-png',
    inputs: [{ files: [image] }],
    run: /^Convert/,
    ext: ['.png'],
  },
  {
    slug: 'webp-to-jpg',
    inputs: [{ files: [image] }],
    run: /^Convert/,
    ext: ['.jpg'],
  },
  {
    slug: 'jpg-to-webp',
    inputs: [{ files: [image] }],
    run: /^Convert/,
    ext: ['.webp'],
  },
  {
    slug: 'png-to-webp',
    inputs: [{ files: [image] }],
    run: /^Convert/,
    ext: ['.webp'],
  },
  {
    slug: 'webp-to-png',
    inputs: [{ files: [image] }],
    run: /^Convert/,
    ext: ['.png'],
  },
  {
    slug: 'pdf-to-text',
    inputs: [{ files: [pdf()] }],
    run: /^Extract text/,
    ext: ['.txt'],
  },
  {
    slug: 'pdf-to-markdown',
    inputs: [{ files: [pdf()] }],
    run: /^Convert to Markdown/,
    ext: ['.md'],
  },
  {
    slug: 'pdf-to-word',
    inputs: [{ files: [pdf()] }],
    run: /^Create Word file/,
    ext: ['.docx'],
  },
  {
    slug: 'docx-to-pdf',
    inputs: [{ files: ['sample.docx'] }],
    run: /^Create PDF/,
    ext: ['.pdf'],
  },
  {
    slug: 'make-pdf-searchable',
    inputs: [{ files: [pdf()] }],
    run: /^Make searchable/,
    ext: ['.pdf'],
    timeout: 240_000,
  },
  {
    slug: 'extract-images-from-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Extract images/,
    ext: ['.zip'],
  },
  {
    slug: 'pdf-to-csv',
    inputs: [{ files: [pdf()] }],
    run: /^Convert to CSV/,
    ext: ['.csv'],
  },
  {
    slug: 'csv-to-pdf',
    inputs: [{ files: ['sample.csv'] }],
    run: /^Convert to PDF/,
    ext: ['.pdf'],
  },
  {
    slug: 'pdf-to-excel',
    inputs: [{ files: [pdf()] }],
    run: /^Create spreadsheet/,
    ext: ['.zip'],
  },
  {
    slug: 'pdf-to-powerpoint',
    inputs: [{ files: [pdf()] }],
    run: /^Create PowerPoint/,
    ext: ['.zip'],
  },
  {
    slug: 'excel-to-pdf',
    inputs: [{ files: ['sample.xlsx'] }],
    run: /^Convert to PDF/,
    ext: ['.pdf'],
  },
  {
    slug: 'powerpoint-to-pdf',
    inputs: [{ files: ['sample.pptx'] }],
    run: /^Convert to PDF/,
    ext: ['.pdf'],
  },
  {
    slug: 'html-to-pdf',
    inputs: [{ selector: 'input[aria-label="Or choose an HTML file"]', files: ['sample.html'] }],
    run: /^Create PDF/,
    ext: ['.pdf'],
    waitFor: '#html-source',
    prepare: async (page) => {
      await expect(page.locator('#html-source')).not.toBeEmpty();
    },
  },
  {
    slug: 'text-to-pdf',
    inputs: [{ selector: 'input[aria-label="Or choose a .txt file"]', files: ['sample.txt'] }],
    run: /^Create PDF/,
    ext: ['.pdf'],
    waitFor: '#text-source',
    prepare: async (page) => {
      await expect(page.locator('#text-source')).not.toBeEmpty();
    },
  },
  {
    slug: 'markdown-to-pdf',
    inputs: [{ selector: 'input[aria-label="Or choose a Markdown file"]', files: ['sample.md'] }],
    run: /^Create PDF/,
    ext: ['.pdf'],
    waitFor: '#markdown-source',
    prepare: async (page) => {
      await expect(page.locator('#markdown-source')).not.toBeEmpty();
    },
  },
  {
    slug: 'scan-to-pdf',
    inputs: [{ selector: 'input[accept="image/jpeg,image/png,.jpg,.jpeg,.png"]', files: [image] }],
    run: /^Create PDF/,
    ext: ['.pdf'],
  },

  // ---- Optimize -------------------------------------------------------------
  {
    slug: 'compress-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Compress/,
    ext: ['.pdf'],
  },
  {
    slug: 'grayscale-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Convert to grayscale/,
    ext: ['.pdf'],
  },
  {
    slug: 'invert-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Invert PDF/,
    ext: ['.zip'],
  },
  {
    slug: 'repair-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Repair PDF/,
    ext: ['.pdf'],
  },
  {
    slug: 'flatten-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Flatten PDF/,
    ext: ['.zip'],
  },
  {
    slug: 'pdf-to-pdfa',
    inputs: [{ files: [pdf()] }],
    run: /^Convert to PDF\/A/,
    ext: ['.zip'],
  },

  // ---- Secure ---------------------------------------------------------------
  {
    slug: 'clean-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Clean this PDF/,
    ext: ['.pdf'],
  },
  {
    slug: 'redact-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Redact PDF/,
    ext: ['.pdf'],
    prepare: async (page) => {
      await expect(page.locator('img[alt="PDF page 1"]')).toBeVisible({ timeout: 45_000 });
      const overlay = page.locator('div.cursor-crosshair.touch-none').first();
      await overlay.scrollIntoViewIfNeeded();
      const box = await overlay.boundingBox();
      if (!box) throw new Error('Redaction overlay did not render');
      await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.25);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.4, { steps: 6 });
      await page.mouse.up();
    },
  },
  {
    slug: 'protect-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Protect PDF/,
    ext: ['.zip'],
    prepare: async (page) => {
      await page.locator('#protect-password').fill('e2epassword123');
      await page.locator('#protect-confirmation').fill('e2epassword123');
    },
  },
  {
    slug: 'unlock-pdf',
    inputs: [{ files: ['protected.pdf'] }],
    run: /^Unlock PDF/,
    ext: ['.pdf'],
    prepare: async (page) => {
      await page.locator('#unlock-password').fill('e2epass');
    },
  },
  {
    slug: 'split-by-bookmarks',
    inputs: [{ files: ['bookmarked.pdf'] }],
    run: /^Split into|^Split by bookmarks/,
    ext: ['.zip'],
  },
  {
    slug: 'create-fillable-form',
    inputs: [{ files: [pdf()] }],
    run: /^Create fillable form/,
    ext: ['.pdf'],
    prepare: async (page) => {
      await page.getByLabel(/Field name/).fill('fullName');
      await page.getByRole('button', { name: 'Add field' }).click();
    },
  },
  {
    slug: 'bates-numbering',
    inputs: [{ files: [pdf()] }],
    run: /^Stamp Bates numbers/,
    ext: ['.pdf'],
  },
  {
    slug: 'deskew-pdf',
    inputs: [{ files: [pdf()] }],
    run: /^Deskew PDF/,
    ext: ['.pdf'],
  },
  {
    slug: 'pdf-to-html',
    inputs: [{ files: [pdf()] }],
    run: /^Convert to HTML/,
    ext: ['.zip'],
  },
  {
    slug: 'pdf-to-epub',
    inputs: [{ files: [pdf()] }],
    run: /^Convert to EPUB/,
    ext: ['.zip'],
  },
  {
    slug: 'resize-image',
    inputs: [{ files: [image] }],
    run: /^Resize image/,
    ext: ['.png', '.jpg', '.jpeg', '.webp'],
  },
  {
    slug: 'split-by-text',
    inputs: [{ files: [pdf()] }],
    run: /^Split into|^Split by text/,
    ext: ['.zip'],
    prepare: async (page) => {
      await page.getByLabel(/Start a new part before pages containing/).fill('page 3 of 3');
    },
  },
  {
    slug: 'verify-signatures',
    inputs: [{ files: [pdf()] }],
    run: /^Inspect signatures/,
    ext: ['.json'],
  },
  {
    slug: 'pdf-to-svg',
    inputs: [{ files: [pdf()] }],
    run: /^Convert to SVG/,
    ext: ['.zip'],
  },
];

/** The matrix must cover the catalogue exactly: no gaps, no stale entries. */
test('matrix covers every catalogue tool exactly once', async () => {
  const expected = TOOLS.map((tool) => tool.slug).sort();
  const actual = CASES.map((toolCase) => toolCase.slug).sort();
  expect(actual).toEqual(expected);
  expect(new Set(actual).size).toBe(actual.length);
});

for (const toolCase of CASES) {
  test(`${toolCase.slug} produces a non-empty download locally`, async ({ page, consoleErrors, requests, baseURL }) => {
    test.setTimeout(toolCase.timeout ?? 120_000);
    const result = await runToolCase(page, toolCase);
    assertCleanConsole(consoleErrors, toolCase.slug);
    assertLocalOnly(requests, toolCase.slug, baseURL ?? 'http://127.0.0.1:3100');
    console.log(`[${toolCase.slug}] ${result.filename} (${result.size} bytes)`);
  });
}
