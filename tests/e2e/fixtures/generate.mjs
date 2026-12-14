/**
 * Regenerates the small, deterministic fixtures used by the Playwright matrix.
 *
 *   node tests/e2e/fixtures/generate.mjs
 *
 * All fixtures are tiny (< 50 KB) and are committed so CI never needs to
 * build them. The PDFs deliberately contain a text layer, one blank page, and
 * a unique marker string that the network-guard test looks for. No fixture
 * contains real user data.
 */
import { writeFile, copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { PDFDocument, StandardFonts, PDFArray, PDFDict, PDFName, PDFNumber, PDFString } from '@cantoo/pdf-lib';
import JSZip from 'jszip';
import { Document, Packer, Paragraph } from 'docx';

const dir = path.dirname(fileURLToPath(import.meta.url));
const marker = 'PDFNEST_E2E_MARKER_7f3a9c';

await mkdir(dir, { recursive: true });

async function write(name, data) {
  await writeFile(path.join(dir, name), data);
  console.log(`  ${name} (${data.length} bytes)`);
}

// --- PDFs -------------------------------------------------------------------
{
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page1 = pdf.addPage([612, 792]);
  page1.drawText('PDFNest E2E fixture', { x: 60, y: 720, size: 20, font });
  page1.drawText(`${marker} - page 1 of 3`, { x: 60, y: 680, size: 11, font });
  pdf.addPage([612, 792]); // intentionally blank, for remove-blank-pages
  const page3 = pdf.addPage([612, 792]);
  page3.drawText(`${marker} - page 3 of 3`, { x: 60, y: 680, size: 11, font });
  await write('sample.pdf', await pdf.save());
}

{
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([612, 792]);
  page.drawText(`${marker} - revised document`, { x: 60, y: 700, size: 12, font });
  page.drawText('A second page for merge and interleave.', { x: 60, y: 670, size: 11, font });
  const page2 = pdf.addPage([612, 792]);
  page2.drawText(`${marker} - revised page 2`, { x: 60, y: 700, size: 11, font });
  await write('sample-b.pdf', await pdf.save());
}
{
  // Bookmarked 3-page PDF for split-by-bookmarks: outline at pages 1/2/3.
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 3; i++) {
    const page = pdf.addPage([612, 792]);
    page.drawText(`${marker} - chapter page ${i}`, { x: 60, y: 680, size: 11, font });
  }
  const context = pdf.context;
  const outlines = context.register(PDFDict.withContext(context));
  const titles = ['Chapter One', 'Chapter Two', 'Chapter Three'];
  const items = titles.map((title, i) => {
    const item = PDFDict.withContext(context);
    const ref = context.register(item);
    const dest = PDFArray.withContext(context);
    dest.push(pdf.getPage(i).ref);
    dest.push(PDFName.of('Fit'));
    item.set(PDFName.of('Title'), PDFString.of(title));
    item.set(PDFName.of('Parent'), outlines);
    item.set(PDFName.of('Dest'), dest);
    return { item, ref };
  });
  items.forEach(({ item }, i) => {
    if (items[i - 1]) item.set(PDFName.of('Prev'), items[i - 1].ref);
    if (items[i + 1]) item.set(PDFName.of('Next'), items[i + 1].ref);
  });
  const outlinesDict = context.lookup(outlines);
  outlinesDict.set(PDFName.of('Type'), PDFName.of('Outlines'));
  outlinesDict.set(PDFName.of('First'), items[0].ref);
  outlinesDict.set(PDFName.of('Last'), items.at(-1).ref);
  outlinesDict.set(PDFName.of('Count'), PDFNumber.of(items.length));
  pdf.catalog.set(PDFName.of('Outlines'), outlines);
  await write('bookmarked.pdf', await pdf.save());
}


{
  // PDF with two embedded files, for the pdf-attachments tool.
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([612, 792]);
  page.drawText(`${marker} - with attachments`, { x: 60, y: 700, size: 12, font });
  await pdf.attach(new TextEncoder().encode('attached invoice payload'), 'invoice.txt', { mimeType: 'text/plain' });
  await pdf.attach(new Uint8Array([10, 20, 30, 40]), 'data.bin', { mimeType: 'application/octet-stream' });
  await write('with-attachments.pdf', await pdf.save());
}

