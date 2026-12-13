'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { EditableLine } from '@/lib/pdf/edit';
import {
  ocrBlocksToEditableLines,
  type OcrBlock,
  type OcrGeometry,
} from '@/lib/pdf/ocr';

type OcrResult = { data: { text: string; blocks: OcrBlock[] | null } };

export type OcrWorker = {
  recognize: (
    image: HTMLCanvasElement,
    options?: Record<string, unknown>,
    output?: Record<string, boolean>,
  ) => Promise<OcrResult>;
  terminate: () => Promise<unknown>;
};

/** Latin-script OCR models bundled with the app (phase 1). */
export const OCR_LANGUAGES = ['eng', 'deu', 'fra', 'spa', 'por'] as const;
export type OcrLanguage = (typeof OCR_LANGUAGES)[number];

export type OcrLoggerMessage = { status: string; progress: number };
export type OcrWorkerLogger = (message: OcrLoggerMessage) => void;

export type OcrWorkerOptions = {
  langs: string[];
  workerPath: string;
  corePath: string;
  langPath: string;
  logger?: OcrWorkerLogger;
};

/** Creates a worker for the given options. Injectable for tests. */
export type OcrWorkerFactory = (options: OcrWorkerOptions) => Promise<OcrWorker>;

/**
 * Result of a recognition attempt. Failures are returned, never swallowed
 * as an empty line list: callers must branch on `ok` instead of reading
 * hook state captured before the `await` (which is stale).
 */
export type RecognizeResult =
  | { ok: true; lines: EditableLine[] }
  | { ok: false; error: string };

/** Dedupe/clean a language list, falling back to English. */
export function normalizeOcrLangs(langs?: readonly string[] | null): string[] {
  if (!langs) return ['eng'];
  const normalized: string[] = [];
  for (const raw of langs) {
    const lang = raw.trim().toLowerCase();
    if (lang && !normalized.includes(lang)) normalized.push(lang);
  }
  return normalized.length ? normalized : ['eng'];
}

export function ocrLangsKey(langs?: readonly string[] | null): string {
  return normalizeOcrLangs(langs).join('+');
}

/**
 * Options handed to the worker factory. Assets are served from
 * /tesseract/*, populated from node_modules at install/build time, so
 * recognition never needs a CDN.
 */
export function buildWorkerOptions(
  langs?: readonly string[] | null,
  logger?: OcrWorkerLogger,
): OcrWorkerOptions {
  return {
    langs: normalizeOcrLangs(langs),
    workerPath: '/tesseract/worker.min.js',
    corePath: '/tesseract/core',
    langPath: '/tesseract/lang',
    logger,
  };
}

async function createTesseractWorker(options: OcrWorkerOptions): Promise<OcrWorker> {
  const { createWorker } = await import('tesseract.js');
  const { langs, ...rest } = options;
  return (await createWorker(langs, 1, rest)) as unknown as OcrWorker;
}

/**
 * Framework-free worker lifecycle: one worker at a time, terminated and
 * recreated whenever the requested languages change. Separated from the
 * React hook so the switching behaviour is unit-testable with a fake
 * factory (no real tesseract download).
 */
export class OcrWorkerManager {
  #factory: OcrWorkerFactory;
  #worker: OcrWorker | null = null;
  #key: string | null = null;

  constructor(factory: OcrWorkerFactory) {
    this.#factory = factory;
  }

  get currentKey(): string | null {
    return this.#key;
  }

  async getWorker(
    langs?: readonly string[] | null,
    logger?: OcrWorkerLogger,
  ): Promise<OcrWorker> {
    const options = buildWorkerOptions(langs, logger);
    const key = options.langs.join('+');
    if (this.#worker && this.#key === key) return this.#worker;
    await this.terminate();
    const worker = await this.#factory(options);
    this.#worker = worker;
    this.#key = key;
    return worker;
  }

  /** Terminate the current worker if it was created for other languages. */
  async terminateIfStale(langs?: readonly string[] | null): Promise<boolean> {
    if (!this.#worker || this.#key === ocrLangsKey(langs)) return false;
    await this.terminate();
    return true;
  }

  async terminate(): Promise<void> {
    const worker = this.#worker;
    this.#worker = null;
    this.#key = null;
    if (!worker) return;
    try {
      await worker.terminate();
    } catch {
      // Dropping a broken/stale worker must never mask the caller's outcome.
    }
  }
}

/**
 * Owns the tesseract.js worker lifecycle. Assets are served from
 * /tesseract/*, which is populated from node_modules at install/build time,
 * so recognition never needs a CDN and the page image never leaves the tab.
 *
 * @param langs OCR languages (e.g. ['eng'], ['deu'], ['eng', 'deu']).
 *   Changing them terminates the old worker; the next recognize() creates
 *   a fresh one for the new languages.
 */
export function useOcr(
  langs: readonly string[] = ['eng'],
  deps?: { createWorker?: OcrWorkerFactory },
) {
  const managerRef = useRef<OcrWorkerManager | null>(null);
  if (!managerRef.current) {
    managerRef.current = new OcrWorkerManager(deps?.createWorker ?? createTesseractWorker);
  }
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);

  const langsKey = ocrLangsKey(langs);

  // Eagerly drop a worker built for the previous languages.
  useEffect(() => {
    void managerRef.current?.terminateIfStale(langsKey.split('+'));
  }, [langsKey]);

  useEffect(
    () => () => {
      void managerRef.current?.terminate();
    },
    [],
  );

  const recognize = useCallback(
    async (
      canvas: HTMLCanvasElement,
      geometry: OcrGeometry,
    ): Promise<RecognizeResult> => {
      setBusy(true);
      setError(null);
      setProgress(0);
      setStatus('Preparing the page…');
      const manager = managerRef.current!;

      try {
        setStatus('Loading the OCR engine (one-time download)…');
        const worker = await manager.getWorker(langsKey.split('+'), (message) => {
          setStatus(
            message.status === 'recognizing text'
              ? 'Reading the page…'
              : message.status.replace(/_/g, ' '),
          );
          if (message.status === 'recognizing text') setProgress(message.progress);
        });

        const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
        setProgress(1);
        return { ok: true, lines: ocrBlocksToEditableLines(data.blocks ?? [], canvas, geometry) };
      } catch (caught) {
        const message =
          caught instanceof Error ? caught.message : 'OCR could not run on this page.';
        setError(message);
        // Drop the (possibly broken) worker so the next attempt recreates it
        // instead of reusing a dead one.
        await manager.terminate();
        return { ok: false, error: message };
      } finally {
        setBusy(false);
      }
    },
    [langsKey],
  );

  return { busy, progress, status, error, recognize };
}
