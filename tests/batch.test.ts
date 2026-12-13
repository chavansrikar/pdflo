import { describe, expect, it, vi } from 'vitest';
import {
  MAX_BATCH_FILES,
  MAX_BATCH_TOTAL_BYTES,
  dedupeNames,
  runBatch,
  toolResultToNamedBytes,
  uniqueName,
  type BatchProgress,
} from '@/lib/pdf/batch';

function bytes(...values: number[]) {
  return new Uint8Array(values);
}

const items = (...names: string[]) => names.map((name) => ({ name }));

describe('runBatch', () => {
  it('processes items sequentially in order and preserves output order', async () => {
    const started: string[] = [];
    let active = 0;
    let maxActive = 0;

    const result = await runBatch(items('a.pdf', 'b.pdf', 'c.pdf'), async (item) => {
      started.push(item.name);
      active += 1;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active -= 1;
      return [{ name: `${item.name}.out`, data: bytes(1) }];
    });

    expect(started).toEqual(['a.pdf', 'b.pdf', 'c.pdf']);
    expect(maxActive).toBe(1);
    expect(result.outputs.map((output) => output.name)).toEqual([
      'a.pdf.out',
      'b.pdf.out',
      'c.pdf.out',
    ]);
    expect(result.failures).toEqual([]);
    expect(result.succeeded).toBe(3);
  });

  it('isolates a failure and continues with the remaining items', async () => {
    const result = await runBatch(items('good-1.pdf', 'bad.pdf', 'good-2.pdf'), async (item) => {
      if (item.name === 'bad.pdf') throw new Error('boom');
      return [{ name: item.name, data: bytes(1) }];
    });

    expect(result.outputs.map((output) => output.name)).toEqual(['good-1.pdf', 'good-2.pdf']);
    expect(result.failures).toEqual([{ name: 'bad.pdf', message: 'boom' }]);
    expect(result.succeeded).toBe(2);
  });

  it('reports progress before, during, and after each item', async () => {
    const events: BatchProgress[] = [];

    await runBatch(
      items('a.pdf', 'b.pdf'),
      async (item, _index, reportProgress) => {
        reportProgress(1, 2, `Working on ${item.name}`);
        if (item.name === 'b.pdf') throw new Error('nope');
        return [{ name: item.name, data: bytes(1) }];
      },
      { onProgress: (progress) => events.push(progress) },
    );

    expect(events.map((event) => event.completed)).toEqual([0, 0, 1, 1, 1, 2, 2]);
    expect(events.map((event) => event.currentName)).toEqual([
      'a.pdf',
      'a.pdf',
      'a.pdf',
      'b.pdf',
      'b.pdf',
      'b.pdf',
      null,
    ]);
    expect(events[1]?.itemProgress).toEqual({
      done: 1,
      total: 2,
      label: 'Working on a.pdf',
    });
    expect(events[2]).toMatchObject({ succeeded: 1, failed: 0 });
    expect(events[5]).toMatchObject({ succeeded: 1, failed: 1 });
    expect(events.at(-1)).toMatchObject({ index: 2, totalItems: 2, completed: 2 });
  });

  it('counts an item with several outputs once and keeps all outputs', async () => {
    const result = await runBatch(items('a.pdf'), async () => [
      { name: 'a-1.pdf', data: bytes(1) },
      { name: 'a-2.pdf', data: bytes(2) },
    ]);

    expect(result.succeeded).toBe(1);
    expect(result.outputs).toHaveLength(2);
    expect(result.failures).toEqual([]);
  });

  it('dedupes duplicate output names across items', async () => {
    const result = await runBatch(
      items('one.pdf', 'two.pdf', 'three.pdf'),
      async () => [{ name: 'out.pdf', data: bytes(1) }],
    );

    expect(result.outputs.map((output) => output.name)).toEqual([
      'out.pdf',
      'out-2.pdf',
      'out-3.pdf',
    ]);
  });

  it('rejects batches over the file-count cap before processing anything', async () => {
    const processor = vi.fn(async () => [{ name: 'out.pdf', data: bytes(1) }]);

    await expect(
      runBatch(items('a.pdf', 'b.pdf', 'c.pdf'), processor, { maxFiles: 2 }),
    ).rejects.toThrowError(/up to 2 files/);
    expect(processor).not.toHaveBeenCalled();
    expect(MAX_BATCH_FILES).toBe(10);
  });

  it('fails only the item that would exceed the total output guard', async () => {
    const result = await runBatch(
      items('big.pdf', 'small.pdf'),
      async (item) => [
        {
          name: item.name,
          data: item.name === 'big.pdf' ? bytes(1, 2, 3, 4) : bytes(1),
        },
      ],
      { maxTotalBytes: 3 },
    );

    expect(result.outputs.map((output) => output.name)).toEqual(['small.pdf']);
    expect(result.failures).toHaveLength(1);
    expect(result.failures[0]?.name).toBe('big.pdf');
    expect(result.failures[0]?.message).toMatch(/output limit/);
    expect(result.succeeded).toBe(1);
    expect(MAX_BATCH_TOTAL_BYTES).toBeGreaterThan(0);
  });

  it('stops on abort and records the remaining items as Cancelled', async () => {
    const controller = new AbortController();
    const processed: string[] = [];

    const result = await runBatch(
      items('a.pdf', 'b.pdf', 'c.pdf'),
      async (item) => {
        processed.push(item.name);
        controller.abort();
        return [{ name: item.name, data: bytes(1) }];
      },
      { signal: controller.signal },
    );

    expect(processed).toEqual(['a.pdf']);
    expect(result.outputs.map((output) => output.name)).toEqual(['a.pdf']);
    expect(result.failures).toEqual([
      { name: 'b.pdf', message: 'Cancelled' },
      { name: 'c.pdf', message: 'Cancelled' },
    ]);
    expect(result.succeeded).toBe(1);
  });

  it('handles an empty batch', async () => {
    const result = await runBatch([], async () => [{ name: 'x.pdf', data: bytes(1) }]);
    expect(result).toEqual({ outputs: [], failures: [], succeeded: 0 });
  });

  it('turns non-Error throws into failure messages', async () => {
    const result = await runBatch(items('a.pdf'), async () => {
      throw 'plain string failure';
    });
    expect(result.failures).toEqual([{ name: 'a.pdf', message: 'plain string failure' }]);
  });
});

