/**
 * pdfjs-dist v6 calls `Promise.try` in its streaming paths. The API is
 * missing on older Node 22 builds (CI) and older Safari versions, which
 * turned those calls into unhandled `TypeError`s. This tiny polyfill runs
 * on module import; it is a no-op wherever `Promise.try` exists natively.
 */
const promiseCtor = Promise as unknown as {
  try?: (fn: (...args: never[]) => unknown, ...args: never[]) => Promise<unknown>;
};

if (typeof promiseCtor.try !== 'function') {
  const impl = (fn: (...args: never[]) => unknown, ...args: never[]) =>
    Promise.resolve().then(() => fn(...args));
  promiseCtor.try = impl as unknown as NonNullable<typeof promiseCtor.try>;
}

export {};
