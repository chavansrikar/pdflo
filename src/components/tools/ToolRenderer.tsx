'use client';

import { getToolComponent, ToolSkeleton } from './registry';

/**
 * Resolves a tool slug to its lazily loaded workspace. The heavy map lives in
 * `registry.tsx`; this component stays tiny so the route shell never imports a
 * tool implementation eagerly.
 */
export function ToolRenderer({ slug }: { slug: string }) {
  const Tool = getToolComponent(slug);
  return Tool ? <Tool /> : <ToolSkeleton />;
}
