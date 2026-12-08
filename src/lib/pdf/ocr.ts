import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, type PDFFont } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';
import { canvasToJpegBytes, openPdfDocument, renderPdfPage } from './render';

export const OCR_LANGUAGES = [
  { code: 'eng', label: 'English' },
  { code: 'spa', label: 'Spanish' },
  { code: 'fra', label: 'French' },
  { code: 'deu', label: 'German' },
  { code: 'ita', label: 'Italian' },
  { code: 'por', label: 'Portuguese' },
  { code: 'nld', label: 'Dutch' },
  { code: 'pol', label: 'Polish' },
  { code: 'tur', label: 'Turkish' },
  { code: 'rus', label: 'Russian' },
] as const;

export type OcrLanguage = (typeof OCR_LANGUAGES)[number]['code'];

export type OcrOptions = { language?: OcrLanguage; dpi?: number };

export type OcrPage = { page: number; text: string; confidence: number };

export type OcrResult = {
  bytes: Uint8Array;
  pages: OcrPage[];
  text: string;
  /** True when an invisible word layer was written into the PDF. */
  searchable: boolean;
  note: string;
};

export type OcrProgress = (done: number, total: number, label?: string) => void;

type Bbox = { x0: number; y0: number; x1: number; y1: number };
type OcrWord = { text: string; bbox: Bbox };
type OcrLine = { words: OcrWord[] };
type OcrParagraph = { lines: OcrLine[] };
type OcrBlock = { paragraphs: OcrParagraph[] };
type OcrData = { text: string; confidence: number; blocks: OcrBlock[] | null };
type OcrWorker = {
  recognize: (
    image: HTMLCanvasElement,
    options: Record<string, never>,
    output: { blocks: boolean; text: boolean },
  ) => Promise<{ data: OcrData }>;
  terminate: () => Promise<unknown>;
};
type TesseractModule = {
  createWorker: (
    langs: string,
    oem: number,
    options: Record<string, unknown>,
  ) => Promise<OcrWorker>;
  OEM: { LSTM_ONLY: number };
};

const MAX_OCR_PAGES = 40;
const FONT_URL = '/fonts/NotoSans-Regular.ttf';
const DEFAULT_NOTE =
  'The pages are images with an invisible text layer. Search and copy work, but exact character positions may drift, especially on rotated or low-quality scans.';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function validLanguage(language: string): language is OcrLanguage {
  return OCR_LANGUAGES.some((entry) => entry.code === language);
}

async function loadFont(): Promise<Uint8Array> {
  const response = await fetch(FONT_URL);
  if (!response.ok) throw new Error('font unavailable');
  return new Uint8Array(await response.arrayBuffer());
}

/**
 * Runs Tesseract on every page and writes an invisible word layer over a page
 * image. Browser-only: pdf.js, Tesseract, and canvases are required. The PDF
 * itself never leaves the tab; the public language model is downloaded on
 * first use.
 */
export async function ocrPdf(
  input: PdfInput,
  options: OcrOptions = {},
  onProgress?: OcrProgress,
): Promise<OcrResult> {
  const language = options.language ?? 'eng';
  if (!validLanguage(language)) {
    throw new PdfError('Choose one of the supported OCR languages.', 'unsupported');
  }

  const source = await loadPdf(input.data);
  const total = source.getPageCount();
  if (!total) throw new PdfError('This PDF has no pages.', 'empty');
  if (total > MAX_OCR_PAGES) {
    throw new RangeError(`OCR ${MAX_OCR_PAGES} pages or fewer at a time. Split the PDF first.`);
  }

  const dpi = Math.min(250, Math.max(150, Math.round(options.dpi ?? 200)));
  const output = await PDFDocument.create();
  const font = await (async (): Promise<PDFFont | null> => {
    try {
      output.registerFontkit(fontkit);
      return await output.embedFont(await loadFont(), { subset: true });
    } catch {
      return null;
    }
  })();

  let worker: OcrWorker | null = null;
  let rendered: Awaited<ReturnType<typeof openPdfDocument>> | null = null;
  const pages: OcrPage[] = [];
  let searchable = Boolean(font);

  try {
    rendered = await openPdfDocument(input.data);
    onProgress?.(0, total, 'Loading the OCR engine…');

    const tesseract = (await import('tesseract.js')) as unknown as TesseractModule;
    worker = await tesseract.createWorker(language, tesseract.OEM.LSTM_ONLY, {
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr',
      langPath: 'https://tessdata.projectnaptha.com/4.0.0',
      cacheMethod: 'write',
      logger: (message: { status?: string; progress?: number }) => {
        if (!message.status) return;
        const percent = Math.round((message.progress ?? 0) * 100);
        onProgress?.(0, total, `${message.status}${percent ? ` ${percent}%` : ''}…`);
      },
    });

    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      onProgress?.(pageNumber - 1, total, `Recognising page ${pageNumber} of ${total}…`);
      const page = await rendered.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const { canvas } = await renderPdfPage(page, dpi / 72);
      page.cleanup();

      const response = await worker.recognize(canvas, {}, { blocks: true, text: true });
      const jpeg = await canvasToJpegBytes(canvas, 0.88);
      const scaleX = base.width / canvas.width;
      const scaleY = base.height / canvas.height;

      const embedded = await output.embedJpg(jpeg);
      const outputPage = output.addPage([base.width, base.height]);
      outputPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: base.width,
        height: base.height,
      });

      if (font && response.data.blocks) {
        for (const block of response.data.blocks) {
          for (const paragraph of block.paragraphs) {
            for (const line of paragraph.lines) {
              for (const word of line.words) {
                const text = word.text.trim();
                if (!text) continue;
                const size = clamp((word.bbox.y1 - word.bbox.y0) * scaleY * 0.95, 3, 60);
                const x = word.bbox.x0 * scaleX;
                const y = base.height - word.bbox.y1 * scaleY;
                try {
                  outputPage.drawText(text, {
                    x,
                    y,
                    size,
                    font,
                    opacity: 0,
                  });
                } catch {
                  // A glyph outside the bundled font cannot be placed in the
                  // invisible layer. The page image and plain text remain.
                  searchable = false;
                }
              }
            }
          }
        }
      } else if (!response.data.blocks) {
        searchable = false;
      }

      canvas.width = 0;
      canvas.height = 0;
      pages.push({
        page: pageNumber,
        text: response.data.text.trim(),
        confidence: Math.round(response.data.confidence),
      });
      onProgress?.(pageNumber, total, `Finished page ${pageNumber} of ${total}.`);
    }
  } catch (error) {
    if (error instanceof PdfError || error instanceof RangeError) throw error;
    const message = error instanceof Error ? error.message : '';
    if (/fetch|network|download|traineddata|lang/i.test(message)) {
      throw new PdfError(
        'The OCR language model could not be downloaded. Check your connection and try again. Your document was not uploaded.',
        'internal',
      );
    }
    throw new PdfError(
      'OCR could not finish. The scan may be too large, or the browser may be low on memory. Try a shorter PDF.',
      'internal',
    );
  } finally {
    if (worker) await worker.terminate().catch(() => undefined);
    if (rendered) await rendered.loadingTask.destroy().catch(() => undefined);
  }

  const text = pages.map((page) => page.text).join('\f');
  const note = searchable
    ? DEFAULT_NOTE
    : `${DEFAULT_NOTE} This file could not take a complete invisible layer, so use the recognised text as the reliable copy.`;

  return { bytes: await sealPdf(output, `${safeBaseName(input.name)} — OCR`), pages, text, searchable, note };
}

// Imported lazily above so Node tests never pull in the browser worker.
