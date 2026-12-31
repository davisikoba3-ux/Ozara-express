import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface CatalogItem {
  id: string;
  title: string;
  category: string;
  price: number;
  country: string;
  district: string;
  condition: string;
  description: string;
  imageUrl: string;
  sellerName: string;
  sellerPhone?: string;
}

interface ShopSummary {
  id: string;
  name: string;
  handle: string;
  bio: string;
  city: string;
  country: string;
}

const FACEBOOK_URL = 'https://www.facebook.com/profile.php?id=61597881557976';
const WHATSAPP_CHANNEL_URL = 'https://www.whatsapp.com/channel/0029VbAKy7Z47Xe75NjSlE2P';
const TIKTOK_URL = 'https://www.tiktok.com/@ozaraexpress';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function parseInitialCatalogFromSource(): CatalogItem[] {
  try {
    const filePath = path.join(__dirname, 'src', 'data', 'mockListings.ts');
    if (!fs.existsSync(filePath)) return [];
    const src = fs.readFileSync(filePath, 'utf8');
    const items: CatalogItem[] = [];
    const blocks = src.split(/\{\s*\n\s*id:\s*'/).slice(1);
    for (const block of blocks) {
      const id = block.split("'")[0];
      const matchStr = (key: string) => {
        const m = block.match(new RegExp(`${key}:\\s*'((?:[^'\\\\]|\\\\.)*)'`));
        return m ? m[1].replace(/\\'/g, "'") : '';
      };
      const matchNum = (key: string) => {
        const m = block.match(new RegExp(`${key}:\\s*(\\d+)`));
        return m ? Number(m[1]) : 0;
      };
      const title = matchStr('title');
      if (!id || !title) continue;
      items.push({
        id,
        title,
        category: matchStr('category') || 'phones',
        price: matchNum('price'),
        country: matchStr('country') || 'Uganda',
        district: matchStr('district') || 'Kampala',
        condition: matchStr('condition') || 'Used',
        description: matchStr('description') || title,
        imageUrl: matchStr('imageUrl'),
        sellerName: matchStr('name') || 'Ozara Seller',
        sellerPhone: matchStr('phone') || '+256 700 000000',
      });
    }
    return items;
  } catch {
    return [];
  }
}

const FALLBACK_CATALOG = parseInitialCatalogFromSource();
let catalogCache: { items: CatalogItem[]; fetchedAt: number } = {
  items: FALLBACK_CATALOG,
  fetchedAt: 0,
};
let shopsCache: { items: ShopSummary[]; fetchedAt: number } = {
  items: [],
  fetchedAt: 0,
};

function readFirebaseConfig(): { projectId: string; firestoreDatabaseId: string } | null {
  try {
    const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (raw.projectId && raw.firestoreDatabaseId) {
      return {
        projectId: String(raw.projectId),
        firestoreDatabaseId: String(raw.firestoreDatabaseId),
      };
    }
  } catch {
    // ignore invalid config
  }
  return null;
}

async function getPublicCatalog(): Promise<CatalogItem[]> {
  const now = Date.now();
  // Cache for 5 minutes to spare Firestore read quota while keeping sitemap & SEO fresh
  if (now - catalogCache.fetchedAt < 5 * 60 * 1000 && catalogCache.items.length > 0) {
    return catalogCache.items;
  }

  const fb = readFirebaseConfig();
  if (!fb) {
    catalogCache = { items: FALLBACK_CATALOG, fetchedAt: now };
    return FALLBACK_CATALOG;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fb.projectId
    )}/databases/${encodeURIComponent(fb.firestoreDatabaseId)}/documents:runQuery`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'listings' }],
          limit: 100,
        },
      }),
    });
    if (!resp.ok) {
      catalogCache = { items: FALLBACK_CATALOG, fetchedAt: now };
      return FALLBACK_CATALOG;
    }
    const rows = (await resp.json()) as Array<{
      document?: {
        name: string;
        fields?: Record<
          string,
          { stringValue?: string; integerValue?: string; doubleValue?: number }
        >;
      };
    }>;

    const byId = new Map<string, CatalogItem>();
    for (const item of FALLBACK_CATALOG) {
      byId.set(item.id, item);
    }

    for (const row of rows || []) {
      const doc = row.document;
      if (!doc) continue;
      const f = doc.fields || {};
      const id = doc.name.split('/').pop() || '';
      const status = f.status?.stringValue || 'active';
      const autoApproveAt =
        f.autoApproveAt?.integerValue !== undefined
          ? Number(f.autoApproveAt.integerValue)
          : typeof f.autoApproveAt?.doubleValue === 'number'
          ? f.autoApproveAt.doubleValue
          : 0;
      const isPendingHidden = status === 'pending' && autoApproveAt > 0 && now < autoApproveAt;
      if (!id) continue;
      if (status === 'suspended' || isPendingHidden) {
        byId.delete(id);
        continue;
      }
      const title = f.title?.stringValue || '';
      if (!title) continue;
      const priceStr = f.price?.integerValue;
      const price =
        priceStr !== undefined
          ? Number(priceStr)
          : typeof f.price?.doubleValue === 'number'
          ? f.price.doubleValue
          : 0;
      const img = f.imageUrl?.stringValue || '';
      byId.set(id, {
        id,
        title,
        category: f.category?.stringValue || 'phones',
        price,
        country: f.country?.stringValue || 'Uganda',
        district: f.district?.stringValue || 'Kampala',
        condition: f.condition?.stringValue || 'Used',
        description: f.description?.stringValue || title,
        imageUrl: img.startsWith('http') ? img : '',
        sellerName: f.sellerName?.stringValue || 'Ozara Seller',
        sellerPhone: f.sellerPhone?.stringValue || '+256 700 000000',
      });
    }

    const merged = Array.from(byId.values());
    catalogCache = { items: merged, fetchedAt: now };
    return merged;
  } catch {
    catalogCache = { items: FALLBACK_CATALOG, fetchedAt: now };
    return FALLBACK_CATALOG;
  }
}

async function getPublicShops(): Promise<ShopSummary[]> {
  const now = Date.now();
  if (now - shopsCache.fetchedAt < 5 * 60 * 1000 && shopsCache.items.length > 0) {
    return shopsCache.items;
  }
  const fb = readFirebaseConfig();
  if (!fb) return shopsCache.items;

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fb.projectId
    )}/databases/${encodeURIComponent(fb.firestoreDatabaseId)}/documents:runQuery`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'shops' }],
          limit: 100,
        },
      }),
    });
    if (!resp.ok) return shopsCache.items;
    const rows = (await resp.json()) as Array<{
      document?: {
        name: string;
        fields?: Record<string, { stringValue?: string }>;
      };
    }>;
    const items: ShopSummary[] = [];
    for (const row of rows || []) {
      const doc = row.document;
      if (!doc) continue;
      const f = doc.fields || {};
      const id = doc.name.split('/').pop() || '';
      const name = f.name?.stringValue || '';
      if (!id || !name) continue;
      items.push({
        id,
        name,
        handle: f.handle?.stringValue || id,
        bio: f.bio?.stringValue || '',
        city: f.city?.stringValue || 'Kampala',
        country: f.country?.stringValue || 'Uganda',
      });
    }
    shopsCache = { items, fetchedAt: now };
    return items;
  } catch {
    return shopsCache.items;
  }
}

