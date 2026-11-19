import { copyFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';

// pdf.js needs its worker available as a static asset. Copy it out of
// node_modules at install/build time so we never depend on a CDN.
const root = process.cwd();
const source = path.join(root, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs');
const destination = path.join(root, 'public', 'pdf.worker.min.mjs');

try {
  await access(source);
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(source, destination);
  console.log('[sheaf] copied pdf.worker.min.mjs to public/');
} catch {
  console.warn('[sheaf] pdfjs-dist worker not found; skipping copy (run npm install first).');
}
