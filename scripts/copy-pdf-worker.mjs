import { copyFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';

// pdf.js and tesseract.js need their workers and model assets available as
// static files. Copy them out of node_modules at install/build time so the app
// never depends on a CDN at runtime.
const root = process.cwd();
const publicDir = path.join(root, 'public');

async function copyAsset(source, destination, label) {
  try {
    await access(source);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(source, destination);
    console.log(`[sheaf] copied ${label} to public/`);
  } catch {
    console.warn(`[sheaf] ${label} not found; skipping copy (run npm install first).`);
  }
}

const pdfWorker = path.join(root, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs');
await copyAsset(pdfWorker, path.join(publicDir, 'pdf.worker.min.mjs'), 'pdf.worker.min.mjs');

// OCR: the worker, the three LSTM-only cores it can pick between (plain, SIMD,
// and relaxed SIMD), and the compact Latin-script models. All are served locally.
const tesseractRoot = path.join(root, 'node_modules', 'tesseract.js');
const coreRoot = path.join(root, 'node_modules', 'tesseract.js-core');
const OCR_LANGS = ['eng', 'deu', 'fra', 'spa', 'por'];

await copyAsset(
  path.join(tesseractRoot, 'dist', 'worker.min.js'),
  path.join(publicDir, 'tesseract', 'worker.min.js'),
  'tesseract worker',
);

for (const core of [
  'tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js',
]) {
  await copyAsset(
    path.join(coreRoot, core),
    path.join(publicDir, 'tesseract', 'core', core),
    `tesseract ${core}`,
  );
}

for (const lang of OCR_LANGS) {
  await copyAsset(
    path.join(root, 'node_modules', '@tesseract.js-data', lang, '4.0.0_best_int', `${lang}.traineddata.gz`),
    path.join(publicDir, 'tesseract', 'lang', `${lang}.traineddata.gz`),
    `${lang} OCR model`,
  );
}
