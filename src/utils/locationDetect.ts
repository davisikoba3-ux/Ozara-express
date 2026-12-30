import { WORLD_COUNTRIES, findCountryConfig } from '../data/locations';

export interface DetectedLocation {
  country: string;
  city: string;
  lat: number;
  lng: number;
  source: 'gps' | 'ip' | 'timezone';
}

const TIMEZONE_TO_COUNTRY: Record<string, { country: string; city: string }> = {
  'Africa/Kampala': { country: 'Uganda', city: 'Kampala' },
  'Africa/Nairobi': { country: 'Kenya', city: 'Nairobi' },
  'Africa/Dar_es_Salaam': { country: 'Tanzania', city: 'Dar es Salaam' },
  'Africa/Kigali': { country: 'Rwanda', city: 'Kigali' },
  'Africa/Lagos': { country: 'Nigeria', city: 'Lagos' },
  'Africa/Johannesburg': { country: 'South Africa', city: 'Johannesburg' },
  'Africa/Accra': { country: 'Ghana', city: 'Accra' },
  'Europe/London': { country: 'United Kingdom', city: 'London' },
  'Europe/Berlin': { country: 'Germany', city: 'Berlin' },
  'Europe/Paris': { country: 'France', city: 'Paris' },
  'Asia/Dubai': { country: 'United Arab Emirates', city: 'Dubai' },
  'Asia/Kolkata': { country: 'India', city: 'Mumbai' },
  'Asia/Calcutta': { country: 'India', city: 'Mumbai' },
  'America/New_York': { country: 'United States', city: 'New York' },
  'America/Chicago': { country: 'United States', city: 'Chicago' },
  'America/Los_Angeles': { country: 'United States', city: 'Los Angeles' },
  'America/Toronto': { country: 'Canada', city: 'Toronto' },
  'Australia/Sydney': { country: 'Australia', city: 'Sydney' },
};

export function normalizeCountryName(rawCountry: string): string {
  const lower = rawCountry.trim().toLowerCase();
  if (lower === 'uk' || lower === 'great britain' || lower === 'united kingdom') return 'United Kingdom';
  if (lower === 'usa' || lower === 'us' || lower === 'united states' || lower === 'united states of america') return 'United States';
  if (lower === 'uae' || lower === 'united arab emirates') return 'United Arab Emirates';
  const match = WORLD_COUNTRIES.find((c) => c.name.toLowerCase() === lower);
  return match ? match.name : rawCountry.trim() || 'Uganda';
}

export function detectTimezoneLocation(): DetectedLocation {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const mapped = TIMEZONE_TO_COUNTRY[tz];
    if (mapped) {
      const cfg = findCountryConfig(mapped.country);
      return {
        country: mapped.country,
        city: mapped.city,
        lat: cfg?.lat ?? 0.3476,
        lng: cfg?.lng ?? 32.5825,
        source: 'timezone',
      };
    }
  } catch {
    // fallback below
  }
  return {
    country: 'Uganda',
    city: 'Kampala',
    lat: 0.3476,
    lng: 32.5825,
    source: 'timezone',
  };
}

export async function detectVisitorLocation(): Promise<DetectedLocation> {
  const fallback = detectTimezoneLocation();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2800);
    const res = await fetch('https://ipwho.is/', { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return fallback;
    const data = await res.json();
    if (data && data.success !== false && data.country) {
      const country = normalizeCountryName(data.country);
      const cfg = findCountryConfig(country);
      return {
        country,
        city: data.city || cfg?.cities[0]?.name || fallback.city,
        lat: typeof data.latitude === 'number' ? data.latitude : cfg?.lat ?? fallback.lat,
        lng: typeof data.longitude === 'number' ? data.longitude : cfg?.lng ?? fallback.lng,
        source: 'ip',
      };
    }
  } catch {
    // silent fallback to timezone
  }
  return fallback;
}

export function detectGpsLocation(): Promise<DetectedLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location is not supported by your browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const fallback = detectTimezoneLocation();
        try {
          const res = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
          );
          if (res.ok) {
            const data = await res.json();
            const country = normalizeCountryName(data.countryName || fallback.country);
            const city = data.city || data.locality || fallback.city;
            resolve({ country, city, lat, lng, source: 'gps' });
            return;
          }
        } catch {
          // fallback with GPS coords
        }
        resolve({ ...fallback, lat, lng, source: 'gps' });
      },
      (err) => {
        reject(new Error(err.message || 'Please allow location permission to find nearby items.'));
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  });
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
