import type { EditableLine } from './edit';

/** Minimal subset of tesseract.js block output that the editor consumes. */
export type OcrBbox = { x0: number; y0: number; x1: number; y1: number };

export type OcrLine = {
  text: string;
  bbox: OcrBbox;
  baseline?: { y0: number; y1: number };
  rowAttributes?: { rowHeight?: number };
};

export type OcrBlock = {
  paragraphs: Array<{ lines: OcrLine[] }>;
};

export type OcrGeometry = {
  width: number;
  height: number;
  rotation: number;
};

/**
 * Maps OCR coordinates (canvas pixels, top-left origin) to PDF points
 * (bottom-left origin). Keeping this conversion pure makes it testable and
 * keeps tesseract details out of the React component.
 */
export function ocrBlocksToEditableLines(
  blocks: OcrBlock[],
  canvas: { width: number; height: number },
  geometry: OcrGeometry,
): EditableLine[] {
  const scaleX = geometry.width / canvas.width;
  const scaleY = geometry.height / canvas.height;
  const lines: EditableLine[] = [];

  for (const block of blocks) {
    for (const paragraph of block.paragraphs) {
      for (const line of paragraph.lines) {
        const text = line.text.replace(/\s+/g, ' ').trim();
        if (!text) continue;

        const height = Math.max(4, (line.bbox.y1 - line.bbox.y0) * scaleY);
        // tesseract's rowHeight tracks the original line box better than the
        // ink bbox for all-caps and short lines.
        const rowHeight = Math.max(0, (line.rowAttributes?.rowHeight ?? 0) * scaleY);
        const fallbackSize = height * (/[a-z]/.test(text) ? 1.15 : 1.32);
        const fontSize = Math.max(6, rowHeight > 0 ? rowHeight * 1.07 : fallbackSize);
        // The reported baseline is more reliable than the bbox bottom when a
        // line has descenders.
        const baselineY = (line.baseline?.y0 ?? line.bbox.y1) * scaleY;

        lines.push({
          text,
          x: line.bbox.x0 * scaleX,
          y: geometry.height - baselineY,
          width: Math.max(1, (line.bbox.x1 - line.bbox.x0) * scaleX),
          height,
          fontSize,
        });
      }
    }
  }

  return lines.sort((a, b) => b.y - a.y || a.x - b.x);
}
