import { describe, expect, it } from 'vitest';
import {
  escapeMarkdownText,
  escapeTableCell,
  linesToMarkdown,
} from '@/lib/convert/pdf-to-markdown';
import type { ExtractedPage, TextLine, TextRun } from '@/lib/convert/text-extract';

type LineOptions = {
  fontSize?: number;
  y?: number;
  x?: number;
  width?: number;
  height?: number;
  runs?: Array<{ text: string; x: number; width?: number }>;
};

function makeLine(text: string, options: LineOptions = {}): TextLine {
  const runs: TextRun[] = (
    options.runs ?? [{ text, x: options.x ?? 60, width: options.width ?? text.length * 6 }]
  ).map((run) => ({ text: run.text, x: run.x, width: run.width ?? run.text.length * 6 }));

  return {
    text,
    x: options.x ?? runs[0]?.x ?? 60,
    y: options.y ?? 700,
    width: options.width ?? runs.reduce((sum, run) => sum + run.width, 0),
    height: options.height ?? 12,
    fontSize: options.fontSize ?? 10,
    runs,
  };
}

function makePage(lines: TextLine[], pageNumber = 1): ExtractedPage {
  return {
    pageNumber,
    width: 612,
    height: 792,
    lines,
    text: lines.map((line) => line.text).join('\n'),
  };
}

describe('linesToMarkdown headings', () => {
  it('maps font-size ratios to heading levels against a median baseline', () => {
    // Five body lines at 10pt keep the median baseline at 10 despite the
    // three larger heading lines.
    const page = makePage([
      makeLine('Annual Report', { fontSize: 18, y: 800 }),
      makeLine('Results', { fontSize: 14, y: 760 }),
      makeLine('Overview', { fontSize: 12, y: 730 }),
      makeLine('Body text one.', { y: 700 }),
      makeLine('Body text two.', { y: 688 }),
      makeLine('Body text three.', { y: 676 }),
      makeLine('Body text four.', { y: 664 }),
      makeLine('Body text five.', { y: 652 }),
    ]);

    expect(linesToMarkdown([page])).toBe(
      '# Annual Report\n\n## Results\n\n### Overview\n\n' +
        'Body text one. Body text two. Body text three. Body text four. Body text five.\n',
    );
  });

  it('promotes a short line that is only slightly larger to ###', () => {
    const page = makePage([
      makeLine('Short bold subhead', { fontSize: 11, y: 700 }),
      makeLine('Body one.', { y: 688 }),
      makeLine('Body two.', { y: 676 }),
      makeLine('Body three.', { y: 664 }),
      makeLine('Body four.', { y: 652 }),
      makeLine('Body five.', { y: 640 }),
    ]);

    expect(linesToMarkdown([page])).toContain('### Short bold subhead');
  });

  it('does not promote a long slightly-larger line to a heading', () => {
    const longLine =
      'This is a much longer sentence that happens to be set slightly larger than the body text.';
    const page = makePage([
      makeLine(longLine, { fontSize: 11, y: 700 }),
      makeLine('Body one.', { y: 688 }),
      makeLine('Body two.', { y: 676 }),
      makeLine('Body three.', { y: 664 }),
      makeLine('Body four.', { y: 652 }),
      makeLine('Body five.', { y: 640 }),
    ]);

    const markdown = linesToMarkdown([page]);
    expect(markdown).not.toContain('###');
    expect(markdown).toContain(longLine);
  });
});

describe('linesToMarkdown paragraphs', () => {
  it('joins soft-wrapped lines with a space', () => {
    const page = makePage([
      makeLine('First part', { y: 700 }),
      makeLine('continues here.', { y: 688 }),
    ]);

    expect(linesToMarkdown([page])).toBe('First part continues here.\n');
  });

  it('starts a new paragraph after a large y-gap', () => {
    const page = makePage([
      makeLine('First part', { y: 700 }),
      makeLine('continues here.', { y: 688 }),
      // 48pt below the previous line: more than 1.8x the 12pt line height.
      makeLine('New paragraph.', { y: 640 }),
    ]);

    expect(linesToMarkdown([page])).toBe('First part continues here.\n\nNew paragraph.\n');
  });
});

