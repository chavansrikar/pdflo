import { TOOL_CATEGORIES } from './categories';
import { CONVERT_TOOLS } from './entries/convert';
import { EDIT_TOOLS } from './entries/edit';
import { OPTIMIZE_TOOLS } from './entries/optimize';
import { ORGANIZE_TOOLS } from './entries/organize';
import { SECURE_TOOLS } from './entries/secure';
import type { Tool, ToolCategory } from './types';

export * from './types';
export { TOOL_CATEGORIES } from './categories';

/**
 * The public tool catalogue. Entries are grouped by category so copy is easy
 * to find; `ToolSlug` is inferred from this array and keeps the UI component
 * map in `src/components/tools/registry.tsx` exhaustive at compile time.
 */
export const TOOLS = [
  ...ORGANIZE_TOOLS,
  ...EDIT_TOOLS,
  ...CONVERT_TOOLS,
  ...OPTIMIZE_TOOLS,
  ...SECURE_TOOLS,
] as const;

export type ToolSlug = (typeof TOOLS)[number]['slug'];

/** Order used on the home page and the top of the tools directory. */
export const POPULAR_SLUGS = [
  'merge-pdf',
  'compress-pdf',
  'split-pdf',
  'pdf-to-word',
  'pdf-to-text',
  'jpg-to-pdf',
  'pdf-to-jpg',
  'organize-pdf',
] as const;

export const NEW_TOOL_SLUGS = new Set<string>([
  'repair-pdf',
  'flatten-pdf',
  'pdf-to-pdfa',
  'redact-pdf',
  'annotate-pdf',
  'protect-pdf',
  'unlock-pdf',
  'pdf-to-excel',
  'pdf-to-powerpoint',
  'excel-to-pdf',
  'powerpoint-to-pdf',
  'html-to-pdf',
  'text-to-pdf',
  'markdown-to-pdf',
  'scan-to-pdf',
  'jpeg-to-jpg',
  'png-to-jpg',
  'jpg-to-png',
  'webp-to-jpg',
  'jpg-to-webp',
  'png-to-webp',
  'webp-to-png',
  'split-by-bookmarks',
  'create-fillable-form',
  'bates-numbering',
  'pdf-to-html',
  'pdf-to-epub',
  'resize-image',
  'deskew-pdf',
  'split-by-text',
  'verify-signatures',
  'pdf-to-svg',
]);

/**
 * Natural-language aliases used by search and the 301 redirects. The key is
 * the canonical tool slug; the value is the phrase people type instead.
 */
export const TOOL_ALIASES: Record<string, string> = {
  'merge-pdf': 'Combine PDF files',
  'split-pdf': 'Break a PDF apart',
  'compress-pdf': 'Make a PDF smaller',
  'extract-pdf-pages': 'Pull out selected pages',
  'delete-pdf-pages': 'Remove pages',
  'clean-pdf': 'Strip hidden data',
  'n-up-pdf': 'Pages per sheet',
  'resize-pdf': 'Change page size',
  'pdf-to-text': 'Extract text',
  'pdf-to-word': 'PDF to Word',
  'docx-to-pdf': 'Word to PDF',
  'jpg-to-pdf': 'Images to PDF',
  'pdf-to-jpg': 'PDF to images',
  'fill-pdf-forms': 'Complete a form',
  'make-pdf-searchable': 'OCR a scan',
  'grayscale-pdf': 'Black and white PDF',
  'add-page-labels': 'Roman numeral pages',
  'compare-pdfs': 'Find text changes',
  'extract-images-from-pdf': 'Pull out embedded images',
  'pdf-to-csv': 'Extract tables as CSV',
  'add-image-to-pdf': 'Stamp a photo or logo',
  'csv-to-pdf': 'Print a CSV as PDF',
  'repair-pdf': 'Rebuild a damaged file',
  'flatten-pdf': 'Make a PDF uneditable',
  'pdf-to-pdfa': 'Archive-ready PDF',
  'redact-pdf': 'Black out sensitive text',
  'annotate-pdf': 'Add notes and marks',
  'protect-pdf': 'Lock with a password',
  'unlock-pdf': 'Remove a known password',
  'pdf-to-excel': 'PDF to spreadsheet',
  'pdf-to-powerpoint': 'PDF to slides',
  'excel-to-pdf': 'Spreadsheet to PDF',
  'powerpoint-to-pdf': 'Slides to PDF',
  'html-to-pdf': 'Web page to PDF',
  'text-to-pdf': 'Plain text to PDF',
  'markdown-to-pdf': 'Markdown to PDF',
  'scan-to-pdf': 'Camera to PDF',
  'jpeg-to-jpg': 'JPEG image to JPG',
  'png-to-jpg': 'PNG image to JPG',
  'jpg-to-png': 'JPG image to PNG',
  'webp-to-jpg': 'WebP image to JPG',
  'jpg-to-webp': 'JPG image to WebP',
  'png-to-webp': 'PNG image to WebP',
  'webp-to-png': 'WebP image to PNG',
  'split-by-bookmarks': 'Split PDF chapters by outline',
  'create-fillable-form': 'Make a PDF fillable',
  'bates-numbering': 'Legal discovery numbering',
  'pdf-to-html': 'PDF as a web page',
  'pdf-to-epub': 'PDF e-book for readers',
  'resize-image': 'Change image dimensions',
  'deskew-pdf': 'Straighten a crooked scan',
  'split-by-text': 'Split at headings in the text',
  'verify-signatures': 'Check digital signatures',
  'pdf-to-svg': 'PDF pages as SVG images',
};

export const TOOL_MAP: Record<string, Tool> = Object.fromEntries(
  TOOLS.map((tool) => [tool.slug, tool]),
);

export const POPULAR_TOOLS: Tool[] = POPULAR_SLUGS.map((slug) => TOOL_MAP[slug]).filter(
  (tool): tool is Tool => Boolean(tool),
);

export function getTool(slug: string): Tool | undefined {
  return TOOL_MAP[slug];
}

export function getRelatedTools(tool: Tool): Tool[] {
  return tool.related
    .map((slug) => TOOL_MAP[slug])
    .filter((related): related is Tool => Boolean(related));
}

export const TOOLS_BY_CATEGORY = (Object.keys(TOOL_CATEGORIES) as ToolCategory[]).map(
  (category) => ({
    category,
    ...TOOL_CATEGORIES[category],
    tools: TOOLS.filter((tool) => tool.category === category),
  }),
);
