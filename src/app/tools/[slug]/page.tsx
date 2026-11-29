import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ComponentType } from 'react';
import { InterleaveTool } from '@/components/tools/InterleaveTool';
import { RemoveBlankPagesTool } from '@/components/tools/RemoveBlankPagesTool';
import { ReverseTool } from '@/components/tools/ReverseTool';
import { FillFormsTool } from '@/components/tools/FillFormsTool';
import { GrayscaleTool } from '@/components/tools/GrayscaleTool';
import { PageLabelsTool } from '@/components/tools/PageLabelsTool';
import { SearchablePdfTool } from '@/components/tools/SearchablePdfTool';
import { CompareTool } from '@/components/tools/CompareTool';
import { CompressTool } from '@/components/tools/CompressTool';
import { CropTool } from '@/components/tools/CropTool';
import { DocxToPdfTool } from '@/components/tools/DocxToPdfTool';
import { HeaderFooterTool } from '@/components/tools/HeaderFooterTool';
import { ImagesToPdfTool } from '@/components/tools/ImagesToPdfTool';
import { MergeTool } from '@/components/tools/MergeTool';
import { MetadataTool } from '@/components/tools/MetadataTool';
import { NUpTool } from '@/components/tools/NUpTool';
import { OrganizeTool } from '@/components/tools/OrganizeTool';
import { PageNumbersTool } from '@/components/tools/PageNumbersTool';
import { PageSizeTool } from '@/components/tools/PageSizeTool';
import { DeletePagesTool, ExtractPagesTool } from '@/components/tools/PageSelectionTool';
import { PdfToImagesTool } from '@/components/tools/PdfToImagesTool';
import { PdfToTextTool } from '@/components/tools/PdfToTextTool';
import { PdfToWordTool } from '@/components/tools/PdfToWordTool';
import { RotateTool } from '@/components/tools/RotateTool';
import { SanitizeTool } from '@/components/tools/SanitizeTool';
import { SignTool } from '@/components/tools/SignTool';
import { SplitTool } from '@/components/tools/SplitTool';
import { ToolGuide } from '@/components/tools/ToolGuide';
import { ToolShell } from '@/components/tools/ToolShell';
import { WatermarkTool } from '@/components/tools/WatermarkTool';
import { absoluteUrl, site } from '@/lib/site';
import { getTool, TOOLS } from '@/lib/tools';

type ToolPageProps = {
  params: Promise<{ slug: string }>;
};

const TOOL_COMPONENTS: Record<string, ComponentType> = {
  'merge-pdf': MergeTool,
  'split-pdf': SplitTool,
  'organize-pdf': OrganizeTool,
  'add-page-numbers-to-pdf': PageNumbersTool,
  'watermark-pdf': WatermarkTool,
  'jpg-to-pdf': ImagesToPdfTool,
  'pdf-to-jpg': PdfToImagesTool,
  'compress-pdf': CompressTool,
  'rotate-pdf': RotateTool,
  'extract-pdf-pages': ExtractPagesTool,
  'delete-pdf-pages': DeletePagesTool,
  'crop-pdf': CropTool,
  'sign-pdf': SignTool,
  'add-header-footer-to-pdf': HeaderFooterTool,
  'clean-pdf': SanitizeTool,
  'compare-pdfs': CompareTool,
  'pdf-to-text': PdfToTextTool,
  'pdf-to-word': PdfToWordTool,
  'docx-to-pdf': DocxToPdfTool,
  'n-up-pdf': NUpTool,
  'edit-pdf-metadata': MetadataTool,
  'resize-pdf': PageSizeTool,
  'reverse-pdf-pages': ReverseTool,
  'fill-pdf-forms': FillFormsTool,
  'grayscale-pdf': GrayscaleTool,
  'add-page-labels': PageLabelsTool,
  'make-pdf-searchable': SearchablePdfTool,
  'remove-blank-pages': RemoveBlankPagesTool,
  'interleave-pdf-pages': InterleaveTool,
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
        browserRequirements: 'Requires JavaScript',
        url: absoluteUrl(`/tools/${tool.slug}`),
        description: tool.metaDescription,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        isPartOf: { '@type': 'WebSite', name: site.name, url: site.url },
        provider: { '@type': 'Organization', name: site.name, url: site.url },
      },
      {
        '@type': 'HowTo',
        name: tool.h1,
        description: tool.metaDescription,
        step: tool.steps.map((step, index) => ({
          '@type': 'HowToStep',
          position: index + 1,
          name: step.title,
          text: step.body,
          url: absoluteUrl(`/tools/${tool.slug}#step-${index + 1}`),
        })),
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
