export interface CityLocation {
  name: string;
  lat: number;
  lng: number;
}

export interface CountryConfig {
  name: string;
  code: string;
  lat: number;
  lng: number;
  cities: CityLocation[];
}

export const WORLD_COUNTRIES: CountryConfig[] = [
  {
    name: 'Uganda',
    code: 'UG',
    lat: 0.3476,
    lng: 32.5825,
    cities: [
      { name: 'Kampala', lat: 0.3476, lng: 32.5825 },
      { name: 'Wakiso', lat: 0.4044, lng: 32.4594 },
      { name: 'Mukono', lat: 0.3533, lng: 32.7553 },
      { name: 'Entebbe', lat: 0.0512, lng: 32.4637 },
      { name: 'Jinja', lat: 0.439, lng: 33.2032 },
      { name: 'Mbarara', lat: -0.6072, lng: 30.6545 },
      { name: 'Gulu', lat: 2.7724, lng: 32.2881 },
      { name: 'Mbale', lat: 1.0821, lng: 34.175 },
      { name: 'Masaka', lat: -0.3338, lng: 31.7341 },
    ],
  },
  {
    name: 'Kenya',
    code: 'KE',
    lat: -1.2921,
    lng: 36.8219,
    cities: [
      { name: 'Nairobi', lat: -1.2921, lng: 36.8219 },
      { name: 'Mombasa', lat: -4.0435, lng: 39.6682 },
      { name: 'Kisumu', lat: -0.0917, lng: 34.768 },
      { name: 'Nakuru', lat: -0.3031, lng: 36.08 },
      { name: 'Eldoret', lat: 0.5143, lng: 35.2698 },
    ],
  },
  {
    name: 'Tanzania',
    code: 'TZ',
    lat: -6.7924,
    lng: 39.2083,
    cities: [
      { name: 'Dar es Salaam', lat: -6.7924, lng: 39.2083 },
      { name: 'Arusha', lat: -3.3869, lng: 36.683 },
      { name: 'Dodoma', lat: -6.163, lng: 35.7516 },
      { name: 'Mwanza', lat: -2.5164, lng: 32.9175 },
    ],
  },
  {
    name: 'Rwanda',
    code: 'RW',
    lat: -1.9441,
    lng: 30.0619,
    cities: [
      { name: 'Kigali', lat: -1.9441, lng: 30.0619 },
      { name: 'Musanze', lat: -1.4998, lng: 29.6349 },
      { name: 'Rubavu', lat: -1.6813, lng: 29.3293 },
    ],
  },
  {
    name: 'Nigeria',
    code: 'NG',
    lat: 6.5244,
    lng: 3.3792,
    cities: [
      { name: 'Lagos', lat: 6.5244, lng: 3.3792 },
      { name: 'Abuja', lat: 9.0765, lng: 7.3986 },
      { name: 'Port Harcourt', lat: 4.8156, lng: 7.0498 },
      { name: 'Kano', lat: 12.0022, lng: 8.592 },
    ],
  },
  {
    name: 'South Africa',
    code: 'ZA',
    lat: -26.2041,
    lng: 28.0473,
    cities: [
      { name: 'Johannesburg', lat: -26.2041, lng: 28.0473 },
      { name: 'Cape Town', lat: -33.9249, lng: 18.4241 },
      { name: 'Durban', lat: -29.8587, lng: 31.0218 },
    ],
  },
  {
    name: 'Ghana',
    code: 'GH',
    lat: 5.6037,
    lng: -0.187,
    cities: [
      { name: 'Accra', lat: 5.6037, lng: -0.187 },
      { name: 'Kumasi', lat: 6.6885, lng: -1.6244 },
    ],
  },
  {
    name: 'United Kingdom',
    code: 'GB',
    lat: 51.5072,
    lng: -0.1276,
    cities: [
      { name: 'London', lat: 51.5072, lng: -0.1276 },
      { name: 'Manchester', lat: 53.4808, lng: -2.2426 },
      { name: 'Birmingham', lat: 52.4862, lng: -1.8904 },
    ],
  },
  {
    name: 'United States',
    code: 'US',
    lat: 40.7128,
    lng: -74.006,
    cities: [
      { name: 'New York', lat: 40.7128, lng: -74.006 },
      { name: 'Los Angeles', lat: 34.0522, lng: -118.2437 },
      { name: 'Houston', lat: 29.7604, lng: -95.3698 },
      { name: 'Chicago', lat: 41.8781, lng: -87.6298 },
    ],
  },
  {
    name: 'Canada',
    code: 'CA',
    lat: 43.6532,
    lng: -79.3832,
    cities: [
      { name: 'Toronto', lat: 43.6532, lng: -79.3832 },
      { name: 'Vancouver', lat: 49.2827, lng: -123.1207 },
      { name: 'Montreal', lat: 45.5017, lng: -73.5673 },
    ],
  },
  {
    name: 'United Arab Emirates',
    code: 'AE',
    lat: 25.2048,
    lng: 55.2708,
    cities: [
      { name: 'Dubai', lat: 25.2048, lng: 55.2708 },
      { name: 'Abu Dhabi', lat: 24.4539, lng: 54.3773 },
    ],
  },
  {
    name: 'India',
    code: 'IN',
    lat: 19.076,
    lng: 72.8777,
    cities: [
      { name: 'Mumbai', lat: 19.076, lng: 72.8777 },
      { name: 'New Delhi', lat: 28.6139, lng: 77.209 },
      { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
    ],
  },
  {
    name: 'Germany',
    code: 'DE',
    lat: 52.52,
    lng: 13.405,
    cities: [
      { name: 'Berlin', lat: 52.52, lng: 13.405 },
      { name: 'Munich', lat: 48.1351, lng: 11.582 },
    ],
  },
  {
    name: 'France',
    code: 'FR',
    lat: 48.8566,
    lng: 2.3522,
    cities: [
      { name: 'Paris', lat: 48.8566, lng: 2.3522 },
      { name: 'Lyon', lat: 45.764, lng: 4.8357 },
    ],
  },
  {
    name: 'Australia',
    code: 'AU',
    lat: -33.8688,
    lng: 151.2093,
    cities: [
      { name: 'Sydney', lat: -33.8688, lng: 151.2093 },
      { name: 'Melbourne', lat: -37.8136, lng: 144.9631 },
    ],
  },
];

export function findCountryConfig(countryName: string): CountryConfig | undefined {
  return WORLD_COUNTRIES.find(
    (c) => c.name.toLowerCase() === countryName.toLowerCase()
  );
}

export function getCitiesForCountry(countryName: string): CityLocation[] {
  if (!countryName || countryName === 'All Countries') {
    return WORLD_COUNTRIES.flatMap((c) => c.cities);
  }
  const found = findCountryConfig(countryName);
  return found ? found.cities : [];
}

export function getCityCoords(countryName: string, cityName: string): { lat: number; lng: number } | null {
  const country = findCountryConfig(countryName);
  if (country) {
    const city = country.cities.find(
      (c) => c.name.toLowerCase() === cityName.toLowerCase()
    );
    if (city) return { lat: city.lat, lng: city.lng };
    return { lat: country.lat, lng: country.lng };
  }
  return null;
}

export const FILTER_LOCATIONS: string[] = [
  'All Cities',
  ...WORLD_COUNTRIES.flatMap((c) => c.cities.map((city) => city.name)),
];

export const POSTING_LOCATIONS: string[] = WORLD_COUNTRIES[0].cities.map((c) => c.name);
