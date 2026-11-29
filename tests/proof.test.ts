import { describe, expect, it } from 'vitest';
import {
  buildProofDocument,
  bytesToHex,
  HASH_UNAVAILABLE,
  PROOF_NOTE,
  type ProofFile,
} from '@/lib/proof';

const FILES: ProofFile[] = [
  { name: 'merged.pdf', size: 2048, sha256: 'a'.repeat(64) },
  { name: 'cover.png', size: 512, sha256: 'b'.repeat(64) },
];

function parse(overrides: Partial<Parameters<typeof buildProofDocument>[0]> = {}) {
  const json = buildProofDocument({
    tool: 'merge',
    generatedAt: '2026-11-29T12:00:00.000Z',
    files: FILES,
    uploads: 0,
    ...overrides,
  });
  return { json, doc: JSON.parse(json) as Record<string, unknown> };
}

describe('buildProofDocument', () => {
  it('returns pretty JSON with the required claim, identity, and verification fields', () => {
    const { json, doc } = parse();

    expect(json).toContain('\n  "product"');
    expect(doc.product).toBe('sheaf - PDF Nest');
    expect(doc.claim).toBe('files processed in browser');
    expect(doc.tool).toBe('merge');
    expect(doc.generatedAt).toBe('2026-11-29T12:00:00.000Z');
    expect(doc.note).toBe('No file content was sent to a server.');
    expect(Array.isArray(doc.verificationInstructions)).toBe(true);
    expect((doc.verificationInstructions as string[]).length).toBeGreaterThan(0);
    expect((doc.verificationInstructions as string[]).join(' ')).toMatch(/sha256sum|shasum/);
  });

  it('reports the upload count without touching the file entries', () => {
    expect(parse({ uploads: 0 }).doc.uploads).toBe(0);
    expect(parse({ uploads: 3 }).doc.uploads).toBe(3);
  });

  it('lists every output file with name, size, and hash in order', () => {
    const { doc } = parse();
    expect(doc.files).toEqual(FILES);
    expect((doc.files as ProofFile[]).map((file) => file.name)).toEqual([
      'merged.pdf',
      'cover.png',
    ]);
    expect((doc.files as ProofFile[]).map((file) => file.size)).toEqual([2048, 512]);
    expect((doc.files as ProofFile[]).every((file) => file.sha256.length === 64)).toBe(true);
  });

  it('states the exact no-upload note even when extra notes are supplied', () => {
    const { doc } = parse({ notes: ['Hashing ran locally.'] });
    expect(doc.note).toBe(PROOF_NOTE);
    expect(doc.note).toBe('No file content was sent to a server.');
    expect(doc.notes).toEqual(['Hashing ran locally.']);
  });

  it('is pure: it never mutates inputs and is deterministic for the same arguments', () => {
    const files = FILES.map((file) => ({ ...file }));
    const notes = ['Only local bytes were read.'];
    const first = buildProofDocument({
      tool: 'split',
      generatedAt: '2026-11-29T12:00:00.000Z',
      files,
      uploads: 0,
      notes,
    });
    const second = buildProofDocument({
      tool: 'split',
      generatedAt: '2026-11-29T12:00:00.000Z',
      files,
      uploads: 0,
      notes,
    });

    expect(first).toBe(second);
    expect(files).toEqual(FILES);
    expect(notes).toEqual(['Only local bytes were read.']);
  });

  it('keeps a readable fallback hash in the document', () => {
    const { doc } = parse({
      files: [{ name: 'out.pdf', size: 10, sha256: HASH_UNAVAILABLE }],
    });
    expect((doc.files as ProofFile[])[0].sha256).toContain('unavailable');
  });
});

describe('bytesToHex', () => {
  it('encodes digest bytes as lowercase hexadecimal', () => {
    expect(bytesToHex(new Uint8Array([0, 1, 15, 16, 255]))).toBe('00010f10ff');
    expect(bytesToHex(new Uint8Array())).toBe('');
  });
});
