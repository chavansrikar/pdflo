import { describe, expect, it } from 'vitest';
import {
  buildOrganizePages,
  duplicatePageAt,
  PAGE_HISTORY_LIMIT,
  pageHistoryReducer,
  type PageHistory,
} from '@/lib/pdf/page-history';

function snapshot(rotation: number) {
  return buildOrganizePages(1).map((page) => ({ ...page, rotation }));
}

function initialHistory(): PageHistory {
  return { past: [], present: snapshot(0), future: [] };
}

describe('buildOrganizePages', () => {
  it('creates one kept, unrotated instance per source page with unique ids', () => {
    const pages = buildOrganizePages(4);
    expect(pages.map((page) => page.source)).toEqual([0, 1, 2, 3]);
    expect(pages.every((page) => page.rotation === 0 && !page.deleted && !page.copy)).toBe(true);
    expect(new Set(pages.map((page) => page.id)).size).toBe(4);
  });
});

describe('duplicatePageAt', () => {
  it('inserts a kept copy directly after the original', () => {
    const pages = buildOrganizePages(3);
    const result = duplicatePageAt(pages, 1);
    expect(result).not.toBeNull();
    expect(result!.pages.map((page) => page.source)).toEqual([0, 1, 1, 2]);
    expect(result!.pages[2]).toBe(result!.copy);
    expect(result!.copy.copy).toBe(true);
    expect(result!.copy.id).not.toBe(pages[1]!.id);
    expect(result!.copy.deleted).toBe(false);
    expect(pages).toHaveLength(3);
  });

  it('keeps the original rotation and restores a removed page as a kept copy', () => {
    const pages = buildOrganizePages(1).map((page) => ({
      ...page,
      rotation: 180,
      deleted: true,
    }));
    const result = duplicatePageAt(pages, 0);
    expect(result!.copy.rotation).toBe(180);
    expect(result!.copy.deleted).toBe(false);
  });

  it('returns null for an invalid index', () => {
    expect(duplicatePageAt([], 0)).toBeNull();
    expect(duplicatePageAt(buildOrganizePages(1), 2)).toBeNull();
  });
});

describe('pageHistoryReducer', () => {
  it('commits a change, then undoes and redoes it', () => {
    const before = snapshot(0);
    const after = snapshot(90);
    let state: PageHistory = { past: [], present: before, future: [] };

    state = pageHistoryReducer(state, { type: 'commit', pages: after });
    expect(state.present).toBe(after);
    expect(state.past).toEqual([before]);
    expect(state.future).toEqual([]);

    state = pageHistoryReducer(state, { type: 'undo' });
    expect(state.present).toBe(before);
    expect(state.past).toEqual([]);
    expect(state.future[0]).toBe(after);

    state = pageHistoryReducer(state, { type: 'redo' });
    expect(state.present).toBe(after);
    expect(state.past).toEqual([before]);
    expect(state.future).toEqual([]);
  });

  it('clears redo history when a new change is committed', () => {
    let state = initialHistory();
    const after = snapshot(90);
    const replacement = snapshot(180);
    state = pageHistoryReducer(state, { type: 'commit', pages: after });
    state = pageHistoryReducer(state, { type: 'undo' });
    state = pageHistoryReducer(state, { type: 'commit', pages: replacement });
    expect(state.present).toBe(replacement);
    expect(state.future).toEqual([]);
  });

  it('returns the same state when there is nothing to undo or redo', () => {
    const state = initialHistory();
    expect(pageHistoryReducer(state, { type: 'undo' })).toBe(state);
    expect(pageHistoryReducer(state, { type: 'redo' })).toBe(state);
  });

  it('resets history when a new document is loaded', () => {
    let state = initialHistory();
    state = pageHistoryReducer(state, { type: 'commit', pages: snapshot(90) });
    const loaded = snapshot(0);
    state = pageHistoryReducer(state, { type: 'load', pages: loaded });
    expect(state).toEqual({ past: [], present: loaded, future: [] });
  });

  it('caps undo history and drops the oldest snapshots', () => {
    let state = initialHistory();
    for (let step = 1; step <= PAGE_HISTORY_LIMIT + 10; step += 1) {
      state = pageHistoryReducer(state, { type: 'commit', pages: snapshot(step) });
    }
    expect(state.past).toHaveLength(PAGE_HISTORY_LIMIT);

    for (let step = 0; step < PAGE_HISTORY_LIMIT; step += 1) {
      state = pageHistoryReducer(state, { type: 'undo' });
    }
    expect(state.present[0]?.rotation).toBe(10);
    expect(state.past).toEqual([]);

    const exhausted = pageHistoryReducer(state, { type: 'undo' });
    expect(exhausted.present[0]?.rotation).toBe(10);
  });
});
