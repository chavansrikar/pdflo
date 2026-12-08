import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ComponentType } from 'react';
import { AnnotateTool } from '@/components/tools/AnnotateTool';
import { CompareTool } from '@/components/tools/CompareTool';
import { CompressTool } from '@/components/tools/CompressTool';
import { CropTool } from '@/components/tools/CropTool';
import { DeletePagesTool } from '@/components/tools/DeletePagesTool';
import { ExcelToPdfTool } from '@/components/tools/ExcelToPdfTool';
import { ExtractPagesTool } from '@/components/tools/ExtractPagesTool';
import { FillFormTool } from '@/components/tools/FillFormTool';
import { FlattenTool } from '@/components/tools/FlattenTool';
import { HtmlToPdfTool } from '@/components/tools/HtmlToPdfTool';
import { ImagesToPdfTool } from '@/components/tools/ImagesToPdfTool';
import { MarkdownToPdfTool } from '@/components/tools/MarkdownToPdfTool';
import { MergeTool } from '@/components/tools/MergeTool';
import { OcrTool } from '@/components/tools/OcrTool';
import { OrganizeTool } from '@/components/tools/OrganizeTool';
import { PageNumbersTool } from '@/components/tools/PageNumbersTool';
import { PdfToExcelTool } from '@/components/tools/PdfToExcelTool';
import { PdfToImagesTool } from '@/components/tools/PdfToImagesTool';
import { PdfToMarkdownTool } from '@/components/tools/PdfToMarkdownTool';
import { PdfToPdfaTool } from '@/components/tools/PdfToPdfaTool';
import { PdfToPowerpointTool } from '@/components/tools/PdfToPowerpointTool';
import { PdfToTextTool } from '@/components/tools/PdfToTextTool';
import { PdfToWordTool } from '@/components/tools/PdfToWordTool';
import { PowerpointToPdfTool } from '@/components/tools/PowerpointToPdfTool';
import { ProtectTool } from '@/components/tools/ProtectTool';
import { RedactTool } from '@/components/tools/RedactTool';
import { RepairTool } from '@/components/tools/RepairTool';
import { RotateTool } from '@/components/tools/RotateTool';
import { ScanToPdfTool } from '@/components/tools/ScanToPdfTool';
import { SignTool } from '@/components/tools/SignTool';
import { SplitTool } from '@/components/tools/SplitTool';
import { TextToPdfTool } from '@/components/tools/TextToPdfTool';
import { ToolGuide } from '@/components/tools/ToolGuide';
import { ToolShell } from '@/components/tools/ToolShell';
import { UnlockTool } from '@/components/tools/UnlockTool';
import { WatermarkTool } from '@/components/tools/WatermarkTool';
import { WordToPdfTool } from '@/components/tools/WordToPdfTool';
import { absoluteUrl, site } from '@/lib/site';
import { getTool, TOOLS } from '@/lib/tools';

type ToolPageProps = {
  params: Promise<{ slug: string }>;
};

const TOOL_COMPONENTS: Record<string, ComponentType> = {
  merge: MergeTool,
  split: SplitTool,
  organize: OrganizeTool,
  'page-numbers': PageNumbersTool,
  watermark: WatermarkTool,
  'images-to-pdf': ImagesToPdfTool,
  'pdf-to-images': PdfToImagesTool,
  compress: CompressTool,
  rotate: RotateTool,
  crop: CropTool,
  'extract-pages': ExtractPagesTool,
  'delete-pages': DeletePagesTool,
  repair: RepairTool,
  compare: CompareTool,
  flatten: FlattenTool,
  'pdf-to-pdfa': PdfToPdfaTool,
  sign: SignTool,
  'fill-forms': FillFormTool,
  redact: RedactTool,
  annotate: AnnotateTool,
  protect: ProtectTool,
  unlock: UnlockTool,
  'ocr-pdf': OcrTool,
  'pdf-to-text': PdfToTextTool,
  'pdf-to-word': PdfToWordTool,
  'pdf-to-excel': PdfToExcelTool,
  'pdf-to-powerpoint': PdfToPowerpointTool,
  'pdf-to-markdown': PdfToMarkdownTool,
  'word-to-pdf': WordToPdfTool,
  'excel-to-pdf': ExcelToPdfTool,
  'powerpoint-to-pdf': PowerpointToPdfTool,
  'html-to-pdf': HtmlToPdfTool,
  'text-to-pdf': TextToPdfTool,
  'markdown-to-pdf': MarkdownToPdfTool,
  'scan-to-pdf': ScanToPdfTool,
};

export const dynamicParams = false;

export function generateStaticParams() {
  return TOOLS.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: ToolPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return {};

  return {
    title: tool.metaTitle,
    description: tool.metaDescription,
    keywords: tool.keywords,
    alternates: { canonical: `/tools/${tool.slug}` },
    openGraph: {
      type: 'website',
      title: `${tool.metaTitle} · ${site.name}`,
      description: tool.metaDescription,
      url: `/tools/${tool.slug}`,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${tool.metaTitle} · ${site.name}`,
      description: tool.metaDescription,
    },
  };
}

export default async function ToolPage({ params }: ToolPageProps) {
  const { slug } = await params;
  const tool = getTool(slug);
  const Tool = TOOL_COMPONENTS[slug];

  if (!tool || !Tool) notFound();

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
          { '@type': 'ListItem', position: 2, name: 'Tools', item: absoluteUrl('/tools') },
          {
            '@type': 'ListItem',
            position: 3,
            name: tool.name,
            item: absoluteUrl(`/tools/${tool.slug}`),
          },
        ],
      },
      {
        '@type': 'SoftwareApplication',
        name: `${site.name} ${tool.name}`,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Any modern browser',
        url: absoluteUrl(`/tools/${tool.slug}`),
        description: tool.metaDescription,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'FAQPage',
        mainEntity: tool.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <ToolShell tool={tool}>
        <Tool />
      </ToolShell>
      <ToolGuide tool={tool} />
    </>
  );
}
