import { describe, expect, it } from 'vitest';
import { groupTextItems } from '@/lib/convert/text-extract';

const item = (str: string, x: number, width: number, y = 700) => ({
  str,
  transform: [10, 0, 0, 10, x, y],
  width,
  height: 10,
});

describe('text item grouping', () => {
  it('keeps wide gaps as separate runs for table columns', () => {
    const [line] = groupTextItems([
      item('Item', 60, 20),
      item('Qty', 300, 18),
      item('Price', 420, 25),
    ]);

    expect(line!.text).toBe('Item Qty Price');
    expect(line!.runs.map((run) => run.text)).toEqual(['Item', 'Qty', 'Price']);
  });

  it('keeps ordinary word spacing in a single run', () => {
    const [line] = groupTextItems([
      item('Revenue', 60, 40),
      item('grew', 103, 22),
      item('by', 128, 10),
    ]);

    expect(line!.text).toBe('Revenue grew by');
    expect(line!.runs).toHaveLength(1);
    expect(line!.runs[0]!.text).toBe('Revenue grew by');
  });

  it('groups rows by baseline and orders runs left to right', () => {
    const lines = groupTextItems([
      item('World', 120, 30, 700),
      item('Hello', 60, 30, 700),
      item('Next', 60, 20, 670),
    ]);

    expect(lines.map((line) => line.text)).toEqual(['Hello World', 'Next']);
    expect(lines[0]!.runs.map((run) => run.text)).toEqual(['Hello', 'World']);
  });
});
