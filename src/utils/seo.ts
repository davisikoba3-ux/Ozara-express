import { Listing } from '../types';

interface SeoConfig {
  title: string;
  description: string;
  image?: string;
  canonicalUrl: string;
  structuredData: Record<string, unknown>;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function upsertStructuredData(data: Record<string, unknown>) {
  let script = document.getElementById('ozara-ld-json') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'ozara-ld-json';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function applySeoMetadata(config: SeoConfig) {
  document.title = config.title;
  upsertMeta('name', 'description', config.description);
  upsertMeta('property', 'og:title', config.title);
  upsertMeta('property', 'og:description', config.description);
  upsertMeta('property', 'og:url', config.canonicalUrl);
  upsertMeta('name', 'twitter:title', config.title);
  upsertMeta('name', 'twitter:description', config.description);

  if (config.image) {
    upsertMeta('property', 'og:image', config.image);
    upsertMeta('name', 'twitter:image', config.image);
  }

  upsertCanonical(config.canonicalUrl);
  upsertStructuredData(config.structuredData);
}

export function buildListingStructuredData(listing: Listing, url: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    description: listing.description,
    image: [listing.imageUrl, ...(listing.additionalImages || [])],
    category: listing.category,
    itemCondition:
      listing.condition === 'New'
        ? 'https://schema.org/NewCondition'
        : 'https://schema.org/UsedCondition',
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'UGX',
      price: listing.price,
      availability:
        listing.status === 'suspended'
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
      seller: {
        '@type': 'Person',
        name: listing.seller.name,
      },
    },
  };
}

export function buildMarketplaceStructuredData(
  listings: Listing[],
  baseUrl: string
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Ozara Express — Local & Global Online Marketplace',
    url: baseUrl,
    description:
      'Ozara Express by OZARA+ Technologies (Ozara Technologies, 2027) — your local & global online marketplace for phones, cars, property, fashion, eBooks, and fast delivery.',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: listings.length,
      itemListElement: listings.map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Product',
          name: item.title,
          url: `${baseUrl}/?ad=${encodeURIComponent(item.id)}`,
          image: item.imageUrl,
          offers: {
            '@type': 'Offer',
            priceCurrency: 'UGX',
            price: item.price,
            availability: 'https://schema.org/InStock',
          },
        },
      })),
    },
  };
}
