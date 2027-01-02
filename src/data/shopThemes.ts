import { ShopThemeColor } from '../types';

export interface ShopThemePreset {
  id: ShopThemeColor;
  label: string;
  hex: string;
  accentHex: string;
  gradientClass: string;
  buttonClass: string;
  buttonHoverClass: string;
  textClass: string;
  tintBgClass: string;
  ringClass: string;
  borderClass: string;
}

export const SHOP_THEMES: Record<ShopThemeColor, ShopThemePreset> = {
  emerald: {
    id: 'emerald',
    label: 'Ozara Green',
    hex: '#00B53F',
    accentHex: '#059669',
    gradientClass: 'from-[#00B53F] via-[#059669] to-[#047857]',
    buttonClass: 'bg-[#00B53F]',
    buttonHoverClass: 'hover:bg-[#009b35]',
    textClass: 'text-[#00B53F]',
    tintBgClass: 'bg-emerald-50 dark:bg-emerald-950/50',
    ringClass: 'ring-[#00B53F]',
    borderClass: 'border-[#00B53F]',
  },
  blue: {
    id: 'blue',
    label: 'Ocean Blue',
    hex: '#0F6FFF',
    accentHex: '#2563EB',
    gradientClass: 'from-[#0F6FFF] via-[#2563EB] to-[#1D4ED8]',
    buttonClass: 'bg-[#0F6FFF]',
    buttonHoverClass: 'hover:bg-[#005ae6]',
    textClass: 'text-[#0F6FFF] dark:text-[#60A5FA]',
    tintBgClass: 'bg-blue-50 dark:bg-blue-950/50',
    ringClass: 'ring-[#0F6FFF]',
    borderClass: 'border-[#0F6FFF]',
  },
  violet: {
    id: 'violet',
    label: 'Royal Violet',
    hex: '#7C3AED',
    accentHex: '#6D28D9',
    gradientClass: 'from-[#7C3AED] via-[#6D28D9] to-[#5B21B6]',
    buttonClass: 'bg-[#7C3AED]',
    buttonHoverClass: 'hover:bg-[#6D28D9]',
    textClass: 'text-[#7C3AED] dark:text-[#A78BFA]',
    tintBgClass: 'bg-violet-50 dark:bg-violet-950/50',
    ringClass: 'ring-[#7C3AED]',
    borderClass: 'border-[#7C3AED]',
  },
  amber: {
    id: 'amber',
    label: 'Sunset Gold',
    hex: '#D97706',
    accentHex: '#F59E0B',
    gradientClass: 'from-[#F59E0B] via-[#D97706] to-[#B45309]',
    buttonClass: 'bg-[#D97706]',
    buttonHoverClass: 'hover:bg-[#B45309]',
    textClass: 'text-[#D97706] dark:text-[#FBBF24]',
    tintBgClass: 'bg-amber-50 dark:bg-amber-950/50',
    ringClass: 'ring-[#D97706]',
    borderClass: 'border-[#D97706]',
  },
  coral: {
    id: 'coral',
    label: 'Coral Red',
    hex: '#EF4444',
    accentHex: '#E11D48',
    gradientClass: 'from-[#F43F5E] via-[#EF4444] to-[#DC2626]',
    buttonClass: 'bg-[#EF4444]',
    buttonHoverClass: 'hover:bg-[#DC2626]',
    textClass: 'text-[#EF4444] dark:text-[#FB7185]',
    tintBgClass: 'bg-rose-50 dark:bg-rose-950/50',
    ringClass: 'ring-[#EF4444]',
    borderClass: 'border-[#EF4444]',
  },
  slate: {
    id: 'slate',
    label: 'Midnight',
    hex: '#18181B',
    accentHex: '#3F3F46',
    gradientClass: 'from-[#18181B] via-[#27272A] to-[#09090B]',
    buttonClass: 'bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-950',
    buttonHoverClass: 'hover:bg-zinc-800 dark:hover:bg-white',
    textClass: 'text-zinc-900 dark:text-zinc-100',
    tintBgClass: 'bg-zinc-100 dark:bg-zinc-800/70',
    ringClass: 'ring-zinc-900 dark:ring-zinc-200',
    borderClass: 'border-zinc-900 dark:border-zinc-200',
  },
};

export const SHOP_THEME_LIST: ShopThemePreset[] = [
  SHOP_THEMES.blue,
  SHOP_THEMES.emerald,
  SHOP_THEMES.violet,
  SHOP_THEMES.amber,
  SHOP_THEMES.coral,
  SHOP_THEMES.slate,
];

export function getShopTheme(color?: string): ShopThemePreset {
  if (color && color in SHOP_THEMES) {
    return SHOP_THEMES[color as ShopThemeColor];
  }
  return SHOP_THEMES.blue;
}

export const EXTRA_SHOP_COIN_COST = 5000;

export const RESERVED_SHOP_HANDLES = new Set<string>([
  'admin',
  'api',
  'shop',
  'shops',
  'ride',
  'rider',
  'riders',
  'shelf-sprout',
  'shelfsprout',
  'uploads',
  'assets',
  'robots',
  'sitemap',
  'auth',
  'login',
  'signup',
  'account',
  'profile',
  'saved',
  'chat',
  'chats',
  'call',
  'sell',
  'coins',
  'wallet',
  'terms',
  'privacy',
  'report',
  'dropship',
  'resell',
  'books',
  'menu',
  'home',
  'browse',
  'categories',
  'category',
  'help',
  'support',
  'emma',
  'apk',
  'app',
  'download',
  'manifest',
  'favicon',
  'index',
]);

export function sanitizeShopHandle(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

export function isReservedShopHandle(handle: string): boolean {
  const clean = handle.toLowerCase().trim();
  return !clean || RESERVED_SHOP_HANDLES.has(clean);
}

export function getShopPathSegment(shop: { handle?: string; id: string }): string {
  const clean = sanitizeShopHandle(shop.handle || '');
  return clean && !isReservedShopHandle(clean) ? clean : shop.id;
}

export function getShopPublicUrl(shop: { handle?: string; id: string }, origin?: string): string {
  const base = (origin || (typeof window !== 'undefined' ? window.location.origin : 'https://ozaraexpress.online')).replace(/\/+$/, '');
  return `${base}/${encodeURIComponent(getShopPathSegment(shop))}`;
}

export function getShopDisplayUrl(shop: { handle?: string; id: string }): string {
  return `ozaraexpress.online/${getShopPathSegment(shop)}`;
}

export function getShopHandleFromPath(pathname: string): string | null {
  const clean = (pathname || '').split('?')[0].split('#')[0];
  if (!clean || clean === '/' || clean.startsWith('/shop/') || clean.startsWith('/api/')) return null;
  if (clean.includes('.')) return null;
  const segments = clean.split('/').filter(Boolean);
  if (segments.length !== 1) return null;
  try {
    const slug = decodeURIComponent(segments[0]).toLowerCase().trim();
    if (!slug || slug.length < 2 || RESERVED_SHOP_HANDLES.has(slug)) return null;
    if (!/^[a-z0-9_-]+$/.test(slug)) return null;
    return slug;
  } catch {
    return null;
  }
}

import { compressImageFileToBlob, uploadImageToR2 } from '../utils/r2Upload';

export async function compressShopImage(
  file: File,
  maxWidth = 480,
  maxHeight = 480,
  quality = 0.78
): Promise<string> {
  const blob = await compressImageFileToBlob(file, maxWidth, maxHeight, quality);
  return uploadImageToR2(blob, file.name);
}
