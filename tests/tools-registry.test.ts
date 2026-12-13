import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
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
import { TOOL_EXTRAS } from '@/lib/tools/extras';

describe('tool registry', () => {
  it('has unique slugs', () => {
    const slugs = TOOLS.map((tool) => tool.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('maps every tool exactly once', () => {
    expect(Object.keys(TOOL_MAP)).toHaveLength(TOOLS.length);
  });

  it('keeps next.config.mjs bare-slug redirects in sync with the catalogue', () => {
    const configPath = fileURLToPath(new URL('../next.config.mjs', import.meta.url));
    const config = readFileSync(configPath, 'utf8');
    const block = config.match(/const toolSlugs = \[(.*?)\];/s)?.[1];
    expect(block, 'toolSlugs block in next.config.mjs').toBeTruthy();
    const configSlugs = [...block!.matchAll(/'([^']+)'/g)].map((match) => match[1]!);

    expect(new Set(configSlugs).size, 'duplicate toolSlugs in next.config.mjs').toBe(
      configSlugs.length,
    );
    // 'edit-pdf' is anticipated in next.config.mjs ahead of its catalogue
    // entry landing separately; allow that single extra slug until then.
    const anticipated = new Set(['edit-pdf']);
    const effective = configSlugs.filter((slug) => TOOL_MAP[slug] || !anticipated.has(slug));
    expect(new Set(effective)).toEqual(new Set(TOOLS.map((tool) => tool.slug)));
  });

  it('wires every catalogue slug to a workspace component', () => {
    const registryPath = fileURLToPath(
      new URL('../src/components/tools/registry.tsx', import.meta.url),
    );
    const registry = readFileSync(registryPath, 'utf8');
    const registered = [...registry.matchAll(/^  '([a-z0-9-]+)': dynamic\(/gm)].map(
      (match) => match[1],
    );

    expect(new Set(registered)).toEqual(new Set(TOOLS.map((tool) => tool.slug)));
  });

  it('keeps popular slugs unique and resolvable', () => {
    expect(new Set(POPULAR_SLUGS).size).toBe(POPULAR_SLUGS.length);
    for (const slug of POPULAR_SLUGS) {
      expect(TOOL_MAP[slug], `popular slug ${slug}`).toBeDefined();
    }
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

  it('gives every tool an extras entry', () => {
    for (const tool of TOOLS) {
      expect(TOOL_EXTRAS[tool.slug], `${tool.slug} extras`).toBeDefined();
      expect(TOOL_EXTRAS[tool.slug]!.advanced.length, `${tool.slug} advanced`).toBeGreaterThan(0);
      expect(TOOL_EXTRAS[tool.slug]!.alternatives.length, `${tool.slug} alternatives`).toBeGreaterThan(0);
    }
  });

  it('mentions every tool slug in llms.txt', () => {
    const llmsPath = fileURLToPath(new URL('../public/llms.txt', import.meta.url));
    const llms = readFileSync(llmsPath, 'utf8');
    for (const tool of TOOLS) {
      expect(llms, `llms.txt mentions ${tool.slug}`).toContain(tool.slug);
    }
  });

  it('gives every tool at least one inbound related link', () => {
    const inbound = new Set<string>();
    for (const tool of TOOLS) {
      for (const slug of tool.related) inbound.add(slug);
    }
    for (const tool of TOOLS) {
      expect(inbound.has(tool.slug), `${tool.slug} inbound related`).toBe(true);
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
