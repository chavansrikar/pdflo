import type { PageState } from './organize';

/**
 * A page instance in the Organize grid. `source` is the zero-based page index
 * in the uploaded document; `id` is unique per grid instance so duplicated
 * pages can be moved, removed, and previewed independently.
 */
export type OrganizePage = PageState & {
  id: string;
  copy: boolean;
};

export type PageHistory = {
  past: OrganizePage[][];
  present: OrganizePage[];
  future: OrganizePage[][];
};

export type PageHistoryAction =
  | { type: 'load'; pages: OrganizePage[] }
  | { type: 'commit'; pages: OrganizePage[] }
  | { type: 'undo' }
  | { type: 'redo' };

/** How many snapshots Undo can walk back. */
export const PAGE_HISTORY_LIMIT = 50;

let pageIdCounter = 0;

export function makePageId(): string {
  pageIdCounter += 1;
  return `page-${pageIdCounter}`;
}

/** Builds the initial one-instance-per-source-page state for a document. */
export function buildOrganizePages(pageCount: number): OrganizePage[] {
  return Array.from({ length: pageCount }, (_, index) => ({
    id: makePageId(),
    source: index,
    rotation: 0,
    deleted: false,
    copy: false,
  }));
}

/**
 * Inserts a kept copy of the page at `index` directly after it. Returns the new
 * page list and the new instance, or null when the index is invalid.
 */
export function duplicatePageAt(
  pages: OrganizePage[],
  index: number,
): { pages: OrganizePage[]; copy: OrganizePage } | null {
  const original = pages[index];
  if (!original) return null;
  const copy: OrganizePage = {
    ...original,
    id: makePageId(),
    deleted: false,
    copy: true,
  };
  const next = [...pages];
  next.splice(index + 1, 0, copy);
  return { pages: next, copy };
}

export function pageHistoryReducer(state: PageHistory, action: PageHistoryAction): PageHistory {
  switch (action.type) {
    case 'load':
      return { past: [], present: action.pages, future: [] };
    case 'commit':
      return {
        past: [...state.past, state.present].slice(-PAGE_HISTORY_LIMIT),
        present: action.pages,
        future: [],
      };
    case 'undo': {
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future].slice(0, PAGE_HISTORY_LIMIT),
      };
    }
    case 'redo': {
      const next = state.future[0];
      if (!next) return state;
      return {
        past: [...state.past, state.present].slice(-PAGE_HISTORY_LIMIT),
        present: next,
        future: state.future.slice(1),
      };
    }
    default:
      return state;
  }
}
