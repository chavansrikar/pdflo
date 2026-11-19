/**
 * QA fixture generator. Not used by the app at runtime.
 * Usage: node scripts/make-fixtures.mjs <output-directory>
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const output = process.argv[2];
if (!output) {
  console.error('Pass an output directory.');
  process.exit(1);
}

async function makePdf(name, pages, accent) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  for (let index = 0; index < pages; index += 1) {
    const page = pdf.addPage([595.28, 841.89]);
    page.drawRectangle({ x: 0, y: 790, width: 595.28, height: 52, color: accent });
    page.drawText('SHEAF QA FIXTURE', {
      x: 48,
      y: 806,
      size: 14,
      font: bold,
      color: rgb(1, 1, 1),
    });
    page.drawText(name, { x: 48, y: 700, size: 28, font: bold, color: rgb(0.08, 0.1, 0.08) });
    page.drawText(`Page ${index + 1} of ${pages}`, {
      x: 48,
      y: 660,
      size: 14,
      font,
      color: rgb(0.35, 0.4, 0.35),
    });
    for (let line = 0; line < 8; line += 1) {
      page.drawRectangle({
        x: 48,
        y: 600 - line * 26,
        width: 300 + ((line * 41) % 150),
        height: 8,
        color: rgb(0.88, 0.87, 0.82),
      });
    }
    page.drawText('Generated locally for browser QA — no real data.', {
      x: 48,
      y: 60,
      size: 9,
      font,
      color: rgb(0.45, 0.48, 0.45),
    });
  }

  await writeFile(`${output}/${name}`, await pdf.save());
}

await mkdir(output, { recursive: true });
await makePdf('sample-a.pdf', 4, rgb(0.09, 0.54, 0.38));
await makePdf('sample-b.pdf', 2, rgb(0.15, 0.2, 0.16));
console.log(`Fixtures written to ${output}`);
