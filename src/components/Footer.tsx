import React from 'react';
import { Globe, MapPin, Phone, Mail } from 'lucide-react';
import { CategoryId } from '../types';
import { getCitiesForCountry } from '../data/locations';

interface FooterProps {
  isAdmin?: boolean;
  currentCountry?: string;
  onSelectCountry?: (country: string, city?: string) => void;
  onSelectDistrict?: (city: string) => void;
  onSelectCategory?: (category: CategoryId) => void;
  onOpenSupport?: () => void;
  onOpenTerms?: () => void;
}

const FOOTER_LOCATIONS: { label: string; country: string; city: string }[] = [
  { label: 'Kampala, Uganda', country: 'Uganda', city: 'Kampala' },
  { label: 'Nairobi, Kenya', country: 'Kenya', city: 'Nairobi' },
  { label: 'Kigali, Rwanda', country: 'Rwanda', city: 'Kigali' },
  { label: 'London, United Kingdom', country: 'United Kingdom', city: 'London' },
  { label: 'Dubai, UAE', country: 'United Arab Emirates', city: 'Dubai' },
  { label: 'New York, USA', country: 'United States', city: 'New York' },
];

const FOOTER_CATEGORIES: { label: string; category: CategoryId }[] = [
  { label: 'Phones & Tablets', category: 'phones' },
  { label: 'Vehicles', category: 'vehicles' },
  { label: 'Motorcycles', category: 'motorcycles' },
  { label: 'Property', category: 'property' },
  { label: 'Solar & Power', category: 'solar' },
  { label: 'Building & Tools', category: 'construction' },
];

export const Footer: React.FC<FooterProps> = ({
  isAdmin = false,
  currentCountry = 'Uganda',
  onSelectCountry,
  onSelectDistrict,
  onSelectCategory,
  onOpenSupport,
  onOpenTerms,
}) => {
  const localCities = getCitiesForCountry(currentCountry).slice(0, 6);

  return (
    <footer className="bg-zinc-950 text-zinc-300 pt-12 pb-20 md:pb-12 border-t border-zinc-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-zinc-800">
          <div className="space-y-3">
            <div className="font-display text-xl font-extrabold tracking-tight text-white">
              Ozara <span className="text-[#00B53F]">Express</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Modern local storefront connecting buyers and verified sellers across communities worldwide.
            </p>
            <div className="flex items-center gap-2 text-xs text-[#00B53F] font-medium">
              <Globe className="w-4 h-4 shrink-0" />
              <span>5+ Years Serving Nearby Communities</span>
            </div>
          </div>

          <div>
            <h4 className="font-display text-white font-semibold text-sm mb-4">
              {isAdmin ? 'Featured Markets' : `Cities in ${currentCountry}`}
            </h4>
            <ul className="space-y-2.5 text-xs text-zinc-400">
              {isAdmin ? (
                FOOTER_LOCATIONS.map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => onSelectCountry?.(item.country, item.city)}
                      className="hover:text-white transition text-left cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))
              ) : localCities.length > 0 ? (
                localCities.map((city) => (
                  <li key={city.name}>
                    <button
                      type="button"
                      onClick={() => onSelectDistrict?.(city.name)}
                      className="hover:text-white transition text-left cursor-pointer"
                    >
                      {city.name}, {currentCountry}
                    </button>
                  </li>
                ))
              ) : (
                <li className="text-zinc-400">All Cities in {currentCountry}</li>
              )}
            </ul>
          </div>

          <div>
            <h4 className="font-display text-white font-semibold text-sm mb-4">
              Departments
            </h4>
            <ul className="space-y-2.5 text-xs text-zinc-400">
              {FOOTER_CATEGORIES.map((item) => (
                <li key={item.category}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory?.(item.category)}
                    className="hover:text-white transition text-left cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-display text-white font-semibold text-sm mb-4">
              Customer Support
            </h4>
            <ul className="space-y-2.5 text-xs text-zinc-400">
              <li className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#00B53F] shrink-0" />
                <span>Worldwide Support · Local Hubs</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#00B53F] shrink-0" />
                <a
                  href="tel:+256747943247"
                  className="font-mono tabular-nums hover:text-white transition font-semibold"
                >
                  +256 747 943247
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#00B53F] shrink-0" />
                <span>support@ozaraexpress.co.ug</span>
              </li>
              <li className="flex flex-wrap items-center gap-3 pt-1.5">
                <a
                  href="tel:+256747943247"
                  className="inline-flex items-center gap-1.5 bg-[#00B53F] hover:bg-[#009b35] text-white px-3.5 py-2 rounded-xl font-semibold text-xs transition"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Contact Now</span>
                </a>
                {onOpenSupport && (
                  <button
                    type="button"
                    onClick={onOpenSupport}
                    className="text-[#00B53F] font-semibold hover:underline cursor-pointer"
                  >
                    Live Chat Support
                  </button>
                )}
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} Ozara Express Marketplace. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <span>Verified Sellers</span>
            <span aria-hidden="true">·</span>
            <span>Local Nearby Matching</span>
            {onOpenTerms && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenTerms}
                  className="text-zinc-300 hover:text-white underline underline-offset-2 transition cursor-pointer"
                >
                  Terms & Conditions
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
