/**
 * Shared responsive tool-card grid classes.
 *
 * This MUST live in a server-safe module (no 'use client'): the homepage
 * is a Server Component, and interpolating a value exported from a client
 * module makes Next.js substitute a client-reference proxy whose
 * stringification is an error message — silently collapsing every grid
 * that used it to a single column.
 */
export const TOOL_GRID =
  'grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3 md:grid-cols-4 xl:grid-cols-6';