{
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([612, 792]);
  page.drawText('Fillable fixture', { x: 60, y: 720, size: 16, font });
  const form = pdf.getForm();
  const name = form.createTextField('FullName');
  name.addToPage(page, { x: 60, y: 650, width: 260, height: 28 });
  name.setText('');
  const check = form.createCheckBox('Subscribe');
  check.addToPage(page, { x: 60, y: 600, width: 20, height: 20 });
  form.updateFieldAppearances(font);
  await write('form.pdf', await pdf.save());
}

{
  const source = await PDFDocument.load(await (await import('node:fs/promises')).readFile(path.join(dir, 'sample.pdf')));
  source.encrypt({
    userPassword: 'e2epass',
    ownerPassword: 'e2eowner',
    permissions: {
      printing: true,
      copying: true,
      modifying: true,
      annotating: true,
      fillingForms: true,
      documentAssembly: true,
      contentAccessibility: true,
    },
    algorithm: 'AES-256',
  });
  await write('protected.pdf', await source.save({ useObjectStreams: true }));
}

// --- Image ------------------------------------------------------------------
{
  // 1x1 opaque PNG. Small on purpose: image tools only need a decodable image.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WnZl9sAAAAASUVORK5CYII=',
    'base64',
  );
  await write('sample.png', png);
}

// --- Word -------------------------------------------------------------------
{
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ text: 'PDFNest E2E document' }),
          new Paragraph({ text: `${marker} - a real docx paragraph.` }),
        ],
      },
    ],
  });
  const buffer = await Packer.toBuffer(doc);
  await write('sample.docx', buffer);
}

// --- Text based inputs -------------------------------------------------------
await write('sample.csv', 'Name,Score,Note\nAlpha,12,first\nBeta,1.5,second\nGamma,007,leading zero\n');
await write(
  'sample.html',
  `<!doctype html><html><head><meta charset="utf-8"><title>${marker}</title></head><body><h1>PDFNest E2E page</h1><p>${marker}</p></body></html>\n`,
);
await write('sample.txt', `PDFNest E2E text.\n${marker}\nSecond line with words and spaces.\n`);
await write('sample.md', `# PDFNest E2E\n\n${marker}\n\n- First item\n- Second item\n`);

// --- Excel (minimal but reader-compatible OOXML) -----------------------------
{
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="Fixture" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`,
  );
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetData>
<row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c><c r="B1" t="inlineStr"><is><t>Score</t></is></c></row>
<row r="2"><c r="A2" t="inlineStr"><is><t>${marker}</t></is></c><c r="B2"><v>12</v></c></row>
</sheetData>
</worksheet>`,
  );
  await write('sample.xlsx', await zip.generateAsync({ type: 'nodebuffer' }));
}

// --- PowerPoint (real template + one text shape) ----------------------------
{
  const template = await (await import('node:fs/promises')).readFile(
    path.resolve(dir, '../../../public/templates/sheaf-16x9.pptx'),
  );
  const zip = await JSZip.loadAsync(template);
  const slide = await zip.file('ppt/slides/slide1.xml').async('string');
  const shape = `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Fixture title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="914400"/><a:ext cx="6858000" cy="1143000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="2800"/><a:t>PDFNest E2E deck - ${marker}</a:t></a:r></a:p></p:txBody></p:sp>`;
  zip.file('ppt/slides/slide1.xml', slide.replace('</p:spTree>', `${shape}</p:spTree>`));
  await write('sample.pptx', await zip.generateAsync({ type: 'nodebuffer' }));
}

// --- Inputs used by the negative cases --------------------------------------
{
  const pdf = await PDFDocument.create();
  pdf.addPage([612, 792]); // no text layer at all
  await write('blank.pdf', await pdf.save());
}
await write('invalid.pdf', Buffer.from('%PDF-1.7\nthis is not a real PDF\n%%EOF\n'));
await write('empty.pdf', Buffer.alloc(0));

// Confirm the protected fixture really is encrypted with the expected password.
const encrypted = await PDFDocument.load(await (await import('node:fs/promises')).readFile(path.join(dir, 'protected.pdf')), {
  password: 'e2epass',
});
if (encrypted.getPageCount() !== 3) throw new Error('Protected fixture did not decrypt to 3 pages');

console.log(`Fixtures written to ${dir}`);
