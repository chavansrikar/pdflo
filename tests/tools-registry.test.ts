import { describe, expect, it } from 'vitest';
import {
  POPULAR_SLUGS,
  TOOLS,
  TOOL_MAP,
  TOOLS_BY_CATEGORY,
  getRelatedTools,
  NEW_TOOL_SLUGS,
  TOOL_ALIASES,
} from '@/lib/tools';

describe('tool registry', () => {
  it('has unique slugs', () => {
    const slugs = TOOLS.map((tool) => tool.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('keeps every popular and related slug resolvable', () => {
    for (const slug of POPULAR_SLUGS) {
      expect(TOOL_MAP[slug], `popular slug ${slug}`).toBeDefined();
    }
    for (const tool of TOOLS) {
      expect(tool.related.length, `${tool.slug} related tools`).toBeGreaterThanOrEqual(3);
      expect(tool.related, `${tool.slug} self-link`).not.toContain(tool.slug);
      for (const slug of tool.related) {
        expect(TOOL_MAP[slug], `${tool.slug} -> ${slug}`).toBeDefined();
      }
    }
  });

  it('gives every tool complete guide metadata', () => {
    for (const tool of TOOLS) {
      expect(tool.steps.length, `${tool.slug} steps`).toBeGreaterThanOrEqual(3);
      expect(tool.faqs.length, `${tool.slug} faqs`).toBeGreaterThan(0);
      expect(tool.h1, `${tool.slug} h1`).toBeTruthy();
      expect(tool.metaDescription, `${tool.slug} meta`).toBeTruthy();
    }
  });

  it('groups every tool into exactly one category', () => {
    const grouped = TOOLS_BY_CATEGORY.flatMap((group) => group.tools.map((tool) => tool.slug));
    expect(new Set(grouped).size).toBe(TOOLS.length);
    expect(grouped.length).toBe(TOOLS.length);
  });

  it('resolves the related tools used on tool pages', () => {
    for (const tool of TOOLS) {
      expect(getRelatedTools(tool).length).toBe(tool.related.length);
    }
  });
});


describe('tool presentation metadata', () => {
  it('keeps aliases and new flags resolvable', () => {
    for (const slug of Object.keys(TOOL_ALIASES)) {
      expect(TOOL_MAP[slug], `alias slug ${slug}`).toBeDefined();
    }
    for (const slug of NEW_TOOL_SLUGS) {
      expect(TOOL_MAP[slug], `new slug ${slug}`).toBeDefined();
    }
  });
});
