import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';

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

const RESERVED_SHOP_PATHS = new Set<string>([
  'admin', 'api', 'shop', 'shops', 'ride', 'rider', 'riders',
  'shelf-sprout', 'shelfsprout', 'uploads', 'assets', 'robots',
  'sitemap', 'auth', 'login', 'signup', 'account', 'profile',
  'saved', 'chat', 'chats', 'call', 'sell', 'coins', 'wallet',
  'terms', 'privacy', 'report', 'dropship', 'resell', 'books',
  'menu', 'home', 'browse', 'categories', 'category', 'help',
  'support', 'emma', 'apk', 'app', 'download', 'manifest',
  'favicon', 'index',
]);

function extractShopSlug(reqPath: string): string {
  if (!reqPath || reqPath === '/' || reqPath.startsWith('/api/')) return '';
  if (reqPath.startsWith('/shop/')) {
    return decodeURIComponent(reqPath.replace('/shop/', '').split('/')[0] || '').toLowerCase().trim();
  }
  if (reqPath.includes('.')) return '';
  const segments = reqPath.split('/').filter(Boolean);
  if (segments.length !== 1) return '';
  const slug = decodeURIComponent(segments[0]).toLowerCase().trim();
  if (!slug || slug.length < 2 || RESERVED_SHOP_PATHS.has(slug)) return '';
  return /^[a-z0-9_-]+$/.test(slug) ? slug : '';
}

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

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://qmhriazoyrqvlchwwiru.supabase.co';
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_kgIjgX8NocIwgTyvG3A0Yg_wJhsd7cR';

