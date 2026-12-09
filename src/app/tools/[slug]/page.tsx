import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { absoluteUrl, site } from '@/lib/site';
import { getTool, TOOLS } from '@/lib/tools';
import { ToolGuide } from '@/components/tools/ToolGuide';
import { ToolRenderer } from '@/components/tools/ToolRenderer';
import { ToolShell } from '@/components/tools/ToolShell';

type ToolPageProps = {
  params: Promise<{ slug: string }>;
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
    keywords: [...tool.keywords],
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
  if (!tool) notFound();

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
        <ToolRenderer slug={slug} />
      </ToolShell>
      <ToolGuide tool={tool} />
    </>
  );
}
