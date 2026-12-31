import { WORLD_COUNTRIES } from '../data/locations';
import { formatUGX } from './format';

export type CurrencyCode = 'UGX' | 'USD';

/** Reference conversion rate used strictly for buyer display (all stored prices remain in UGX). */
export const UGX_PER_USD = 3700;

export const CURRENCY_STORAGE_KEY = 'ozara_currency_v1';

export function convertUgxToUsd(amountUgx: number): number {
  if (!Number.isFinite(amountUgx)) return 0;
  return amountUgx / UGX_PER_USD;
}

export function formatPrice(amountUgx: number, currency: CurrencyCode = 'UGX'): string {
  if (currency === 'USD') {
    const usd = convertUgxToUsd(amountUgx);
    const hasCents = usd > 0 && usd < 100;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: hasCents ? 2 : 0,
    }).format(usd);
  }
  return formatUGX(amountUgx);
}

const COUNTRY_ALIAS_TO_CODE: Record<string, string> = {
  uganda: 'UG',
  ug: 'UG',
  china: 'CN',
  cn: 'CN',
  prc: 'CN',
  uae: 'AE',
  'united arab emirates': 'AE',
  dubai: 'AE',
  'abu dhabi': 'AE',
  ae: 'AE',
  usa: 'US',
  'united states': 'US',
  'united states of america': 'US',
  us: 'US',
  america: 'US',
  uk: 'GB',
  'united kingdom': 'GB',
  britain: 'GB',
  'great britain': 'GB',
  england: 'GB',
  gb: 'GB',
  kenya: 'KE',
  ke: 'KE',
  tanzania: 'TZ',
  tz: 'TZ',
  rwanda: 'RW',
  rw: 'RW',
  nigeria: 'NG',
  ng: 'NG',
  'south africa': 'ZA',
  za: 'ZA',
  ghana: 'GH',
  gh: 'GH',
  canada: 'CA',
  ca: 'CA',
  india: 'IN',
  in: 'IN',
  turkey: 'TR',
  'türkiye': 'TR',
  tr: 'TR',
  germany: 'DE',
  de: 'DE',
  france: 'FR',
  fr: 'FR',
  italy: 'IT',
  it: 'IT',
  japan: 'JP',
  jp: 'JP',
  'south korea': 'KR',
  korea: 'KR',
  kr: 'KR',
  australia: 'AU',
  au: 'AU',
  egypt: 'EG',
  eg: 'EG',
};

const CODE_TO_DISPLAY_NAME: Record<string, string> = {
  UG: 'Uganda',
  CN: 'China',
  AE: 'UAE',
  US: 'USA',
  GB: 'UK',
  KE: 'Kenya',
  TZ: 'Tanzania',
  RW: 'Rwanda',
  NG: 'Nigeria',
  ZA: 'South Africa',
  GH: 'Ghana',
  CA: 'Canada',
  IN: 'India',
  TR: 'Turkey',
  DE: 'Germany',
  FR: 'France',
  IT: 'Italy',
  JP: 'Japan',
  KR: 'South Korea',
  AU: 'Australia',
  EG: 'Egypt',
};

export function getCountryCode(countryName?: string): string {
  const clean = (countryName || 'Uganda').trim().toLowerCase();
  if (!clean) return 'UG';
  if (COUNTRY_ALIAS_TO_CODE[clean]) return COUNTRY_ALIAS_TO_CODE[clean];
  const found = WORLD_COUNTRIES.find(
    (c) => c.name.toLowerCase() === clean || c.code.toLowerCase() === clean
  );
  if (found) return found.code.toUpperCase();
  return '';
}

function codeToFlagEmoji(code: string): string {
  if (!code || code.length !== 2) return '🌍';
  const upper = code.toUpperCase();
  const first = upper.charCodeAt(0);
  const second = upper.charCodeAt(1);
  if (first < 65 || first > 90 || second < 65 || second > 90) return '🌍';
  return String.fromCodePoint(0x1f1e6 + first - 65, 0x1f1e6 + second - 65);
}

