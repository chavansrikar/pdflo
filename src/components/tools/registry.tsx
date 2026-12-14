'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { ToolSlug } from '@/lib/tools';

export function ToolSkeleton() {
  return (
    <div className="h-48 animate-pulse rounded-xl border border-line bg-cream/70" aria-hidden="true" />
  );
}

/**
 * Single source of truth for slug -> workspace component. `Record<ToolSlug, …>`
 * makes a missing or unknown tool a typecheck error, so the catalogue and the
 * UI can never drift apart silently.
 *
 * Each entry is a separate client chunk: opening Merge does not download the
 * DOCX, JSZip, OCR, or Office converters.
 */
export const TOOL_COMPONENTS = {
  'merge-pdf': dynamic(() => import('./MergeTool').then((m) => m.MergeTool), { loading: ToolSkeleton }),
  'split-pdf': dynamic(() => import('./SplitTool').then((m) => m.SplitTool), { loading: ToolSkeleton }),
  'split-by-bookmarks': dynamic(() => import('./SplitBookmarksTool').then((m) => m.SplitBookmarksTool), { loading: ToolSkeleton }),
  'split-by-text': dynamic(() => import('./SplitByTextTool').then((m) => m.SplitByTextTool), { loading: ToolSkeleton }),
  'organize-pdf': dynamic(() => import('./OrganizeTool').then((m) => m.OrganizeTool), { loading: ToolSkeleton }),
  'add-page-numbers-to-pdf': dynamic(() => import('./PageNumbersTool').then((m) => m.PageNumbersTool), { loading: ToolSkeleton }),
  'bates-numbering': dynamic(() => import('./BatesTool').then((m) => m.BatesTool), { loading: ToolSkeleton }),
  'watermark-pdf': dynamic(() => import('./WatermarkTool').then((m) => m.WatermarkTool), { loading: ToolSkeleton }),
  'jpg-to-pdf': dynamic(() => import('./ImagesToPdfTool').then((m) => m.ImagesToPdfTool), { loading: ToolSkeleton }),
  'pdf-to-jpg': dynamic(() => import('./PdfToImagesTool').then((m) => m.PdfToImagesTool), { loading: ToolSkeleton }),
  'compress-pdf': dynamic(() => import('./CompressTool').then((m) => m.CompressTool), { loading: ToolSkeleton }),
  'deskew-pdf': dynamic(() => import('./DeskewTool').then((m) => m.DeskewTool), { loading: ToolSkeleton }),
  'rotate-pdf': dynamic(() => import('./RotateTool').then((m) => m.RotateTool), { loading: ToolSkeleton }),
  'flip-pdf': dynamic(() => import('./FlipTool').then((m) => m.FlipTool), { loading: ToolSkeleton }),
  'extract-pdf-pages': dynamic(() => import('./PageSelectionTool').then((m) => m.ExtractPagesTool), { loading: ToolSkeleton }),
  'delete-pdf-pages': dynamic(() => import('./PageSelectionTool').then((m) => m.DeletePagesTool), { loading: ToolSkeleton }),
  'crop-pdf': dynamic(() => import('./CropTool').then((m) => m.CropTool), { loading: ToolSkeleton }),
  'sign-pdf': dynamic(() => import('./SignTool').then((m) => m.SignTool), { loading: ToolSkeleton }),
  'add-header-footer-to-pdf': dynamic(() => import('./HeaderFooterTool').then((m) => m.HeaderFooterTool), { loading: ToolSkeleton }),
  'clean-pdf': dynamic(() => import('./SanitizeTool').then((m) => m.SanitizeTool), { loading: ToolSkeleton }),
  'verify-signatures': dynamic(() => import('./SignatureInspectTool').then((m) => m.SignatureInspectTool), { loading: ToolSkeleton }),
  'pdf-to-text': dynamic(() => import('./PdfToTextTool').then((m) => m.PdfToTextTool), { loading: ToolSkeleton }),
  'pdf-to-html': dynamic(() => import('./PdfToHtmlTool').then((m) => m.PdfToHtmlTool), { loading: ToolSkeleton }),
  'pdf-to-markdown': dynamic(() => import('./PdfToMarkdownTool').then((m) => m.PdfToMarkdownTool), { loading: ToolSkeleton }),
  'pdf-to-word': dynamic(() => import('./PdfToWordTool').then((m) => m.PdfToWordTool), { loading: ToolSkeleton }),
  'pdf-to-epub': dynamic(() => import('./PdfToEpubTool').then((m) => m.PdfToEpubTool), { loading: ToolSkeleton }),
  'docx-to-pdf': dynamic(() => import('./DocxToPdfTool').then((m) => m.DocxToPdfTool), { loading: ToolSkeleton }),
  'n-up-pdf': dynamic(() => import('./NUpTool').then((m) => m.NUpTool), { loading: ToolSkeleton }),
  'booklet-pdf': dynamic(() => import('./BookletTool').then((m) => m.BookletTool), { loading: ToolSkeleton }),
  'edit-pdf-metadata': dynamic(() => import('./MetadataTool').then((m) => m.MetadataTool), { loading: ToolSkeleton }),
  'pdf-info': dynamic(() => import('./PdfInfoTool').then((m) => m.PdfInfoTool), { loading: ToolSkeleton }),
  'edit-pdf': dynamic(() => import('./EditPdfTool').then((m) => m.EditPdfTool), { loading: ToolSkeleton }),
  'resize-pdf': dynamic(() => import('./PageSizeTool').then((m) => m.PageSizeTool), { loading: ToolSkeleton }),
  'reverse-pdf-pages': dynamic(() => import('./ReverseTool').then((m) => m.ReverseTool), { loading: ToolSkeleton }),
  'remove-blank-pages': dynamic(() => import('./RemoveBlankPagesTool').then((m) => m.RemoveBlankPagesTool), { loading: ToolSkeleton }),
  'interleave-pdf-pages': dynamic(() => import('./InterleaveTool').then((m) => m.InterleaveTool), { loading: ToolSkeleton }),
  'fill-pdf-forms': dynamic(() => import('./FillFormsTool').then((m) => m.FillFormsTool), { loading: ToolSkeleton }),
  'create-fillable-form': dynamic(() => import('./CreateFormTool').then((m) => m.CreateFormTool), { loading: ToolSkeleton }),
  'make-pdf-searchable': dynamic(() => import('./SearchablePdfTool').then((m) => m.SearchablePdfTool), { loading: ToolSkeleton }),
  'grayscale-pdf': dynamic(() => import('./GrayscaleTool').then((m) => m.GrayscaleTool), { loading: ToolSkeleton }),
  'invert-pdf': dynamic(() => import('./InvertTool').then((m) => m.InvertTool), { loading: ToolSkeleton }),
  'add-page-labels': dynamic(() => import('./PageLabelsTool').then((m) => m.PageLabelsTool), { loading: ToolSkeleton }),
  'compare-pdfs': dynamic(() => import('./CompareTool').then((m) => m.CompareTool), { loading: ToolSkeleton }),
  'extract-images-from-pdf': dynamic(() => import('./ExtractImagesTool').then((m) => m.ExtractImagesTool), { loading: ToolSkeleton }),
  'pdf-to-csv': dynamic(() => import('./PdfToCsvTool').then((m) => m.PdfToCsvTool), { loading: ToolSkeleton }),
  'add-image-to-pdf': dynamic(() => import('./AddImageTool').then((m) => m.AddImageTool), { loading: ToolSkeleton }),
  'csv-to-pdf': dynamic(() => import('./CsvToPdfTool').then((m) => m.CsvToPdfTool), { loading: ToolSkeleton }),
  'repair-pdf': dynamic(() => import('./RepairTool').then((m) => m.RepairTool), { loading: ToolSkeleton }),
  'flatten-pdf': dynamic(() => import('./FlattenTool').then((m) => m.FlattenTool), { loading: ToolSkeleton }),
  'pdf-to-pdfa': dynamic(() => import('./PdfToPdfaTool').then((m) => m.PdfToPdfaTool), { loading: ToolSkeleton }),
  'redact-pdf': dynamic(() => import('./RedactTool').then((m) => m.RedactTool), { loading: ToolSkeleton }),
  'annotate-pdf': dynamic(() => import('./AnnotateTool').then((m) => m.AnnotateTool), { loading: ToolSkeleton }),
  'pdf-attachments': dynamic(() => import('./AttachmentsTool').then((m) => m.AttachmentsTool), { loading: ToolSkeleton }),
  'protect-pdf': dynamic(() => import('./ProtectTool').then((m) => m.ProtectTool), { loading: ToolSkeleton }),
  'unlock-pdf': dynamic(() => import('./UnlockTool').then((m) => m.UnlockTool), { loading: ToolSkeleton }),
  'pdf-to-excel': dynamic(() => import('./PdfToExcelTool').then((m) => m.PdfToExcelTool), { loading: ToolSkeleton }),
  'pdf-to-powerpoint': dynamic(() => import('./PdfToPowerpointTool').then((m) => m.PdfToPowerpointTool), { loading: ToolSkeleton }),
  'excel-to-pdf': dynamic(() => import('./ExcelToPdfTool').then((m) => m.ExcelToPdfTool), { loading: ToolSkeleton }),
  'powerpoint-to-pdf': dynamic(() => import('./PowerpointToPdfTool').then((m) => m.PowerpointToPdfTool), { loading: ToolSkeleton }),
  'html-to-pdf': dynamic(() => import('./HtmlToPdfTool').then((m) => m.HtmlToPdfTool), { loading: ToolSkeleton }),
  'text-to-pdf': dynamic(() => import('./TextToPdfTool').then((m) => m.TextToPdfTool), { loading: ToolSkeleton }),
  'markdown-to-pdf': dynamic(() => import('./MarkdownToPdfTool').then((m) => m.MarkdownToPdfTool), { loading: ToolSkeleton }),
  'scan-to-pdf': dynamic(() => import('./ScanToPdfTool').then((m) => m.ScanToPdfTool), { loading: ToolSkeleton }),
  'jpeg-to-jpg': dynamic(() => import('./ImageConvertTool').then((m) => m.ImageConvertTool), { loading: ToolSkeleton }),
  'png-to-jpg': dynamic(() => import('./ImageConvertTool').then((m) => m.ImageConvertTool), { loading: ToolSkeleton }),
  'jpg-to-png': dynamic(() => import('./ImageConvertTool').then((m) => m.ImageConvertTool), { loading: ToolSkeleton }),
  'resize-image': dynamic(() => import('./ResizeImageTool').then((m) => m.ResizeImageTool), { loading: ToolSkeleton }),
  'pdf-to-svg': dynamic(() => import('./PdfToSvgTool').then((m) => m.PdfToSvgTool), { loading: ToolSkeleton }),
  'webp-to-jpg': dynamic(() => import('./ImageConvertTool').then((m) => m.ImageConvertTool), { loading: ToolSkeleton }),
  'jpg-to-webp': dynamic(() => import('./ImageConvertTool').then((m) => m.ImageConvertTool), { loading: ToolSkeleton }),
  'png-to-webp': dynamic(() => import('./ImageConvertTool').then((m) => m.ImageConvertTool), { loading: ToolSkeleton }),
  'webp-to-png': dynamic(() => import('./ImageConvertTool').then((m) => m.ImageConvertTool), { loading: ToolSkeleton }),
} satisfies Record<ToolSlug, ComponentType>;

export type RegisteredToolSlug = keyof typeof TOOL_COMPONENTS;

export function getToolComponent(slug: string): ComponentType | undefined {
  return (TOOL_COMPONENTS as Record<string, ComponentType>)[slug];
}
