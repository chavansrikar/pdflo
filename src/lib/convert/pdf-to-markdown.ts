import type { PdfInput } from '@/types/pdf';
import { PdfError } from '@/lib/pdf/errors';
import { extractText, type ExtractedPage, type TextLine } from './text-extract';
import { EMPTY_TEXT_MESSAGE } from './pdf-to-text';

/**
 * Heuristic PDF-to-Markdown conversion.
 *
 * This works on the text layer produced by `extractText` in
 * `./text-extract` (visual lines with `text`, `x`, `y`, `width`, `height`,
 * `fontSize`, and column-separated `runs`). No layout model is available, so
 * structure is inferred — best-effort, and deliberately conservative:
 *
 * - Baseline font size is the median `fontSize` across every line in the
 *   document. A line is a heading when its size ratio to the baseline is
 *   >= 1.6 (`#`), >= 1.35 (`##`), or >= 1.18 (`###`). A short line
 *   (<= 80 characters, <= 12 words) that is merely larger than the baseline
 *   also becomes `###`: bold subheads are often only slightly larger, and
 *   `extractText` does not expose font weight, so "short + larger" is the
 *   available proxy for bold.
 * - Lines starting with `•`, `-`, `*`, `–` (or `—`) followed by a space, or a
 *   number such as `1.` / `1)`, are list items. Consecutive list items are
 *   grouped into one list block; unordered markers are normalised to `-`.
 *   A short, more-indented continuation line directly under an item is
 *   folded back into that item.
 * - Ordinary lines are paragraphs: soft line breaks (vertical gap
 *   <= 1.8x the line height) are joined with a single space, and a larger
 *   y-gap starts a new paragraph (blank line in the output).
 * - Simple tables: >= 3 consecutive lines that each carry >= 3 runs sharing
 *   >= 3 run x-positions (within a few points) become a Markdown table. The
 *   first row is the header, followed by a `| --- |` separator row. `|` in
 *   cells is escaped as `\|`.
 * - Markdown specials in the source text are escaped minimally: backslash,
 *   backtick, `*`, `_`, `[` anywhere, and `#` (and `>`) at the start of a
 *   line, so literal PDF text cannot accidentally become markup.
 *
 * Scanned PDFs have no text layer: `pdfToMarkdown` fails with the shared
 * "no selectable text" message instead of emitting an empty file. Run
 * Make PDF searchable (OCR) first for scans.
 */

/** The smallest run shape needed for column/table detection. */
export type MarkdownRunLike = {
  text?: string;
  x?: number;
  width?: number;
};

/** Structural subset of `TextLine` the heuristics actually read. */
export type MarkdownLineLike = {
  text?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fontSize?: number;
  runs?: readonly MarkdownRunLike[];
};

/** Structural subset of `ExtractedPage` the heuristics actually read. */
export type MarkdownPageLike = {
  pageNumber?: number;
  lines: readonly MarkdownLineLike[];
};

export type PdfToMarkdownOptions = {
  /** One-based pages to convert. Omit for every page (passed to extractText). */
  pages?: number[];
  /** Insert `<!-- page N -->` comments between pages. */
  pageSeparator?: boolean;
  /** Alias for `pageSeparator`. */
  includePageSeparators?: boolean;
  /** Alias for `pageSeparator`. */
  pageMarkers?: boolean;
};

export type PdfToMarkdownMeta = {
  pageCount: number;
  lineCount: number;
  headingCount: number;
  tableCount: number;
  listItemCount: number;
};

export type PdfToMarkdownResult = {
  markdown: string;
  meta: PdfToMarkdownMeta;
  pageCount: number;
  lineCount: number;
  headingCount: number;
  tableCount: number;
  listItemCount: number;
};

type NormalizedRun = { text: string; x: number; width: number };

type NormalizedLine = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  runs: NormalizedRun[];
};

type NormalizedPage = {
  pageNumber: number;
  lines: NormalizedLine[];
};

type Stats = {
  headingCount: number;
  tableCount: number;
  listItemCount: number;
};

const DEFAULT_FONT_SIZE = 10;

