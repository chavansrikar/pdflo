import { PdfError } from '@/lib/pdf/errors';
import { safeBaseName } from '@/lib/format';
import { htmlToPdf } from './html-layout';

const MAX_WORD_BYTES = 50 * 1024 * 1024;

type MammothResult = {
  value: string;
  messages: Array<{ type: string; message: string }>;
};

type MammothInput = { arrayBuffer: ArrayBuffer } | { buffer: Uint8Array };

type MammothApi = {
  convertToHtml: (input: MammothInput) => Promise<MammothResult>;
};

async function loadMammoth(): Promise<MammothApi> {
  const module = (await import('mammoth')) as unknown as MammothApi & { default?: MammothApi };
  return module.default ?? module;
}

/**
 * Converts a .docx file to PDF by letting mammoth turn the document into
 * semantic HTML and laying that HTML out with the shared layout engine.
 * Older binary .doc files are rejected with a clear message.
 */
export async function wordToPdf(file: File): Promise<Uint8Array> {
  if (!/\.docx$/i.test(file.name)) {
    if (/\.doc$/i.test(file.name)) {
      throw new PdfError(
        'Only .docx files are supported. Open the file in Word, save it as .docx, then try again.',
        'unsupported',
      );
    }
    throw new PdfError('Choose a Word .docx file.', 'unsupported');
  }

  if (file.size === 0) {
    throw new PdfError('That file is empty. Choose a Word document with content.', 'empty');
  }
  if (file.size > MAX_WORD_BYTES) {
    throw new PdfError(
      'This Word file is larger than the 50 MB limit. Compress or split it first.',
      'too-large',
    );
  }

  let mammoth: MammothApi;
  try {
    mammoth = await loadMammoth();
  } catch {
    throw new PdfError('The Word converter could not be loaded. Reload the page and try again.', 'internal');
  }

  let result: MammothResult;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    // The Node build of mammoth reads paths or Buffers; the browser build
    // reads ArrayBuffers. Pass whichever this runtime understands.
    const NodeBuffer = (globalThis as { Buffer?: { from: (value: Uint8Array) => Uint8Array } })
      .Buffer;
    const input: MammothInput =
      typeof window === 'undefined' && NodeBuffer
        ? { buffer: NodeBuffer.from(bytes) }
        : { arrayBuffer: bytes.buffer.slice(0) as ArrayBuffer };
    result = await mammoth.convertToHtml(input);
  } catch {
    throw new PdfError(
      'This Word file could not be read. It may be damaged or saved in an unsupported format.',
      'invalid',
    );
  }

  if (!result.value.trim()) {
    throw new PdfError('This Word file has no readable text.', 'empty');
  }

  return htmlToPdf(result.value, {
    title: safeBaseName(file.name.replace(/\.docx$/i, '')) || 'Word document',
  });
}
