import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // pdfjs-dist v6 needs Promise.try / Uint8Array.toHex /
    // Map.getOrInsertComputed, which Node 22/24 in CI lack (local Node 26
    // has them, which hid the gap). Install the polyfills for every test
    // file, including ones that import pdfjs-dist directly.
    setupFiles: ['./src/lib/pdf/modern-polyfills.ts'],
    testTimeout: 20_000,
  },
});
