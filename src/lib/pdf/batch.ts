import { formatBytes } from '@/lib/format';
import type { NamedBytes, ToolResult } from '@/types/pdf';

/** Maximum number of files in one batch run. The UI enforces the same cap. */
export const MAX_BATCH_FILES = 10;

/**
 * Maximum combined size of the outputs kept in memory for the batch ZIP.
 * Inputs are already bounded per file by the PDF reader; this guard stops a
 * batch of individually-valid files from exhausting memory while zipping.
 */
export const MAX_BATCH_TOTAL_BYTES = 200 * 1024 * 1024;

export type BatchFailure = {
  name: string;
  message: string;
};

export type BatchResult = {
  outputs: NamedBytes[];
  failures: BatchFailure[];
  /** Number of items processed successfully (an item may yield several outputs). */
  succeeded: number;
};

export type BatchItemProgress = {
  done: number;
  total: number;
  label?: string;
};

export type BatchProgress = {
  /** Items settled so far (succeeded + failed). */
  completed: number;
  /** 0-based index of the item in progress, or `totalItems` when finished. */
  index: number;
  totalItems: number;
  succeeded: number;
  failed: number;
  currentName: string | null;
  /** Inner progress reported by the processor for the current item, if any. */
  itemProgress?: BatchItemProgress;
};

export type BatchReportProgress = (done: number, total: number, label?: string) => void;

export type BatchProcessor<T> = (
  item: T,
  index: number,
  reportProgress: BatchReportProgress,
) => Promise<NamedBytes[]>;

export type RunBatchOptions = {
  onProgress?: (progress: BatchProgress) => void;
  signal?: AbortSignal;
  /** Defaults to {@link MAX_BATCH_FILES}. Pass 0 for no file-count limit. */
  maxFiles?: number;
  /** Defaults to {@link MAX_BATCH_TOTAL_BYTES}. Pass 0 for no size limit. */
  maxTotalBytes?: number;
};

/** Same dedupe rule as the ZIP writer in `download.ts`: `name-2.ext`, `name-3.ext`, … */
export function uniqueName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : '';
  let counter = 2;
  let candidate = `${base}-${counter}${extension}`;
  while (used.has(candidate)) {
    counter += 1;
    candidate = `${base}-${counter}${extension}`;
  }
  used.add(candidate);
  return candidate;
}

export function dedupeNames(files: readonly NamedBytes[]): NamedBytes[] {
  const used = new Set<string>();
  return files.map((file) => ({ name: uniqueName(file.name, used), data: file.data }));
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === 'string' && error) return error;
  return error == null ? 'Unknown error' : String(error);
}

/**
 * Adapt a single-file tool's `ToolResult` to the outputs a batch processor
 * returns. Multi-output results are flattened; a result with no file at all
 * is an error so `runBatch` records it as that item's failure.
 */
export async function toolResultToNamedBytes(result: ToolResult): Promise<NamedBytes[]> {
  if (result.outputs?.length) {
    return result.outputs.map((output) => ({ name: output.name, data: output.data }));
  }
  if (result.blob) {
    return [{ name: result.name, data: new Uint8Array(await result.blob.arrayBuffer()) }];
  }
  throw new Error('The tool returned no output file.');
}

/**
 * Run `processor` over `items` one at a time, in order. A failure (throw,
 * abort, or exceeding the total-output guard) is recorded against that item
 * and the remaining items still run. Duplicate output names are suffixed
 * (`-2`, `-3`, …). Aborting `signal` stops processing; the current and
 * remaining items are recorded as `Cancelled` failures.
 */
export async function runBatch<T extends { name: string }>(
  items: readonly T[],
  processor: BatchProcessor<T>,
  opts: RunBatchOptions = {},
): Promise<BatchResult> {
  const maxFiles = opts.maxFiles ?? MAX_BATCH_FILES;
  if (maxFiles > 0 && items.length > maxFiles) {
    throw new RangeError(`Batch supports up to ${maxFiles} files at a time.`);
  }
  const maxTotalBytes = opts.maxTotalBytes ?? MAX_BATCH_TOTAL_BYTES;

  const outputs: NamedBytes[] = [];
  const failures: BatchFailure[] = [];
  const used = new Set<string>();
  let succeeded = 0;
  let outputBytes = 0;

  const emit = (progress: BatchProgress) => opts.onProgress?.(progress);

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]!;
    emit({
      completed: succeeded + failures.length,
      index,
      totalItems: items.length,
      succeeded,
      failed: failures.length,
      currentName: item.name,
    });

    if (opts.signal?.aborted) {
      failures.push({ name: item.name, message: 'Cancelled' });
    } else {
      try {
        const produced = await processor(item, index, (done, total, label) => {
          emit({
            completed: succeeded + failures.length,
            index,
            totalItems: items.length,
            succeeded,
            failed: failures.length,
            currentName: item.name,
            itemProgress: { done, total, label },
          });
        });
        if (!Array.isArray(produced)) {
          throw new Error('Batch processor must return an array of files.');
        }
        let producedBytes = 0;
        for (const output of produced) {
          if (!output.data || typeof output.data.byteLength !== 'number') {
            throw new Error('Batch processor returned a file without data.');
          }
          producedBytes += output.data.byteLength;
        }
        if (maxTotalBytes > 0 && outputBytes + producedBytes > maxTotalBytes) {
          throw new Error(
            `Skipped: the batch output limit of ${formatBytes(maxTotalBytes)} would be exceeded.`,
          );
        }
        for (const output of produced) {
          const name = output.name?.trim() ? output.name : item.name;
          outputs.push({ name: uniqueName(name, used), data: output.data });
        }
        outputBytes += producedBytes;
        succeeded += 1;
      } catch (error) {
        failures.push({ name: item.name, message: errorMessage(error) });
      }
    }

    emit({
      completed: succeeded + failures.length,
      index,
      totalItems: items.length,
      succeeded,
      failed: failures.length,
      currentName: item.name,
    });
  }

  emit({
    completed: succeeded + failures.length,
    index: items.length,
    totalItems: items.length,
    succeeded,
    failed: failures.length,
    currentName: null,
  });

  return { outputs, failures, succeeded };
}
