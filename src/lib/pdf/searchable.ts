import { loadPdfLib } from './pdf-lib-lazy';
import type { EditableLine } from './edit';
import { sanitizeEditableText } from './edit';
import { PdfError } from './errors';
import { sealPdf } from './io';

/**
 * Adds an invisible Helvetica text layer over OCR-recognised lines. The page
 * image stays untouched, but the words become selectable and searchable.
 * WinAnsi only — complex scripts are replaced with readable placeholders.
 */
export async function addInvisibleTextLayer(
  input: Uint8Array,
  pageLines: Record<number, EditableLine[]>,
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, degrees } = await loadPdfLib();
  const pdf = await PDFDocument.load(input, { updateMetadata: false });
  const pages = pdf.getPages();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  let added = 0;

  for (const [key, lines] of Object.entries(pageLines)) {
    const pageNumber = Number(key);
    const page = pages[pageNumber - 1];
    if (!page) continue;
    // Lines arrive in page user space (ocr.ts maps the displayed OCR boxes
    // back through `/Rotate`), so the text must be rotated by the same
    // page rotation to run along the scanned line as displayed.
    const rotation = ((Math.round(page.getRotation().angle) % 360) + 360) % 360;
    const pageRotation = rotation === 90 || rotation === 180 || rotation === 270 ? rotation : 0;
    for (const line of lines) {
      const text = sanitizeEditableText(line.text).trim();
      if (!text) continue;
      const size = Math.max(5, Math.min(72, line.fontSize));
      // pdf-lib manages font resources internally. Drawing at zero opacity
      // keeps the text operators (and therefore search) without changing the
      // visible page.
      page.drawText(text, {
        x: line.x,
        y: line.y,
        size,
        font,
        opacity: 0,
        rotate: degrees(pageRotation),
      });
      added += 1;
    }
  }

  if (!added) throw new PdfError('No recognisable text was found to add.', 'empty');
  return sealPdf(pdf, 'Searchable PDF');
}
