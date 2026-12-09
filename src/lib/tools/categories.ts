import type { ToolCategory } from './types';

/**
 * Category order drives the tools directory, the desktop homepage, and the
 * sitemap. Reorder this object to reorder the category sections everywhere.
 */
export const TOOL_CATEGORIES = {
  organize: {
    label: 'Organize',
    description: 'Combine, split, resize, and reorder pages.',
  },
  edit: {
    label: 'Edit',
    description: 'Add numbering, marks, signatures, and annotations.',
  },
  convert: {
    label: 'Convert',
    description: 'Move cleanly between PDFs, images, Office files, HTML, and text.',
  },
  optimize: {
    label: 'Optimize',
    description: 'Compress, repair, flatten, and archive.',
  },
  secure: {
    label: 'Privacy & safety',
    description: 'Strip metadata, hidden extras, and prepare a file for sharing.',
  },
} as const satisfies Record<ToolCategory, { label: string; description: string }>;