describe('linesToMarkdown lists', () => {
  it('groups consecutive bullet lines into one list', () => {
    const page = makePage([
      makeLine('Shopping list:', { y: 712 }),
      makeLine('• Apples', { y: 700 }),
      makeLine('- Pears', { y: 688 }),
      makeLine('* Grapes', { y: 676 }),
      makeLine('– Plums', { y: 664 }),
    ]);

    expect(linesToMarkdown([page])).toBe(
      'Shopping list:\n\n- Apples\n- Pears\n- Grapes\n- Plums\n',
    );
  });

  it('keeps numbered items as an ordered list', () => {
    const page = makePage([
      makeLine('1. First step', { y: 700 }),
      makeLine('2. Second step', { y: 688 }),
      makeLine('3. Third step', { y: 676 }),
    ]);

    expect(linesToMarkdown([page])).toBe('1. First step\n2. Second step\n3. Third step\n');
  });
});

describe('linesToMarkdown tables', () => {
  const row = (cells: string[], xs: number[], y: number) =>
    makeLine(cells.join(' '), {
      y,
      runs: cells.map((text, index) => ({ text, x: xs[index] as number })),
    });

  it('turns aligned run columns into a Markdown table and escapes pipes', () => {
    const page = makePage([
      makeLine('Stock table:', { y: 724 }),
      row(['Item', 'Qty', 'Price'], [60, 200, 320], 700),
      // x-positions drift by a point or two; still the same columns.
      row(['Pear | crate', '1', '£2.00'], [61, 199, 321], 688),
      row(['Apples', '3', '£1.50'], [59, 201, 319], 676),
    ]);

    expect(linesToMarkdown([page])).toBe(
      'Stock table:\n\n' +
        '| Item | Qty | Price |\n' +
        '| --- | --- | --- |\n' +
        '| Pear \\| crate | 1 | £2.00 |\n' +
        '| Apples | 3 | £1.50 |\n',
    );
  });

  it('does not invent a table when run x-positions do not line up', () => {
    const page = makePage([
      row(['One', 'Two', 'Three'], [60, 200, 320], 700),
      row(['Four', 'Five', 'Six'], [120, 260, 380], 688),
      row(['Seven', 'Eight', 'Nine'], [90, 230, 350], 676),
    ]);

    const markdown = linesToMarkdown([page]);
    expect(markdown).not.toContain('| --- |');
    expect(markdown).toContain('One Two Three Four Five Six Seven Eight Nine');
  });
});

describe('linesToMarkdown escaping and page separators', () => {
  it('escapes Markdown specials in literal text', () => {
    const page = makePage([makeLine('#tag *star* under_score `code` [link]', { y: 700 })]);

    expect(linesToMarkdown([page])).toBe('\\#tag \\*star\\* under\\_score \\`code\\` \\[link]\n');
    expect(escapeMarkdownText('a_b*')).toBe('a\\_b\\*');
    expect(escapeTableCell('a|b *c*')).toBe('a\\|b \\*c\\*');
  });

  it('omits page separators by default and inserts them between pages on request', () => {
    const pages = [
      makePage([makeLine('Page one text.', { y: 700 })], 1),
      makePage([makeLine('Page two text.', { y: 700 })], 2),
    ];

    expect(linesToMarkdown(pages)).not.toContain('<!-- page');
    expect(linesToMarkdown(pages)).toBe('Page one text.\n\nPage two text.\n');

    const marked = linesToMarkdown(pages, { pageSeparator: true });
    expect(marked).toBe('Page one text.\n\n<!-- page 2 -->\n\nPage two text.\n');
  });

  it('returns an empty string for no lines', () => {
    expect(linesToMarkdown([])).toBe('');
    expect(linesToMarkdown([makePage([])])).toBe('');
  });
});