function finite(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function positive(value: unknown, fallback: number): number {
  const number = finite(value, fallback);
  return number > 0 ? number : fallback;
}

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function normalizeLine(line: MarkdownLineLike, defaultY: number): NormalizedLine {
  const fontSize = positive(line.fontSize, DEFAULT_FONT_SIZE);
  const runs: NormalizedRun[] = (line.runs ?? [])
    .map((run) => ({
      text: cleanText(run.text),
      x: finite(run.x, finite(line.x, 0)),
      width: Math.max(0, finite(run.width, 0)),
    }))
    .filter((run) => run.text.length > 0)
    .sort((a, b) => a.x - b.x);

  const x = finite(line.x, runs[0]?.x ?? 0);
  const text = cleanText(line.text) || runs.map((run) => run.text).join(' ');
  const withFallbackRun =
    runs.length > 0 ? runs : text ? [{ text, x, width: Math.max(0, finite(line.width, 0)) }] : [];

  return {
    text,
    x,
    y: finite(line.y, defaultY),
    width: Math.max(0, finite(line.width, withFallbackRun.reduce((sum, run) => sum + run.width, 0))),
    height: positive(line.height, fontSize),
    fontSize,
    runs: withFallbackRun,
  };
}

/**
 * Accepts either extracted pages (`ExtractedPage[]`, each with `lines`) or a
 * bare array of lines for a single page, and normalises both to one shape.
 * Missing optional fields fall back to sane defaults so hand-built line
 * arrays (tests, other callers) do not need a full `TextLine`.
 */
function normalizePages(
  input: readonly MarkdownPageLike[] | readonly MarkdownLineLike[],
): NormalizedPage[] {
  if (!input.length) return [];

  const first = input[0] as MarkdownPageLike & MarkdownLineLike;
  const looksLikePages = Array.isArray(first.lines);

  const rawPages: readonly { pageNumber?: number; lines: readonly MarkdownLineLike[] }[] =
    looksLikePages
      ? (input as readonly MarkdownPageLike[])
      : [{ pageNumber: 1, lines: input as readonly MarkdownLineLike[] }];

  return rawPages.map((page, pageIndex) => {
    let defaultY = 700;
    const lines = page.lines
      .map((line) => {
        const normalized = normalizeLine(line, defaultY);
        defaultY = normalized.y - Math.max(12, normalized.height * 1.4);
        return normalized;
      })
      .filter((line) => line.text.length > 0);

    // pdf.js y grows upward; extractText already returns top-down order.
    // Sorting defensively keeps hand-built arrays honest either way.
    lines.sort((a, b) => b.y - a.y || a.x - b.x);

    return {
      pageNumber: Number.isInteger(page.pageNumber) ? Number(page.pageNumber) : pageIndex + 1,
      lines,
    };
  });
}

function median(values: readonly number[]): number {
  if (!values.length) return DEFAULT_FONT_SIZE;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : (((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2);
}

/**
 * Escapes the Markdown specials that could turn literal PDF text into markup:
 * `\`, backtick, `*`, `_`, `[` anywhere, and a leading `#` / `>` at the start
 * of the text. Table cells additionally escape `|` as `\|`.
 */
export function escapeMarkdownText(text: string, options?: { tableCell?: boolean }): string {
  const cleaned = cleanText(text);
  let escaped = cleaned
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\*/g, '\\*')
    .replace(/_/g, '\\_')
    .replace(/\[/g, '\\[');
  if (options?.tableCell) escaped = escaped.replace(/\|/g, '\\|');
  escaped = escaped.replace(/^#/, '\\#').replace(/^>/, '\\>');
  return escaped;
}

export function escapeTableCell(text: string): string {
  return escapeMarkdownText(text, { tableCell: true });
}

function headingLevel(line: NormalizedLine, baseline: number): number {
  const ratio = line.fontSize / baseline;
  if (ratio >= 1.6) return 1;
  if (ratio >= 1.35) return 2;
  if (ratio >= 1.18) return 3;
  // Short + slightly larger: the bold-subhead proxy (see module doc).
  const words = line.text.split(/\s+/).filter(Boolean).length;
  if (ratio > 1 && line.text.length <= 80 && words <= 12) return 3;
  return 0;
}

type ListItem = {
  ordered: boolean;
  number?: number;
  text: string;
  x: number;
  fontSize: number;
};

function parseListItem(line: NormalizedLine): ListItem | null {
  const unordered = line.text.match(/^(?:[•·▪◦]\s*|[-*–—]\s+)(.+)$/);
  if (unordered) {
    return { ordered: false, text: (unordered[1] as string).trim(), x: line.x, fontSize: line.fontSize };
  }
  const ordered = line.text.match(/^(\d{1,3})[.)]\s+(.+)$/);
  if (ordered) {
    return {
      ordered: true,
      number: Number.parseInt(ordered[1] as string, 10),
      text: (ordered[2] as string).trim(),
      x: line.x,
      fontSize: line.fontSize,
    };
  }
  return null;
}

function yGap(above: NormalizedLine, below: NormalizedLine): number {
  return above.y - below.y;
}

function isParagraphBreak(above: NormalizedLine, below: NormalizedLine): boolean {
  const lineHeight = Math.max(above.height, above.fontSize, 1);
  return yGap(above, below) > lineHeight * 1.8;
}

type TableParse = { rows: string[][]; nextIndex: number };

/**
 * Detects a simple table starting at `lines[start]`: >= 3 consecutive lines,
 * each with >= 3 runs, collectively sharing >= 3 run x-positions within
 * tolerance. Columns are the x-clusters seen in at least half the rows
 * (minimum 2), so a row with one empty cell does not lose its column.
 */
function tryParseTable(
  lines: readonly NormalizedLine[],
  start: number,
  baseline: number,
): TableParse | null {
  const first = lines[start];
  if (!first) return null;

  const tolerance = Math.min(8, Math.max(3, baseline * 0.6));

  let end = start;
  while (end < lines.length) {
    const line = lines[end] as NormalizedLine;
    if (line.runs.length < 3) break;
    if (line.fontSize / baseline >= 1.18) break;
    if (parseListItem(line)) break;
    end += 1;
  }
  const rowCount = end - start;
  if (rowCount < 3) return null;

  type Cluster = { lastX: number; sumX: number; count: number; lineIndexes: Set<number> };
  const clusters: Cluster[] = [];
  for (let rowIndex = start; rowIndex < end; rowIndex += 1) {
    const line = lines[rowIndex] as NormalizedLine;
    for (const run of line.runs) {
      const cluster =
        clusters.find((candidate) => Math.abs(run.x - candidate.lastX) <= tolerance) ??
        undefined;
      if (cluster) {
        cluster.lastX = run.x;
        cluster.sumX += run.x;
        cluster.count += 1;
        cluster.lineIndexes.add(rowIndex);
      } else {
        clusters.push({ lastX: run.x, sumX: run.x, count: 1, lineIndexes: new Set([rowIndex]) });
      }
    }
  }

  const minRowsPerColumn = Math.max(2, Math.ceil(rowCount / 2));
  const columns = clusters
    .filter((cluster) => cluster.lineIndexes.size >= minRowsPerColumn)
    .map((cluster) => cluster.sumX / cluster.count)
    .sort((a, b) => a - b);
  if (columns.length < 3) return null;

  const rows: string[][] = [];
  for (let rowIndex = start; rowIndex < end; rowIndex += 1) {
    const line = lines[rowIndex] as NormalizedLine;
    const cells: string[] = columns.map(() => '');
    for (const run of line.runs) {
      let bestIndex = 0;
      let bestDistance = Infinity;
      columns.forEach((columnX, columnIndex) => {
        const distance = Math.abs(run.x - columnX);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = columnIndex;
        }
      });
      const existing = cells[bestIndex] as string;
      cells[bestIndex] = existing ? `${existing} ${run.text}` : run.text;
    }
    rows.push(cells);
  }

  const populatedRows = rows.filter((row) => row.filter(Boolean).length >= 3).length;
  const headerPopulated = (rows[0] ?? []).filter(Boolean).length >= 3;
  if (populatedRows < 3 || !headerPopulated) return null;

  return { rows, nextIndex: end };
}

function renderTable(rows: readonly string[][]): string {
  const formatRow = (cells: readonly string[]) =>
    `| ${cells.map((cell) => escapeTableCell(cell)).join(' | ')} |`;
  const header = rows[0] as string[];
  const separator = `| ${header.map(() => '---').join(' | ')} |`;
  return [formatRow(header), separator, ...rows.slice(1).map(formatRow)].join('\n');
}

function pageBlocks(
  page: NormalizedPage,
  baseline: number,
  stats: Stats,
): string[] {
  const { lines } = page;
  const blocks: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] as NormalizedLine;

    const table = tryParseTable(lines, index, baseline);
    if (table) {
      blocks.push(renderTable(table.rows));
      stats.tableCount += 1;
      index = table.nextIndex;
      continue;
    }

    const level = headingLevel(line, baseline);
    if (level > 0) {
      blocks.push(`${'#'.repeat(level)} ${escapeMarkdownText(line.text)}`);
      stats.headingCount += 1;
      index += 1;
      continue;
    }

    if (parseListItem(line)) {
      const items: string[] = [];
      while (index < lines.length) {
        const itemLine = lines[index] as NormalizedLine;
        const item = parseListItem(itemLine);
        if (!item) break;
        if (items.length > 0 && tryParseTable(lines, index, baseline)) break;

        let text = item.text;
        index += 1;

        // Fold a wrapped, more-indented continuation line into this item.
        while (index < lines.length) {
          const next = lines[index] as NormalizedLine;
          if (parseListItem(next)) break;
          if (headingLevel(next, baseline) > 0) break;
          if (tryParseTable(lines, index, baseline)) break;
          if (isParagraphBreak(itemLine, next)) break;
          if (next.x <= item.x + item.fontSize * 0.8) break;
          text = `${text} ${next.text}`;
          index += 1;
        }

        const marker = item.ordered ? `${item.number ?? items.length + 1}.` : '-';
        items.push(`${marker} ${escapeMarkdownText(text)}`);
        stats.listItemCount += 1;
      }
      blocks.push(items.join('\n'));
      continue;
    }

    // Paragraph: join soft-wrapped lines until a heading, list, table, or a
    // blank-line-sized y-gap ends it.
    const parts: string[] = [escapeMarkdownText(line.text)];
    index += 1;
    while (index < lines.length) {
      const next = lines[index] as NormalizedLine;
      const previous = lines[index - 1] as NormalizedLine;
      if (headingLevel(next, baseline) > 0) break;
      if (parseListItem(next)) break;
      if (tryParseTable(lines, index, baseline)) break;
      if (isParagraphBreak(previous, next)) break;
      parts.push(escapeMarkdownText(next.text));
      index += 1;
    }
    blocks.push(parts.join(' '));
  }

  return blocks;
}