async function getPublicCatalog(): Promise<CatalogItem[]> {
  const now = Date.now();
  // Cache for 5 minutes to keep sitemap & SEO fast
  if (now - catalogCache.fetchedAt < 5 * 60 * 1000 && catalogCache.items.length > 0) {
    return catalogCache.items;
  }

  try {
    const resp = await fetch(`${SUPABASE_URL}/rest/v1/listings?select=*&limit=100`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    });
    if (!resp.ok) {
      catalogCache = { items: FALLBACK_CATALOG, fetchedAt: now };
      return FALLBACK_CATALOG;
    }
    const rows = (await resp.json()) as Array<Record<string, any>>;

    const byId = new Map<string, CatalogItem>();
    for (const item of FALLBACK_CATALOG) {
      byId.set(item.id, item);
    }

    for (const f of rows || []) {
      const id = String(f.id || '');
      const status = String(f.status || 'active');
      const autoApproveAt = Number(f.autoApproveAt || 0);
      const isPendingHidden = status === 'pending' && autoApproveAt > 0 && now < autoApproveAt;
      if (!id) continue;
      if (status === 'suspended' || isPendingHidden) {
        byId.delete(id);
        continue;
      }
      const title = String(f.title || '');
      if (!title) continue;
      const price = Number(f.price || 0);
      const img = String(f.imageUrl || '');
      byId.set(id, {
        id,
        title,
        category: String(f.category || 'phones'),
        price,
        country: String(f.country || 'Uganda'),
        district: String(f.district || 'Kampala'),
        condition: String(f.condition || 'Used'),
        description: String(f.description || title),
        imageUrl: img.startsWith('http') ? img : '',
        sellerName: String(f.sellerName || 'Ozara Seller'),
        sellerPhone: String(f.sellerPhone || '+256 700 000000'),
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

  try {
    const resp = await fetch(`${SUPABASE_URL}/rest/v1/shops?select=*&limit=100`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    });
    if (!resp.ok) return shopsCache.items;
    const rows = (await resp.json()) as Array<Record<string, any>>;
    const items: ShopSummary[] = [];
    for (const f of rows || []) {
      const id = String(f.id || '');
      const name = String(f.name || '');
      if (!id || !name) continue;
      items.push({
        id,
        name,
        handle: String(f.handle || id),
        bio: String(f.bio || ''),
        city: String(f.city || 'Kampala'),
        country: String(f.country || 'Uganda'),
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

  let title = 'Ozara Express — Local & Global Online Marketplace';
  let description =
    'Ozara Express by OZARA+ Technologies (Ozara Technologies, 2027) — your local & global online marketplace for phones, cars, property, fashion, eBooks, and fast delivery.';
  let image = `${baseUrl}/assets/aistudio/image_5b9bd8c_45366812.jpg`;
  let canonical = `${baseUrl}/`;
  let jsonLd: Record<string, unknown>;
  let noscriptHtml = '';

  const matchedProduct = adId ? catalog.find((item) => item.id === adId) : undefined;
  const shopSlugFromPath = extractShopSlug(reqPath);
  const matchedShop = shopSlugFromPath
    ? shops.find((s) => s.handle.toLowerCase() === shopSlugFromPath || s.id.toLowerCase() === shopSlugFromPath)
    : undefined;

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
    const cleanShopSlug =
      matchedShop.handle && !RESERVED_SHOP_PATHS.has(matchedShop.handle.toLowerCase())
        ? matchedShop.handle.toLowerCase()
        : matchedShop.id;
    canonical = `${baseUrl}/${encodeURIComponent(cleanShopSlug)}`;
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
        (s) => {
          const slug = s.handle && !RESERVED_SHOP_PATHS.has(s.handle.toLowerCase()) ? s.handle.toLowerCase() : s.id;
          return `<li><a href="/${encodeURIComponent(slug)}">${escapeHtml(s.name)} (@${escapeHtml(
            s.handle
          )}) – ${escapeHtml(s.city)}</a></li>`;
        }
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
    )
    .replace(
      /<meta\s+property="og:url"[\s\S]*?\/>/i,
      `<meta property="og:url" content="${escapeHtml(canonical)}" />`
    )
    .replace(
      /<meta\s+name="twitter:url"[\s\S]*?\/>/i,
      `<meta name="twitter:url" content="${escapeHtml(canonical)}" />`
    )
    .replace(
      /<link\s+rel="canonical"[\s\S]*?\/>/i,
      `<link rel="canonical" href="${escapeHtml(canonical)}" />`
    );

  const headExtra = `<script id="ozara-ld-json" type="application/ld+json">${JSON.stringify(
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

  const upload = multer({ limits: { fileSize: 20 * 1024 * 1024 } });

  // Cloudflare R2 / Local Upload Endpoint
  app.post('/api/upload', upload.single('file'), async (req: Request, res: Response) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'No file provided' });
      }
      const uploadDir = path.resolve(__dirname, 'public', 'uploads');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const ext = (file.originalname?.split('.').pop() || 'jpg').replace(/[^a-z0-9]/gi, '');
      const filename = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;
      const filePath = path.join(uploadDir, filename);

      fs.writeFileSync(filePath, file.buffer);
      const baseUrl = resolveBaseUrl(req);
      const publicUrl = `${baseUrl}/uploads/${filename}`;
      res.json({ success: true, url: publicUrl });
    } catch (err) {
      res.status(500).json({ success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Same-origin public catalog endpoint (5-min cached, zero extra Firestore reads per visitor)
  app.get('/api/catalog', async (_req: Request, res: Response) => {
    const catalog = await getPublicCatalog();
    res.setHeader('Cache-Control', 'public, max-age=120');
    res.json({ items: catalog });
  });

  // EMMA AI Customer Support Agent (Google Gemini Free Tier via Interactions API)
  app.post('/api/support/emma', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        error:
          'EMMA AI is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets, or reach our team on +256 747 943247.',
      });
    }

    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!rawMessage) {
      return res.status(400).json({ error: 'Please enter a message for EMMA AI.' });
    }
    const customerMessage = rawMessage.slice(0, 1500);
    const customerName =
      typeof req.body?.userName === 'string' && req.body.userName.trim()
        ? req.body.userName.trim().slice(0, 60)
        : 'Customer';
    const customerCity =
      typeof req.body?.city === 'string' && req.body.city.trim()
        ? req.body.city.trim().slice(0, 60)
        : 'Uganda';

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const transcriptLines = rawHistory
      .filter(
        (m: unknown): m is { role: string; text: string } =>
          Boolean(m && typeof m === 'object' && 'text' in m && typeof (m as { text: unknown }).text === 'string')
      )
      .map((m) => {
        const speaker = m.role === 'assistant' ? 'EMMA AI' : customerName;
        return `${speaker}: ${m.text.trim().slice(0, 600)}`;
      });

    const [catalog, shops] = await Promise.all([getPublicCatalog(), getPublicShops()]);
    const topCategories = Array.from(new Set(catalog.map((c) => c.category))).slice(0, 12);
    const sampleListings = catalog
      .slice(0, 10)
      .map(
        (item) =>
          `- ${item.title} (${item.category}, UGX ${item.price.toLocaleString()}, ${item.district}, ${item.condition})`
      )
      .join('\n');
    const sampleShops = shops
      .slice(0, 8)
      .map((s) => `- ${s.name} (@${s.handle}) in ${s.city}`)
      .join('\n');

    const systemInstruction = [
      'You are EMMA AI, the official customer support agent for Ozara Express Marketplace.',
      'Be warm, polite, clear, and concise (2 to 5 short sentences or clean bullet points).',
      'Always reply in plain natural prose without markdown headers or robotic jargon.',
      'Key Ozara Express facts you can help customers with:',
      '- Buying & Selling: Users browse items by category/city or tap the blue Sell button to post a product ad for free with photos.',
      '- Safety First: Always advise buyers to meet sellers in safe public places and inspect items before paying.',
      '- Verified Shops: Sellers can open a free branded shop storefront under Shops in the Menu.',
      '- Ozara Ride: Customers can book express delivery/boda/courier rides or view the live driver map in Menu.',
      '- Shelf Sprout (Books): Readers and writers can browse or publish digital books.',
      '- Dropshipping / Resell: Users can resell catalog products and earn commissions.',
      '- Ozara Coins (OZC): Users earn +15 OZC per social platform followed (WhatsApp Channel, TikTok, Facebook = +45 OZC), +25 OZC for invites, and +10 OZC for sharing products/shops, and can gift Coins to sellers.',
      `- Human Escalation: If the user needs urgent human/admin help, payment dispute assistance, or account recovery, share Ozara Support phone +256 747 943247 or WhatsApp Channel (${WHATSAPP_CHANNEL_URL}).`,
      `Customer context: Name="${customerName}", City="${customerCity}".`,
      topCategories.length ? `Available categories: ${topCategories.join(', ')}.` : '',
      sampleShops ? `Sample verified shops:\n${sampleShops}` : '',
      sampleListings ? `Sample live listings:\n${sampleListings}` : '',
      'Never invent fake order tracking IDs, user passwords, or private account details.',
    ]
      .filter(Boolean)
      .join('\n');

    const inputPrompt = transcriptLines.length
      ? `Recent conversation:\n${transcriptLines.join('\n')}\n\nLatest message from ${customerName}:\n${customerMessage}`
      : customerMessage;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: inputPrompt,
        system_instruction: systemInstruction,
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        return res.status(502).json({
          error: 'EMMA AI did not return a response. Please try again or call +256 747 943247.',
        });
      }

      return res.json({ reply, agent: 'EMMA AI', model: 'gemini-3.5-flash-lite' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('EMMA AI support error:', message);
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;

      if (status === 403 || status === 400 || message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        return res.status(status).json({
          error: 'Please check the Gemini API key in Settings > Secrets so EMMA AI can reply.',
        });
      }
      if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          error: 'EMMA AI is busy right now. Please wait a moment and try again.',
        });
      }
      return res.status(502).json({
        error: 'EMMA AI could not reach support right now. Please try again shortly.',
      });
    }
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
        (shop) => {
          const slug = shop.handle && !RESERVED_SHOP_PATHS.has(shop.handle.toLowerCase()) ? shop.handle.toLowerCase() : shop.id;
          return `<url><loc>${escapeXml(baseUrl)}/${encodeURIComponent(
            slug
          )}</loc><lastmod>${now}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`;
        }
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
        Boolean(extractShopSlug(req.path)) ||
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
