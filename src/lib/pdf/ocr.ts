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
  /** Displayed (pdf.js viewport) width in PDF points: sides swap at 90/270°. */
  width: number;
  /** Displayed (pdf.js viewport) height in PDF points. */
  height: number;
  /** Page `/Rotate` in degrees (normalised to 0/90/180/270 here). */
  rotation: number;
};

type RightAngle = 0 | 90 | 180 | 270;

/** Page box in unrotated user space, as annotate.ts's display helpers expect. */
type LocalBox = { width: number; height: number; rotation: RightAngle };

function normalizeRotation(value: number): RightAngle {
  const normalized = ((Math.round(value) % 360) + 360) % 360;
  return normalized === 90 || normalized === 180 || normalized === 270 ? normalized : 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Width/height as displayed (copied pattern from annotate.ts). */
function displaySize(box: LocalBox): { width: number; height: number } {
  return box.rotation % 180 === 0
    ? { width: box.width, height: box.height }
    : { width: box.height, height: box.width };
}

/**
 * Maps a top-left display point into page user space relative to the crop
 * box, undoing `/Rotate` (annotate.ts `displayPointToLocal` pattern). The
 * OCR geometry carries no CropBox offset, so the result is relative to the
 * crop box's origin, matching what the pdf.js viewport measures.
 */
function displayPointToLocal(
  xDisplay: number,
  yDisplay: number,
  box: LocalBox,
): { x: number; y: number } {
  const display = displaySize(box);
  const left = clamp(xDisplay, 0, display.width);
  const bottom = clamp(display.height - yDisplay, 0, display.height);
  switch (box.rotation) {
    case 90:
      return { x: box.width - bottom, y: left };
    case 180:
      return { x: box.width - left, y: box.height - bottom };
    case 270:
      return { x: bottom, y: box.height - left };
    default:
      return { x: left, y: bottom };
  }
}

/**
 * Maps OCR coordinates (canvas pixels, top-left origin) to PDF points
 * (bottom-left origin, page user space). Keeping this conversion pure makes
 * it testable and keeps tesseract details out of the React component.
 *
 * Coordinate chain (SearchablePdfTool): `page.getViewport({ scale })` with
 * no explicit rotation uses the page's `/Rotate`, so the rendered canvas —
 * and the caller's `geometry.width/height` (the scale-1 viewport) — are in
 * displayed orientation. Tesseract boxes are therefore display-space
 * pixels. We scale them to displayed PDF points, then map the baseline
 * point and the box corners through the rotation into user space, so the
 * invisible text layer (pdf-lib, user space) lands on the scanned line.
 * At 90/270° the transformed width/height swap accordingly.
 */
export function ocrBlocksToEditableLines(
  blocks: OcrBlock[],
  canvas: { width: number; height: number },
  geometry: OcrGeometry,
): EditableLine[] {
  const rotation = normalizeRotation(geometry.rotation);
  // `geometry` is the displayed size; recover the unrotated user-space box.
  const localBox: LocalBox = {
    width: rotation === 90 || rotation === 270 ? geometry.height : geometry.width,
    height: rotation === 90 || rotation === 270 ? geometry.width : geometry.height,
    rotation,
  };
  const scaleX = geometry.width / canvas.width;
  const scaleY = geometry.height / canvas.height;
  // Reading order is display top-to-bottom, left-to-right; keep it as the
  // sort key so transformed user-space coordinates (which run bottom-up or
  // sideways on rotated pages) do not scramble the text order.
  const lines: Array<{ line: EditableLine; displayTop: number; displayLeft: number }> = [];

  for (const block of blocks) {
    for (const paragraph of block.paragraphs) {
      for (const ocrLine of paragraph.lines) {
        const text = ocrLine.text.replace(/\s+/g, ' ').trim();
        if (!text) continue;

        const thickness = Math.max(4, (ocrLine.bbox.y1 - ocrLine.bbox.y0) * scaleY);
        // tesseract's rowHeight tracks the original line box better than the
        // ink bbox for all-caps and short lines.
        const rowHeight = Math.max(0, (ocrLine.rowAttributes?.rowHeight ?? 0) * scaleY);
        const fallbackSize = thickness * (/[a-z]/.test(text) ? 1.15 : 1.32);
        const fontSize = Math.max(6, rowHeight > 0 ? rowHeight * 1.07 : fallbackSize);
        // The reported baseline is more reliable than the bbox bottom when a
        // line has descenders. Canvas y is measured from the displayed top.
        const baselineTop = (ocrLine.baseline?.y0 ?? ocrLine.bbox.y1) * scaleY;

        const displayLeft = ocrLine.bbox.x0 * scaleX;
        const displayTop = ocrLine.bbox.y0 * scaleY;
        const displayRight = ocrLine.bbox.x1 * scaleX;
        const displayBottom = ocrLine.bbox.y1 * scaleY;

        const baseline = displayPointToLocal(displayLeft, baselineTop, localBox);
        const firstCorner = displayPointToLocal(displayLeft, displayTop, localBox);
        const secondCorner = displayPointToLocal(displayRight, displayBottom, localBox);

        lines.push({
          displayTop,
          displayLeft,
          line: {
            text,
            x: baseline.x,
            y: baseline.y,
            width: Math.max(1, Math.abs(secondCorner.x - firstCorner.x)),
            height: Math.max(4, Math.abs(secondCorner.y - firstCorner.y)),
            fontSize,
          },
        });
      }
    }
  }

  return lines
    .sort((a, b) => a.displayTop - b.displayTop || a.displayLeft - b.displayLeft)
    .map((entry) => entry.line);
}
