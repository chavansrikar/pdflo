/**
 * Pure, browser-independent builder for the local-processing proof document.
 *
 * The caller supplies the timestamp and the SHA-256 hashes; this module never
 * reads the clock, touches the DOM, or mutates its arguments, so the output is
 * fully deterministic and unit-testable.
 */

export const PROOF_NOTE = 'No file content was sent to a server.';

/** Readable placeholder used when Web Crypto cannot hash an output. */
export const HASH_UNAVAILABLE = 'unavailable (SHA-256 is not supported in this browser)';

export type ProofFile = {
  name: string;
  size: number;
  sha256: string;
};

export type BuildProofDocumentInput = {
  tool: string;
  generatedAt: string;
  files: ProofFile[];
  uploads: number;
  notes?: string[];
};

const VERIFICATION_INSTRUCTIONS = [
  'Save this document next to the output files it lists.',
  'On each output file run `shasum -a 256 <file>` (macOS) or `sha256sum <file>` (Linux/Windows).',
  'Compare the printed hash with the matching sha256 value above: equal hashes mean the saved bytes are the bytes produced in your browser.',
  'This is a local, unsigned record generated on your device, not a server attestation.',
];

/** Encode digest bytes as a lowercase hexadecimal string. */
export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (const byte of bytes) hex += byte.toString(16).padStart(2, '0');
  return hex;
}

export function buildProofDocument({
  tool,
  generatedAt,
  files,
  uploads,
  notes,
}: BuildProofDocumentInput): string {
  const document: Record<string, unknown> = {
    product: 'sheaf - PDF Nest',
    claim: 'files processed in browser',
    uploads,
    tool,
    generatedAt,
    files: files.map((file) => ({
      name: file.name,
      size: file.size,
      sha256: file.sha256,
    })),
    note: PROOF_NOTE,
    verificationInstructions: VERIFICATION_INSTRUCTIONS,
  };
  if (notes !== undefined) document.notes = [...notes];
  return JSON.stringify(document, null, 2);
}
