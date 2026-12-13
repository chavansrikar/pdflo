import type { NamedBytes } from '@/types/pdf';

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function bytesToBlob(data: Uint8Array, mime = 'application/pdf'): Blob {
  // Copy into a fresh ArrayBuffer so the Blob never references a detached
  // buffer that pdf.js may have transferred.
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  return new Blob([copy], { type: mime });
}

export function downloadBytes(data: Uint8Array, filename: string, mime = 'application/pdf'): void {
  downloadBlob(bytesToBlob(data, mime), filename);
}

function uniqueName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : '';
  let counter = 2;
  let candidate = `${base}-${counter}${extension}`;
  while (used.has(candidate)) {
    counter += 1;
    candidate = `${base}-${counter}${extension}`;
  }
  used.add(candidate);
  return candidate;
}

// These formats are already compressed, so DEFLATE would burn CPU for ~0 gain.
const ALREADY_COMPRESSED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.zip', '.pdf']);

function compressionFor(name: string): { compression: 'STORE' } | { compression: 'DEFLATE'; compressionOptions: { level: number } } {
  const base = name.slice(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
  const dot = base.lastIndexOf('.');
  const extension = dot > 0 ? base.slice(dot).toLowerCase() : '';
  return ALREADY_COMPRESSED_EXTENSIONS.has(extension)
    ? { compression: 'STORE' }
    : { compression: 'DEFLATE', compressionOptions: { level: 6 } };
}

export async function makeZip(
  files: NamedBytes[],
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const used = new Set<string>();
  for (const file of files) {
    zip.file(uniqueName(file.name, used), file.data, compressionFor(file.name));
  }
  return zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    },
    (metadata) => onProgress?.(metadata.percent),
  );
}
