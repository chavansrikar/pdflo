/**
 * Shared types for the tool catalogue. Tool copy lives in `entries/`, grouped
 * by category; `index.ts` combines the groups into the public registry.
 */

export type ToolCategory = 'organize' | 'edit' | 'convert' | 'optimize' | 'secure';

export type ToolIconName =
  | 'merge'
  | 'split'
  | 'organize'
  | 'page-numbers'
  | 'watermark'
  | 'images-to-pdf'
  | 'pdf-to-images'
  | 'compress'
  | 'rotate'
  | 'extract-pages'
  | 'delete-pages'
  | 'crop'
  | 'sign'
  | 'header-footer'
  | 'clean-pdf'
  | 'pdf-to-text'
  | 'pdf-to-word'
  | 'docx-to-pdf'
  | 'n-up'
  | 'metadata'
  | 'page-size'
  | 'repair'
  | 'flatten'
  | 'pdf-to-pdfa'
  | 'redact'
  | 'annotate'
  | 'protect'
  | 'unlock'
  | 'pdf-to-excel'
  | 'pdf-to-powerpoint'
  | 'excel-to-pdf'
  | 'powerpoint-to-pdf'
  | 'html-to-pdf'
  | 'text-to-pdf'
  | 'markdown-to-pdf'
  | 'scan-to-pdf'
  | 'attachments'
  | 'flip'
  | 'invert'
  | 'booklet'
  | 'markdown'
  | 'pdf-info';

export type Faq = {
  q: string;
  a: string;
};

export type ToolStep = {
  title: string;
  body: string;
};

export type Tool = {
  slug: string;
  name: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  blurb: string;
  intro: string;
  category: ToolCategory;
  icon: ToolIconName;
  /** Price in USD. Every tool is 0 (free forever); future paid tools can set this later. */
  amount: number;
  keywords: readonly string[];
  steps: readonly ToolStep[];
  faqs: readonly Faq[];
  related: readonly string[];
};