export function getCountryFlag(countryName?: string): string {
  const code = getCountryCode(countryName);
  return code ? codeToFlagEmoji(code) : '🌍';
}

export function getCountryDisplayName(countryName?: string): string {
  const raw = (countryName || 'Uganda').trim();
  if (!raw) return 'Uganda';
  const code = getCountryCode(raw);
  if (code && CODE_TO_DISPLAY_NAME[code]) return CODE_TO_DISPLAY_NAME[code];
  return raw;
}

export function normalizeCountryKey(countryName?: string): string {
  const code = getCountryCode(countryName);
  if (code && CODE_TO_DISPLAY_NAME[code]) return CODE_TO_DISPLAY_NAME[code].toLowerCase();
  return (countryName || 'Uganda').trim().toLowerCase() || 'uganda';
}

export function isLocalUganda(countryName?: string): boolean {
  return normalizeCountryKey(countryName) === 'uganda';
}

export interface ShippingInfo {
  isLocal: boolean;
  flag: string;
  countryLabel: string;
  originLabel: string;
  badgeLabel: string;
  shortBadge: string;
  etaShort: string;
  etaLabel: string;
  internationalFreightUgx: number;
}

function getBaseInternationalFreight(code: string): { etaShort: string; baseUgx: number } {
  if (code === 'KE' || code === 'TZ' || code === 'RW') {
    return { etaShort: '3–6 days', baseUgx: 35000 };
  }
  if (code === 'AE' || code === 'IN' || code === 'TR' || code === 'EG') {
    return { etaShort: '6–10 days', baseUgx: 65000 };
  }
  if (code === 'CN' || code === 'JP' || code === 'KR') {
    return { etaShort: '10–18 days', baseUgx: 75000 };
  }
  if (code === 'NG' || code === 'ZA' || code === 'GH') {
    return { etaShort: '5–9 days', baseUgx: 60000 };
  }
  if (code === 'US' || code === 'GB' || code === 'CA' || code === 'DE' || code === 'FR' || code === 'IT' || code === 'AU') {
    return { etaShort: '7–14 days', baseUgx: 95000 };
  }
  return { etaShort: '8–16 days', baseUgx: 85000 };
}

function getCategoryFreightMultiplier(category?: string): number {
  switch ((category || '').toLowerCase()) {
    case 'fashion':
    case 'beauty':
    case 'health':
    case 'babies':
    case 'sports':
      return 0.85;
    case 'phones':
    case 'electronics':
      return 1.0;
    case 'home':
    case 'agriculture':
    case 'pets':
      return 1.35;
    case 'vehicles':
    case 'property':
      return 2.5;
    default:
      return 1.0;
  }
}

export function getShippingInfo(countryName?: string, category?: string): ShippingInfo {
  const code = getCountryCode(countryName);
  const countryLabel = getCountryDisplayName(countryName);
  const flag = code ? codeToFlagEmoji(code) : '🌍';
  const originLabel = `${flag} ${countryLabel}`;

  if (code === 'UG' || !countryName?.trim()) {
    return {
      isLocal: true,
      flag: '🇺🇬',
      countryLabel: 'Uganda',
      originLabel: '🇺🇬 Uganda',
      badgeLabel: 'Ozara Ride (Same-Day Local Delivery)',
      shortBadge: 'Ozara Ride',
      etaShort: 'Same-Day',
      etaLabel: 'Same-day local delivery',
      internationalFreightUgx: 0,
    };
  }

  const { etaShort, baseUgx } = getBaseInternationalFreight(code);
  const multiplier = getCategoryFreightMultiplier(category);
  const freight = Math.round((baseUgx * multiplier) / 5000) * 5000;

  return {
    isLocal: false,
    flag,
    countryLabel,
    originLabel,
    badgeLabel: 'Global Shipping + Ozara Ride Final Drop-off',
    shortBadge: `Global · ${etaShort}`,
    etaShort,
    etaLabel: `Est. ${etaShort} arrival`,
    internationalFreightUgx: freight,
  };
}
