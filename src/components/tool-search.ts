import { TOOL_ALIASES, TOOL_CATEGORIES } from '@/lib/tools';
import type { Tool } from '@/lib/tools';

/**
 * Shared tool search used by the directory and the homepage browser.
 * A query matches when every whitespace-separated term appears somewhere
 * in the haystack (order-independent substring match).
 */
export function toolSearchHaystack(tool: Tool): string {
  const category = TOOL_CATEGORIES[tool.category];
  return [
    tool.name,
    tool.h1,
    tool.blurb,
    tool.keywords.join(' '),
    tool.slug,
    tool.slug.replace(/-/g, ' '),
    tool.category,
    category.label,
    category.description,
    TOOL_ALIASES[tool.slug] ?? '',
  ]
    .join(' ')
    .toLowerCase();
}

export function toolMatchesQuery(tool: Tool, query: string): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = toolSearchHaystack(tool);
  return terms.every((term) => haystack.includes(term));
}
