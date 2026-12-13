import { describe, expect, it } from 'vitest';
import {
  buildWorkerOptions,
  normalizeOcrLangs,
  ocrLangsKey,
  OcrWorkerManager,
  type OcrWorker,
  type OcrWorkerFactory,
  type OcrWorkerOptions,
} from '@/hooks/use-ocr';

/**
 * The hook's worker lifecycle is tested through OcrWorkerManager with a
 * fake factory: no real tesseract.js download happens in this node-env
 * unit test.
 */
function fakeFactory() {
  const created: Array<{ options: OcrWorkerOptions; worker: OcrWorker; terminateCalls: number }> = [];
  const factory: OcrWorkerFactory = async (options) => {
    const entry = {
      options,
      terminateCalls: 0,
      worker: null as unknown as OcrWorker,
    };
    entry.worker = {
      recognize: async () => ({ data: { text: '', blocks: null } }),
      terminate: async () => {
        entry.terminateCalls += 1;
      },
    };
    created.push(entry);
    return entry.worker;
  };
  return { factory, created };
}

describe('normalizeOcrLangs', () => {
  it('defaults to English', () => {
    expect(normalizeOcrLangs()).toEqual(['eng']);
    expect(normalizeOcrLangs(null)).toEqual(['eng']);
    expect(normalizeOcrLangs([])).toEqual(['eng']);
    expect(normalizeOcrLangs([' ', ''])).toEqual(['eng']);
  });

  it('trims, lowercases and dedupes', () => {
    expect(normalizeOcrLangs(['ENG', ' deu ', 'eng', 'Deu'])).toEqual(['eng', 'deu']);
  });
});

describe('buildWorkerOptions', () => {
  it('passes languages through and points at the local assets', () => {
    const logger = () => undefined;
    const options = buildWorkerOptions(['deu'], logger);
    expect(options.langs).toEqual(['deu']);
    expect(options.workerPath).toBe('/tesseract/worker.min.js');
    expect(options.corePath).toBe('/tesseract/core');
    expect(options.langPath).toBe('/tesseract/lang');
    expect(options.logger).toBe(logger);
  });

  it('defaults to English for the combo-free single-language case', () => {
    expect(buildWorkerOptions().langs).toEqual(['eng']);
    expect(buildWorkerOptions(['eng', 'deu']).langs).toEqual(['eng', 'deu']);
    expect(ocrLangsKey(['eng', 'deu'])).toBe('eng+deu');
    expect(ocrLangsKey()).toBe('eng');
  });
});

describe('OcrWorkerManager', () => {
  it('creates once per language set and reuses the worker', async () => {
    const { factory, created } = fakeFactory();
    const manager = new OcrWorkerManager(factory);

    const first = await manager.getWorker(['eng']);
    const second = await manager.getWorker(['eng']);

    expect(second).toBe(first);
    expect(created).toHaveLength(1);
    expect(created[0]!.options.langs).toEqual(['eng']);
    expect(created[0]!.options.langPath).toBe('/tesseract/lang');
    expect(created[0]!.terminateCalls).toBe(0);
    expect(manager.currentKey).toBe('eng');
  });

  it('terminates the old worker and recreates when languages change', async () => {
    const { factory, created } = fakeFactory();
    const manager = new OcrWorkerManager(factory);

    const english = await manager.getWorker(['eng']);
    const german = await manager.getWorker(['deu']);

    expect(german).not.toBe(english);
    expect(created).toHaveLength(2);
    expect(created[0]!.terminateCalls).toBe(1);
    expect(created[1]!.options.langs).toEqual(['deu']);
    expect(manager.currentKey).toBe('deu');
  });

  it('passes a multi-language combo through in order', async () => {
    const { factory, created } = fakeFactory();
    const manager = new OcrWorkerManager(factory);

    await manager.getWorker(['eng', 'deu']);

    expect(created).toHaveLength(1);
    expect(created[0]!.options.langs).toEqual(['eng', 'deu']);
    expect(manager.currentKey).toBe('eng+deu');
  });

  it('terminateIfStale only terminates workers built for other languages', async () => {
    const { factory, created } = fakeFactory();
    const manager = new OcrWorkerManager(factory);

    await manager.getWorker(['deu']);
    expect(await manager.terminateIfStale(['deu'])).toBe(false);
    expect(created[0]!.terminateCalls).toBe(0);

    expect(await manager.terminateIfStale(['eng'])).toBe(true);
    expect(created[0]!.terminateCalls).toBe(1);
    expect(manager.currentKey).toBeNull();

    // A stale-check with no live worker is a no-op, not a double terminate.
    expect(await manager.terminateIfStale(['eng'])).toBe(false);
    expect(created[0]!.terminateCalls).toBe(1);
  });

  it('terminate is idempotent', async () => {
    const { factory, created } = fakeFactory();
    const manager = new OcrWorkerManager(factory);

    await manager.getWorker(['fra']);
    await manager.terminate();
    await manager.terminate();

    expect(created[0]!.terminateCalls).toBe(1);
    expect(manager.currentKey).toBeNull();
  });
});
