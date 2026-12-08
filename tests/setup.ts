// pdf.js v6 uses Promise.try, which Node 22 and some older browsers lack.
// Tests run the same code path as the browser, so provide the small shim here.
if (typeof (Promise as PromiseConstructor & { try?: unknown }).try !== 'function') {
  Object.defineProperty(Promise, 'try', {
    configurable: true,
    writable: true,
    value: <T>(callback: (...args: unknown[]) => T | PromiseLike<T>, ...args: unknown[]) =>
      new Promise<T>((resolve) => resolve(callback(...args))),
  });
}

// pdf.js v6 also uses the new Uint8Array base64/hex helpers. Node 22 has not
// shipped them yet; browsers current in 2026 have. Keep the test runtime
// aligned with the browser.
type ByteArrayHelpers = {
  toHex?: () => string;
  toBase64?: () => string;
};
const bytePrototype = Uint8Array.prototype as unknown as ByteArrayHelpers;
if (typeof bytePrototype.toHex !== 'function') {
  Object.defineProperty(bytePrototype, 'toHex', {
    configurable: true,
    writable: true,
    value(this: Uint8Array) {
      return Buffer.from(this).toString('hex');
    },
  });
}
if (typeof bytePrototype.toBase64 !== 'function') {
  Object.defineProperty(bytePrototype, 'toBase64', {
    configurable: true,
    writable: true,
    value(this: Uint8Array) {
      return Buffer.from(this).toString('base64');
    },
  });
}