describe('name dedupe helpers', () => {
  it('suffixes duplicates like the ZIP writer', () => {
    expect(
      dedupeNames([
        { name: 'a.pdf', data: bytes(1) },
        { name: 'a.pdf', data: bytes(2) },
        { name: 'a-2.pdf', data: bytes(3) },
        { name: 'no-extension', data: bytes(4) },
        { name: 'no-extension', data: bytes(5) },
      ]).map((file) => file.name),
    ).toEqual(['a.pdf', 'a-2.pdf', 'a-2-2.pdf', 'no-extension', 'no-extension-2']);
  });

  it('uniqueName claims names in the used set', () => {
    const used = new Set<string>();
    expect(uniqueName('x.pdf', used)).toBe('x.pdf');
    expect(uniqueName('x.pdf', used)).toBe('x-2.pdf');
    expect(uniqueName('x.pdf', used)).toBe('x-3.pdf');
  });
});

describe('toolResultToNamedBytes', () => {
  it('converts a single blob result', async () => {
    const blob = new Blob([bytes(1, 2, 3)], { type: 'application/pdf' });
    await expect(toolResultToNamedBytes({ name: 'out.pdf', blob })).resolves.toEqual([
      { name: 'out.pdf', data: bytes(1, 2, 3) },
    ]);
  });

  it('flattens multi-output results', async () => {
    await expect(
      toolResultToNamedBytes({
        name: 'ignored.zip',
        outputs: [
          { name: 'a.txt', data: bytes(1) },
          { name: 'b.txt', data: bytes(2) },
        ],
      }),
    ).resolves.toEqual([
      { name: 'a.txt', data: bytes(1) },
      { name: 'b.txt', data: bytes(2) },
    ]);
  });

  it('rejects a result with no file', async () => {
    await expect(toolResultToNamedBytes({ name: 'nothing.pdf' })).rejects.toThrowError(
      /no output file/,
    );
  });
});
