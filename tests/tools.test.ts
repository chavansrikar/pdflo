import { describe, expect, it } from 'vitest';
import {
  getRelatedTools,
  getTool,
  TOOL_CATEGORIES,
  TOOL_MAP,
  TOOLS,
  TOOLS_BY_CATEGORY,
} from '@/lib/tools';

describe('tool catalogue', () => {
  it('publishes 35 unique tools', () => {
    expect(TOOLS).toHaveLength(35);
    expect(new Set(TOOLS.map((tool) => tool.slug)).size).toBe(TOOLS.length);
  });

  it('uses URL-safe slugs', () => {
    for (const tool of TOOLS) {
      expect(tool.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it('gives every tool complete metadata', () => {
    for (const tool of TOOLS) {
      expect(tool.name.length).toBeGreaterThan(2);
      expect(tool.h1.length).toBeGreaterThan(5);
      expect(tool.metaTitle.length).toBeGreaterThan(10);
      expect(tool.metaDescription.length).toBeGreaterThan(40);
      expect(tool.blurb.length).toBeGreaterThan(20);
      expect(tool.intro.length).toBeGreaterThan(40);
      expect(tool.keywords.length).toBeGreaterThanOrEqual(3);
      expect(tool.steps).toHaveLength(3);
      expect(tool.faqs.length).toBeGreaterThanOrEqual(3);
      expect(tool.related.length).toBeGreaterThanOrEqual(2);
      expect(TOOL_CATEGORIES[tool.category]).toBeDefined();
    }
  });

  it('points every related link at a real tool and never at itself', () => {
    for (const tool of TOOLS) {
      for (const slug of tool.related) {
        expect(TOOL_MAP[slug], `${tool.slug} → ${slug}`).toBeDefined();
        expect(slug).not.toBe(tool.slug);
      }
      expect(getRelatedTools(tool)).toHaveLength(tool.related.length);
    }
  });

  it('resolves tools and groups them by category', () => {
    for (const tool of TOOLS) {
      expect(getTool(tool.slug)).toBe(tool);
    }
    const grouped = TOOLS_BY_CATEGORY.flatMap((group) => group.tools);
    expect(grouped).toHaveLength(TOOLS.length);
    expect(new Set(grouped.map((tool) => tool.slug)).size).toBe(TOOLS.length);
  });
});
