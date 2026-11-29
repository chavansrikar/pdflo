import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ToolIcon } from '@/components/ToolIcon';
import { TOOLS } from '@/lib/tools';

// Tools shipped most recently. Kept here so the badge needs no per-tool flag.
export const NEW_TOOL_SLUGS = new Set<string>([
  'docx-to-pdf',
  'n-up-pdf',
  'resize-pdf',
  'edit-pdf-metadata',
  'reverse-pdf-pages',
  'remove-blank-pages',
  'interleave-pdf-pages',
  'fill-pdf-forms',
  'make-pdf-searchable',
  'grayscale-pdf',
  'add-page-labels',
  'compare-pdfs',
]);

export const TOOL_GRID =
  'grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6';

// The words people actually search for, shown quietly under the tool name.
const ALIASES: Record<string, string> = {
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
};

export function ToolCard({ slug }: { slug: string }) {
  const tool = TOOLS.find((item) => item.slug === slug);
  if (!tool) return null;
  const isNew = NEW_TOOL_SLUGS.has(tool.slug);

  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="group flex min-h-[136px] flex-col rounded-xl border border-line bg-white p-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-mint-300 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 sm:min-h-[146px] sm:p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mint-50 text-mint-700 transition-colors group-hover:bg-mint-600 group-hover:text-white sm:h-11 sm:w-11">
          <ToolIcon name={tool.icon} className="h-[19px] w-[19px] sm:h-5 sm:w-5" />
        </span>
        {isNew ? (
          <span className="rounded-full bg-mint-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-mint-800 ring-1 ring-mint-200">
            New!
          </span>
        ) : null}
      </div>

      <span className="mt-3 text-[13px] font-semibold leading-snug text-ink sm:text-sm">{tool.name}</span>
      {ALIASES[tool.slug] ? (
        <span className="mt-0.5 truncate text-[9px] font-medium text-mint-700 sm:text-[10px]">
          {ALIASES[tool.slug]}
        </span>
      ) : null}
      <span className="mt-1 line-clamp-2 flex-1 text-[11px] leading-relaxed text-ink-muted sm:text-xs">
        {tool.blurb}
      </span>

      <span className="mt-2.5 flex items-center justify-between gap-2 border-t border-line/70 pt-2 text-[9px] font-semibold uppercase tracking-[0.08em] sm:text-[10px]">
        <span className="text-mint-700">{tool.amount === 0 ? 'Free' : `$${tool.amount}`}</span>
        <ArrowRight
          className="h-3.5 w-3.5 text-ink-muted/40 transition-transform group-hover:translate-x-0.5 group-hover:text-mint-700"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}
