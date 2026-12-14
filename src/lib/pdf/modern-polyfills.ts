/**
 * pdfjs-dist v6 (main + worker bundles) calls modern built-ins directly:
 * `Promise.try`, `Uint8Array.prototype.toHex`, and
 * `Map.prototype.getOrInsertComputed`. These are missing on Node 22 (CI),
 * older Safari versions, and some bundled runtimes, which turned them into
 * unhandled `TypeError`s — most visibly making the redact-verify unit tests
 * time out on CI while passing on newer local Node.
 *
 * This module installs minimal spec-shaped polyfills on import and is a
 * no-op wherever the APIs exist natively. Import it (side-effect only)
 * from every module that dynamically loads pdfjs-dist, before that import.
 */

type PromiseTry = (fn: (...args: never[]) => unknown, ...args: never[]) => Promise<unknown>;

const promiseCtor = Promise as unknown as { try?: PromiseTry };
if (typeof promiseCtor.try !== 'function') {
  const impl = (fn: (...args: never[]) => unknown, ...args: never[]) =>
    Promise.resolve().then(() => fn(...args));
  promiseCtor.try = impl as unknown as NonNullable<typeof promiseCtor.try>;
}

const uint8Proto = Uint8Array.prototype as unknown as {
  toHex?: () => string;
  fromHex?: unknown;
};
if (typeof uint8Proto.toHex !== 'function') {
  uint8Proto.toHex = function (this: Uint8Array): string {
    let out = '';
    for (const byte of this) out += byte.toString(16).padStart(2, '0');
    return out;
  };
}

const uint8Ctor = Uint8Array as unknown as {
  fromHex?: (hex: string) => Uint8Array;
};
if (typeof uint8Ctor.fromHex !== 'function') {
  uint8Ctor.fromHex = (hex: string): Uint8Array => {
    if (hex.length % 2 !== 0) throw new SyntaxError('Hex string must have even length');
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return bytes;
  };
}

function installMapComputed(ctor: unknown, label: string): void {
  const proto = (ctor as { prototype: Record<string, unknown> }).prototype;
  if (typeof proto.getOrInsertComputed !== 'function') {
    proto.getOrInsertComputed = function (
      this: Map<unknown, unknown>,
      key: unknown,
      callback: (key: unknown) => unknown,
    ) {
      if (!this.has(key)) this.set(key, callback(key));
      return this.get(key);
    };
  }
  if (typeof proto.getOrInsert !== 'function') {
    proto.getOrInsert = function (this: Map<unknown, unknown>, key: unknown, value: unknown) {
      if (!this.has(key)) this.set(key, value);
      return this.get(key);
    };
  }
  void label;
}

installMapComputed(Map, 'Map');
installMapComputed(WeakMap, 'WeakMap');

export {};
