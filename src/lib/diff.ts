export type DiffLineType = 'same' | 'added' | 'removed';

export type DiffLine = {
  type: DiffLineType;
  text: string;
};

/** Split on line breaks without inventing an extra empty line for a trailing newline. */
function toLines(value: string): string[] {
  if (!value) return [];
  const lines = value.replace(/\r\n?/g, '\n').split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/**
 * Line-by-line diff using the longest common subsequence of the two inputs.
 * `added` lines come from `b` (the revised text) and `removed` lines from `a`.
 * The result is in reading order: every input line appears exactly once.
 *
 * Pure and synchronous. The DP table is O(n·m) in memory, which is fine for
 * the text layer of a document; no files or browser APIs are involved.
 */
export function diffLines(a: string, b: string): DiffLine[] {
  const before = toLines(a);
  const after = toLines(b);
  const n = before.length;
  const m = after.length;
  const width = m + 1;
  const lcs = new Uint32Array((n + 1) * width);

  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      lcs[i * width + j] =
        before[i] === after[j]
          ? lcs[(i + 1) * width + j + 1]! + 1
          : Math.max(lcs[(i + 1) * width + j]!, lcs[i * width + j + 1]!);
    }
  }

  // lcs[i][j] describes the suffixes before[i..] and after[j..], so walk
  // forward from (0, 0) using the same indices the table was built with.
  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (before[i] === after[j]) {
      result.push({ type: 'same', text: before[i]! });
      i += 1;
      j += 1;
    } else if (lcs[(i + 1) * width + j]! >= lcs[i * width + j + 1]!) {
      result.push({ type: 'removed', text: before[i]! });
      i += 1;
    } else {
      result.push({ type: 'added', text: after[j]! });
      j += 1;
    }
  }
  while (i < n) {
    result.push({ type: 'removed', text: before[i]! });
    i += 1;
  }
  while (j < m) {
    result.push({ type: 'added', text: after[j]! });
    j += 1;
  }

  return result;
}

const PREFIX: Record<DiffLineType, string> = {
  same: ' ',
  added: '+',
  removed: '-',
};

/**
 * Unified-style plain text for the comparison download: two file headers, a
 * single hunk header, then one line per diff entry (` ` unchanged, `-`
 * removed, `+` added).
 */
export function formatDiffText(leftName: string, rightName: string, lines: DiffLine[]): string {
  const originalCount = lines.filter((line) => line.type !== 'added').length;
  const revisedCount = lines.filter((line) => line.type !== 'removed').length;
  const body = lines.map((line) => `${PREFIX[line.type]}${line.text}`);
  return [
    `--- ${leftName} (original)`,
    `+++ ${rightName} (revised)`,
    `@@ -1,${originalCount} +1,${revisedCount} @@`,
    ...body,
  ].join('\n');
}
