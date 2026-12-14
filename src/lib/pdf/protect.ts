import type { PdfInput } from '@/types/pdf';
import { PdfError } from './errors';

export type ProtectOptions = {
  userPassword: string;
  ownerPassword?: string;
  allowPrinting?: boolean;
  allowCopying?: boolean;
  allowModifying?: boolean;
  allowAnnotating?: boolean;
};

const MIN_PASSWORD_LENGTH = 8;

function looksEncrypted(error: unknown): boolean {
  return error instanceof Error && /encrypt|password/i.test(error.message);
}

/**
 * Encrypts a PDF with AES-256 and the requested permissions. The password is
 * used only in memory and is never logged, stored, or sent anywhere.
 */
export async function protectPdf(input: PdfInput, options: ProtectOptions): Promise<Uint8Array> {
  const userPassword = options.userPassword ?? '';
  if (userPassword.length < MIN_PASSWORD_LENGTH || !userPassword.trim()) {
    throw new PdfError('Use a password with at least 8 characters.', 'invalid');
  }

  // Reusing the open password as the owner password keeps the file usable by
  // its owner without generating a second secret the UI cannot show.
  const ownerPassword = options.ownerPassword?.trim() ? options.ownerPassword : userPassword;

  const { PDFDocument } = await import('@cantoo/pdf-lib');

  let document;
  try {
    document = await PDFDocument.load(input.data, { updateMetadata: false });
  } catch (error) {
    if (looksEncrypted(error)) {
      throw new PdfError(
        'This PDF is already password-protected. Unlock it first, then protect the clean copy.',
        'encrypted',
      );
    }
    throw new PdfError(
      'This PDF could not be read. It may be damaged or use an encryption method this browser does not support.',
      'invalid',
    );
  }

  try {
    document.encrypt({
      userPassword,
      ownerPassword,
      permissions: {
        // @cantoo/pdf-lib accepts `boolean | 'lowResolution' |
        // 'highResolution'` (UserPermissions.printing). Plain `true` only
        // sets the low-resolution print bit (bit 3), so map "allowed" to
        // 'highResolution' (bits 3 + 11) instead.
        printing: (options.allowPrinting ?? true) ? 'highResolution' : false,
        copying: options.allowCopying ?? true,
        modifying: options.allowModifying ?? true,
        annotating: options.allowAnnotating ?? true,
        // Filling forms and assembling pages are editing operations, so they
        // follow the modify permission. Accessibility extraction stays on so
        // screen readers can still read the protected file.
        fillingForms: options.allowModifying ?? true,
        documentAssembly: options.allowModifying ?? true,
        contentAccessibility: true,
      },
      algorithm: 'AES-256',
    });

    return await document.save({ useObjectStreams: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/random|crypto/i.test(message)) {
      throw new PdfError(
        'This browser could not generate the secure randomness needed for encryption. Try a current browser or a different device.',
        'unsupported',
      );
    }
    throw new PdfError(
      'The PDF could not be encrypted. Try a smaller file or a different browser.',
      'internal',
    );
  }
}