function buildMarkdown(
  input: readonly MarkdownPageLike[] | readonly MarkdownLineLike[],
  options?: PdfToMarkdownOptions,
): { markdown: string; meta: PdfToMarkdownMeta } {
  const pages = normalizePages(input);
  const allLines = pages.flatMap((page) => page.lines);
  const baseline = median(allLines.map((line) => line.fontSize));
  const stats: Stats = { headingCount: 0, tableCount: 0, listItemCount: 0 };
  const includeSeparators = Boolean(
    options?.pageSeparator || options?.includePageSeparators || options?.pageMarkers,
  );

  const blocks: string[] = [];
  pages.forEach((page, pageIndex) => {
    if (includeSeparators && pageIndex > 0) {
      blocks.push(`<!-- page ${page.pageNumber} -->`);
    }
    blocks.push(...pageBlocks(page, baseline, stats));
  });

  const body = blocks.join('\n\n');
  return {
    markdown: body ? `${body}\n` : '',
    meta: {
      pageCount: pages.length,
      lineCount: allLines.length,
      headingCount: stats.headingCount,
      tableCount: stats.tableCount,
      listItemCount: stats.listItemCount,
    },
  };
}

/**
 * Pure conversion from extracted pages (or a single page's lines) to Markdown.
 * Accepts `ExtractedPage[]` from `extractText` directly; see the module doc
 * for the heuristics. Pass `{ pageSeparator: true }` to insert
 * `<!-- page N -->` comments between pages.
 */
export function linesToMarkdown(
  pages: readonly ExtractedPage[] | readonly MarkdownPageLike[] | readonly TextLine[] | readonly MarkdownLineLike[],
  options?: PdfToMarkdownOptions,
): string {
  return buildMarkdown(pages, options).markdown;
}

/**
 * Extracts a PDF's text layer with pdf.js and converts it to Markdown.
 * Throws the shared "no selectable text" error for scanned/image-only PDFs —
 * run Make PDF searchable (OCR) first for those.
 */
export async function pdfToMarkdown(
  input: PdfInput,
  options?: PdfToMarkdownOptions,
): Promise<PdfToMarkdownResult> {
  const document = await extractText(input, options?.pages ? { pages: options.pages } : undefined);
  if (!document.text.trim()) {
    throw new PdfError(EMPTY_TEXT_MESSAGE, 'unsupported');
  }

  const { markdown, meta } = buildMarkdown(document.pages, options);
  return {
    markdown,
    meta,
    pageCount: meta.pageCount,
    lineCount: meta.lineCount,
    headingCount: meta.headingCount,
    tableCount: meta.tableCount,
    listItemCount: meta.listItemCount,
  };
}
