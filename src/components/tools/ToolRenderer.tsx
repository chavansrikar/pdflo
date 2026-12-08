'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';

const Skeleton = () => (
  <div className="h-48 animate-pulse rounded-xl border border-line bg-cream/70" aria-hidden="true" />
);

// Each tool is its own client chunk. A visitor downloading the merge tool no
// longer pays for DOCX, JSZip, OCR, or the other 28 workspaces.
const TOOL_COMPONENTS: Record<string, ComponentType> = {
  'merge-pdf': dynamic(() => import('./MergeTool').then((m) => m.MergeTool), { loading: Skeleton }),
  'split-pdf': dynamic(() => import('./SplitTool').then((m) => m.SplitTool), { loading: Skeleton }),
  'organize-pdf': dynamic(() => import('./OrganizeTool').then((m) => m.OrganizeTool), { loading: Skeleton }),
  'add-page-numbers-to-pdf': dynamic(() => import('./PageNumbersTool').then((m) => m.PageNumbersTool), { loading: Skeleton }),
  'watermark-pdf': dynamic(() => import('./WatermarkTool').then((m) => m.WatermarkTool), { loading: Skeleton }),
  'jpg-to-pdf': dynamic(() => import('./ImagesToPdfTool').then((m) => m.ImagesToPdfTool), { loading: Skeleton }),
  'pdf-to-jpg': dynamic(() => import('./PdfToImagesTool').then((m) => m.PdfToImagesTool), { loading: Skeleton }),
  'compress-pdf': dynamic(() => import('./CompressTool').then((m) => m.CompressTool), { loading: Skeleton }),
  'rotate-pdf': dynamic(() => import('./RotateTool').then((m) => m.RotateTool), { loading: Skeleton }),
  'extract-pdf-pages': dynamic(() => import('./PageSelectionTool').then((m) => m.ExtractPagesTool), { loading: Skeleton }),
  'delete-pdf-pages': dynamic(() => import('./PageSelectionTool').then((m) => m.DeletePagesTool), { loading: Skeleton }),
  'crop-pdf': dynamic(() => import('./CropTool').then((m) => m.CropTool), { loading: Skeleton }),
  'sign-pdf': dynamic(() => import('./SignTool').then((m) => m.SignTool), { loading: Skeleton }),
  'add-header-footer-to-pdf': dynamic(() => import('./HeaderFooterTool').then((m) => m.HeaderFooterTool), { loading: Skeleton }),
  'clean-pdf': dynamic(() => import('./SanitizeTool').then((m) => m.SanitizeTool), { loading: Skeleton }),
  'pdf-to-text': dynamic(() => import('./PdfToTextTool').then((m) => m.PdfToTextTool), { loading: Skeleton }),
  'pdf-to-word': dynamic(() => import('./PdfToWordTool').then((m) => m.PdfToWordTool), { loading: Skeleton }),
  'docx-to-pdf': dynamic(() => import('./DocxToPdfTool').then((m) => m.DocxToPdfTool), { loading: Skeleton }),
  'n-up-pdf': dynamic(() => import('./NUpTool').then((m) => m.NUpTool), { loading: Skeleton }),
  'edit-pdf-metadata': dynamic(() => import('./MetadataTool').then((m) => m.MetadataTool), { loading: Skeleton }),
  'resize-pdf': dynamic(() => import('./PageSizeTool').then((m) => m.PageSizeTool), { loading: Skeleton }),
  'reverse-pdf-pages': dynamic(() => import('./ReverseTool').then((m) => m.ReverseTool), { loading: Skeleton }),
  'remove-blank-pages': dynamic(() => import('./RemoveBlankPagesTool').then((m) => m.RemoveBlankPagesTool), { loading: Skeleton }),
  'interleave-pdf-pages': dynamic(() => import('./InterleaveTool').then((m) => m.InterleaveTool), { loading: Skeleton }),
  'fill-pdf-forms': dynamic(() => import('./FillFormsTool').then((m) => m.FillFormsTool), { loading: Skeleton }),
  'make-pdf-searchable': dynamic(() => import('./SearchablePdfTool').then((m) => m.SearchablePdfTool), { loading: Skeleton }),
  'grayscale-pdf': dynamic(() => import('./GrayscaleTool').then((m) => m.GrayscaleTool), { loading: Skeleton }),
  'add-page-labels': dynamic(() => import('./PageLabelsTool').then((m) => m.PageLabelsTool), { loading: Skeleton }),
  'compare-pdfs': dynamic(() => import('./CompareTool').then((m) => m.CompareTool), { loading: Skeleton }),
  'extract-images-from-pdf': dynamic(() => import('./ExtractImagesTool').then((m) => m.ExtractImagesTool), { loading: Skeleton }),
  'pdf-to-csv': dynamic(() => import('./PdfToCsvTool').then((m) => m.PdfToCsvTool), { loading: Skeleton }),
  'add-image-to-pdf': dynamic(() => import('./AddImageTool').then((m) => m.AddImageTool), { loading: Skeleton }),
  'csv-to-pdf': dynamic(() => import('./CsvToPdfTool').then((m) => m.CsvToPdfTool), { loading: Skeleton }),
  'repair-pdf': dynamic(() => import('./RepairTool').then((m) => m.RepairTool), { loading: Skeleton }),
  'flatten-pdf': dynamic(() => import('./FlattenTool').then((m) => m.FlattenTool), { loading: Skeleton }),
  'pdf-to-pdfa': dynamic(() => import('./PdfToPdfaTool').then((m) => m.PdfToPdfaTool), { loading: Skeleton }),
  'redact-pdf': dynamic(() => import('./RedactTool').then((m) => m.RedactTool), { loading: Skeleton }),
  'annotate-pdf': dynamic(() => import('./AnnotateTool').then((m) => m.AnnotateTool), { loading: Skeleton }),
  'protect-pdf': dynamic(() => import('./ProtectTool').then((m) => m.ProtectTool), { loading: Skeleton }),
  'unlock-pdf': dynamic(() => import('./UnlockTool').then((m) => m.UnlockTool), { loading: Skeleton }),
  'pdf-to-excel': dynamic(() => import('./PdfToExcelTool').then((m) => m.PdfToExcelTool), { loading: Skeleton }),
  'pdf-to-powerpoint': dynamic(() => import('./PdfToPowerpointTool').then((m) => m.PdfToPowerpointTool), { loading: Skeleton }),
  'excel-to-pdf': dynamic(() => import('./ExcelToPdfTool').then((m) => m.ExcelToPdfTool), { loading: Skeleton }),
  'powerpoint-to-pdf': dynamic(() => import('./PowerpointToPdfTool').then((m) => m.PowerpointToPdfTool), { loading: Skeleton }),
  'html-to-pdf': dynamic(() => import('./HtmlToPdfTool').then((m) => m.HtmlToPdfTool), { loading: Skeleton }),
  'text-to-pdf': dynamic(() => import('./TextToPdfTool').then((m) => m.TextToPdfTool), { loading: Skeleton }),
  'markdown-to-pdf': dynamic(() => import('./MarkdownToPdfTool').then((m) => m.MarkdownToPdfTool), { loading: Skeleton }),
  'scan-to-pdf': dynamic(() => import('./ScanToPdfTool').then((m) => m.ScanToPdfTool), { loading: Skeleton }),
};

export function ToolRenderer({ slug }: { slug: string }) {
  const Tool = TOOL_COMPONENTS[slug];
  return Tool ? <Tool /> : <Skeleton />;
}