function injectSeoIntoHtml(
  html: string,
  req: Request,
  baseUrl: string,
  catalog: CatalogItem[],
  shops: ShopSummary[]
): string {
  const adId = typeof req.query.ad === 'string' ? req.query.ad : '';
  const catParam = typeof req.query.category === 'string' ? req.query.category : '';
  const reqPath = req.path || '/';

  let title = 'Ozara Express – Buy & Sell Online Marketplace';
  let description =
    'Buy and sell phones, cars, property, electronics, fashion, and home items safely near you on Ozara Express Marketplace.';
  let image = `${baseUrl}/assets/aistudio/image_5b9bd8c_45366812.jpg`;
  let canonical = `${baseUrl}/`;
  let jsonLd: Record<string, unknown>;
  let noscriptHtml = '';

  const matchedProduct = adId ? catalog.find((item) => item.id === adId) : undefined;
  const shopIdFromPath = reqPath.startsWith('/shop/')
    ? decodeURIComponent(reqPath.replace('/shop/', '').split('/')[0])
    : '';
  const matchedShop = shopIdFromPath ? shops.find((s) => s.id === shopIdFromPath) : undefined;

  if (matchedProduct) {
    title = `${matchedProduct.title.slice(0, 48)} – Ozara Express`;
    description = `${matchedProduct.condition} in ${matchedProduct.district}, ${matchedProduct.country} for UGX ${matchedProduct.price.toLocaleString()}. ${matchedProduct.description}`.slice(
      0,
      158
    );
    if (matchedProduct.imageUrl) {
      image = matchedProduct.imageUrl;
    }
    canonical = `${baseUrl}/?ad=${encodeURIComponent(matchedProduct.id)}`;
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: matchedProduct.title,
      description: matchedProduct.description,
      image: matchedProduct.imageUrl ? [matchedProduct.imageUrl] : undefined,
      category: matchedProduct.category,
      itemCondition:
        matchedProduct.condition === 'New'
          ? 'https://schema.org/NewCondition'
          : 'https://schema.org/UsedCondition',
      offers: {
        '@type': 'Offer',
        url: canonical,
        priceCurrency: 'UGX',
        price: matchedProduct.price,
        availability: 'https://schema.org/InStock',
        seller: {
          '@type': 'Person',
          name: matchedProduct.sellerName,
        },
      },
    };
    noscriptHtml = `<noscript><main><h1>${escapeHtml(matchedProduct.title)}</h1><p>Price: UGX ${matchedProduct.price.toLocaleString()}</p><p>${escapeHtml(
      matchedProduct.district
    )}, ${escapeHtml(matchedProduct.country)}</p><p>${escapeHtml(
      matchedProduct.description
    )}</p></main></noscript>`;
  } else if (matchedShop) {
    title = `${matchedShop.name.slice(0, 42)} – Ozara Express Shop`;
    description = `${matchedShop.bio || `Shop from ${matchedShop.name} in ${matchedShop.city}, ${matchedShop.country}.`} Buy safely on Ozara Express.`.slice(0, 158);
    canonical = `${baseUrl}/shop/${encodeURIComponent(matchedShop.id)}`;
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: matchedShop.name,
      url: canonical,
      description,
      address: {
        '@type': 'PostalAddress',
        addressLocality: matchedShop.city,
        addressCountry: matchedShop.country,
      },
    };
    noscriptHtml = `<noscript><main><h1>${escapeHtml(matchedShop.name)} (@${escapeHtml(
      matchedShop.handle
    )})</h1><p>${escapeHtml(description)}</p></main></noscript>`;
  } else if (reqPath === '/shops') {
    title = 'Shops & Verified Stores – Ozara Express';
    description =
      'Discover trusted local shops and brands on Ozara Express. Follow sellers, read customer reviews, and shop directly.';
    canonical = `${baseUrl}/shops`;
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      url: canonical,
      description,
      sameAs: [FACEBOOK_URL, WHATSAPP_CHANNEL_URL, TIKTOK_URL],
    };
    const shopLinks = shops
      .map(
        (s) =>
          `<li><a href="/shop/${encodeURIComponent(s.id)}">${escapeHtml(s.name)} (@${escapeHtml(
            s.handle
          )}) – ${escapeHtml(s.city)}</a></li>`
      )
      .join('');
    noscriptHtml = `<noscript><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(
      description
    )}</p><ul>${shopLinks}</ul></main></noscript>`;
  } else {
    const visibleItems = catParam
      ? catalog.filter((c) => c.category === catParam)
      : catalog;
    if (catParam) {
      const capCat = catParam.charAt(0).toUpperCase() + catParam.slice(1);
      title = `${capCat} for Sale – Ozara Express`;
      description = `Browse ${catParam} listings in Uganda and nearby cities. Buy and sell directly with verified sellers on Ozara Express.`;
      canonical = `${baseUrl}/?category=${encodeURIComponent(catParam)}`;
    }
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      url: canonical,
      description,
      sameAs: [FACEBOOK_URL, WHATSAPP_CHANNEL_URL, TIKTOK_URL],
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: visibleItems.length,
        itemListElement: visibleItems.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Product',
            name: item.title,
            url: `${baseUrl}/?ad=${encodeURIComponent(item.id)}`,
            image: item.imageUrl || undefined,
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
    const links = visibleItems
      .map(
        (item) =>
          `<li><a href="/?ad=${encodeURIComponent(item.id)}">${escapeHtml(
            item.title
          )} – UGX ${item.price.toLocaleString()} (${escapeHtml(item.district)})</a></li>`
      )
      .join('');
    noscriptHtml = `<noscript><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(
      description
    )}</p><ul>${links}</ul></main></noscript>`;
  }

  let updated = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?\/>/i,
      `<meta name="description" content="${escapeHtml(description)}" />`
    )
    .replace(
      /<meta\s+property="og:title"[\s\S]*?\/>/i,
      `<meta property="og:title" content="${escapeHtml(title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"[\s\S]*?\/>/i,
      `<meta property="og:description" content="${escapeHtml(description)}" />`
    )
    .replace(
      /<meta\s+property="og:image"[\s\S]*?\/>/i,
      `<meta property="og:image" content="${escapeHtml(image)}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
      `<meta name="twitter:title" content="${escapeHtml(title)}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
      `<meta name="twitter:description" content="${escapeHtml(description)}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"[\s\S]*?\/>/i,
      `<meta name="twitter:image" content="${escapeHtml(image)}" />`
    );

  const headExtra = `<link rel="canonical" href="${escapeHtml(canonical)}" />\n    <meta property="og:url" content="${escapeHtml(
    canonical
  )}" />\n    <script id="ozara-ld-json" type="application/ld+json">${JSON.stringify(
    jsonLd
  )}</script>`;

  updated = updated.replace('</head>', `  ${headExtra}\n  </head>`);
  if (noscriptHtml) {
    updated = updated.replace('<div id="root"></div>', `<div id="root"></div>\n    ${noscriptHtml}`);
  }
  return updated;
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '5mb' }));

  const resolveBaseUrl = (req: Request): string => {
    const envUrl = process.env.APP_URL?.replace(/\/+$/, '');
    if (envUrl) return envUrl;
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0] || req.protocol || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
    return `${proto}://${host}`;
  };

  // Same-origin public catalog endpoint (5-min cached, zero extra Firestore reads per visitor)
  app.get('/api/catalog', async (_req: Request, res: Response) => {
    const catalog = await getPublicCatalog();
    res.setHeader('Cache-Control', 'public, max-age=120');
    res.json({ items: catalog });
  });

  // Search engine crawler directives
  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = resolveBaseUrl(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /#admin\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  // Dynamic XML Sitemap for Google Search indexing (includes ALL categories + ALL individual products)
  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const baseUrl = resolveBaseUrl(req);
    const categories = [
      'phones',
      'vehicles',
      'property',
      'electronics',
      'laptops',
      'appliances',
      'furniture',
      'fashion',
      'beauty',
      'motorcycles',
      'spareparts',
      'solar',
      'babies',
      'sports',
      'agriculture',
      'animals',
      'construction',
      'books',
      'jobs',
      'services',
    ];
    const now = new Date().toISOString().split('T')[0];
    const [catalog, shops] = await Promise.all([getPublicCatalog(), getPublicShops()]);

    const urls = [
      `<url><loc>${escapeXml(baseUrl)}/</loc><lastmod>${now}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
      `<url><loc>${escapeXml(baseUrl)}/shops</loc><lastmod>${now}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>`,
      ...categories.map(
        (cat) =>
          `<url><loc>${escapeXml(baseUrl)}/?category=${cat}</loc><lastmod>${now}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`
      ),
      ...shops.map(
        (shop) =>
          `<url><loc>${escapeXml(baseUrl)}/shop/${encodeURIComponent(
            shop.id
          )}</loc><lastmod>${now}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`
      ),
      ...catalog.map((item) => {
        const imgXml = item.imageUrl
          ? `<image:image><image:loc>${escapeXml(item.imageUrl)}</image:loc><image:title>${escapeXml(
              item.title
            )}</image:title></image:image>`
          : '';
        return `<url><loc>${escapeXml(baseUrl)}/?ad=${encodeURIComponent(
          item.id
        )}</loc><lastmod>${now}</lastmod><changefreq>daily</changefreq><priority>0.9</priority>${imgXml}</url>`;
      }),
    ];

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join(
        '\n'
      )}\n</urlset>`
    );
  });

  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'Ozara Express Server',
      timestamp: new Date().toISOString(),
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
      },
      appType: 'spa',
    });

    // When HMR is disabled in this environment, prevent Vite's browser client
    // from attempting an HMR WebSocket connection that closes immediately.
    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (result?.code) {
            const patched = result.code
              .replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR disabled: WebSocket connect skipped */'
              )
              .replace(
                'else throw new SendBeforeConnectError("send was called before connect");',
                'else return;'
              )
              .replace(
                'else throw new SendBeforeConnectError("invoke was called before connect");',
                'else return;'
              );
            res
              .status(200)
              .set({
                'Content-Type': 'application/javascript',
                'Cache-Control': 'no-cache',
              })
              .send(patched);
            return;
          }
        } catch {
          // Fall back to default Vite middleware on unexpected transform failure
        }
        next();
      });
    }

    // Inject dynamic product, shop & catalog SEO tags on HTML document requests before Vite serves
    app.use(async (req: Request, res: Response, next: NextFunction) => {
      const isSpaRoute =
        req.path === '/' ||
        req.path === '/index.html' ||
        req.path === '/shops' ||
        req.path.startsWith('/shop/') ||
        req.path === '/rider/signup' ||
        req.path === '/rider/jobs';
      if (
        req.method !== 'GET' ||
        !isSpaRoute ||
        !req.headers.accept?.includes('text/html')
      ) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf8');
        const [catalog, shops] = await Promise.all([getPublicCatalog(), getPublicShops()]);
        const seoHtml = injectSeoIntoHtml(template, req, resolveBaseUrl(req), catalog, shops);
        const transformed = await vite.transformIndexHtml(req.originalUrl, seoHtml);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', async (req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        const html = fs.readFileSync(indexFile, 'utf8');
        const [catalog, shops] = await Promise.all([getPublicCatalog(), getPublicShops()]);
        const seoHtml = injectSeoIntoHtml(html, req, resolveBaseUrl(req), catalog, shops);
        res.status(200).type('text/html').send(seoHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ozara Express server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
