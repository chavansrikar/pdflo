import { site } from './site';
import { TOOLS } from './tools';

const base = { '@context': 'https://schema.org' };

/** ItemList schema for the tool directory. */
export function toolsJsonLd() {
  return {
    ...base,
    '@type': 'ItemList',
    name: `${site.name} tools`,
    url: `${site.url}/tools`,
    numberOfItems: TOOLS.length,
    itemListElement: TOOLS.map((tool, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: tool.name,
      url: `${site.url}/tools/${tool.slug}`,
    })),
  };
}

/** HowTo + FAQ schema for the guides page. */
export function guidesJsonLd() {
  return {
    ...base,
    '@type': 'CollectionPage',
    name: `${site.name} guides`,
    url: `${site.url}/guides`,
    hasPart: TOOLS.map((tool) => ({
      '@type': 'HowTo',
      name: `How to use ${tool.name}`,
      url: `${site.url}/tools/${tool.slug}`,
      step: tool.steps.map((step, index) => ({
        '@type': 'HowToStep',
        position: index + 1,
        name: step.title,
        text: step.body,
      })),
    })),
  };
}
