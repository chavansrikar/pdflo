import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const workerSource = join(root, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js');
const coreSource = join(root, 'node_modules', 'tesseract.js-core');
const target = join(root, 'public', 'ocr');

if (!existsSync(workerSource) || !existsSync(coreSource)) {
  console.warn('[sheaf] Tesseract assets are not installed; skipping public/ocr.');
  process.exit(0);
}

mkdirSync(target, { recursive: true });

function copyIfChanged(source, destination) {
  if (existsSync(destination)) {
    const from = statSync(source);
    const to = statSync(destination);
    if (from.size === to.size && to.mtimeMs >= from.mtimeMs) return;
  }
  copyFileSync(source, destination);
}

copyIfChanged(workerSource, join(target, 'worker.min.js'));

let copied = 1;
for (const name of readdirSync(coreSource)) {
  // OCR always initialises Tesseract with OEM.LSTM_ONLY, so only the LSTM
  // core variants can be selected. Copying all cores would add ~50 MB.
  if (!/^tesseract-core(?:-simd|-relaxedsimd)?-lstm\.(?:wasm|wasm\.js)$/.test(name)) continue;
  copyIfChanged(join(coreSource, name), join(target, name));
  copied += 1;
}

for (const [license, name] of [
  [join(root, 'node_modules', 'tesseract.js', 'LICENSE.md'), 'TESSERACT.JS-LICENSE.md'],
  [join(coreSource, 'LICENSE'), 'TESSERACT-CORE-LICENSE'],
]) {
  if (existsSync(license)) copyIfChanged(license, join(target, name));
}

console.log(`[sheaf] OCR assets ready in public/ocr (${copied} runtime files).`);
