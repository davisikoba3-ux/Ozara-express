import React from 'react';
import {
  Search,
  MapPin,
  Plus,
  MessageSquare,
  User,
  LogIn,
  Shield,
  LocateFixed,
  Store,
} from 'lucide-react';
import { PageView } from '../types';
import { WORLD_COUNTRIES, getCitiesForCountry } from '../data/locations';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedCountry: string;
  onCountryChange: (country: string) => void;
  selectedDistrict: string;
  onDistrictChange: (district: string) => void;
  onDetectGps: () => void;
  isLocating: boolean;
  onOpenSell: () => void;
  onNavigatePage: (page: PageView) => void;
  activePage: PageView;
  onOpenChat: () => void;
  chatCount: number;
  userEmail: string | null;
  isAdmin: boolean;
  onOpenAuth: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  selectedCountry,
  onCountryChange,
  selectedDistrict,
  onDistrictChange,
  onDetectGps,
  isLocating,
  onOpenSell,
  onNavigatePage,
  activePage,
  onOpenChat,
  chatCount,
  userEmail,
  isAdmin,
  onOpenAuth,
}) => {
  const cities = getCitiesForCountry(selectedCountry);

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Clean Single-Line Wordmark */}
        <button
          type="button"
          onClick={() => onNavigatePage('home')}
          className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00B53F] rounded-md"
        >
          Ozara <span className="text-[#00B53F]">Express</span>
        </button>

        {/* Unified 2027 Command Search + Location Omnibar (Desktop & Tablet) */}
        <div className="flex-1 max-w-xl hidden md:flex items-center bg-zinc-100/90 dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-full overflow-hidden focus-within:bg-white dark:focus-within:bg-zinc-900 focus-within:border-[#00B53F] focus-within:ring-2 focus-within:ring-[#00B53F]/15 transition-all">
          {isAdmin && (
            <div className="relative shrink-0 border-r border-zinc-200 dark:border-zinc-800">
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-[#00B53F]">
                <MapPin className="w-3.5 h-3.5" />
              </div>
              <select
                value={selectedCountry}
                onChange={(e) => onCountryChange(e.target.value)}
                aria-label="Country"
                className="pl-7 pr-5 py-2 bg-transparent text-xs font-semibold text-zinc-800 dark:text-zinc-100 focus:outline-none cursor-pointer appearance-none max-w-[132px]"
              >
                <option value="All Countries" className="dark:bg-zinc-900">All Countries</option>
                {selectedCountry &&
                  selectedCountry !== 'All Countries' &&
                  !WORLD_COUNTRIES.some((c) => c.name === selectedCountry) && (
                    <option value={selectedCountry} className="dark:bg-zinc-900">{selectedCountry}</option>
                  )}
                {WORLD_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.name} className="dark:bg-zinc-900">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative shrink-0 border-r border-zinc-200 dark:border-zinc-800">
            {!isAdmin && (
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#00B53F]">
                <MapPin className="w-3.5 h-3.5" />
              </div>
            )}
            <select
              value={selectedDistrict}
              onChange={(e) => onDistrictChange(e.target.value)}
              aria-label="Nearby City"
              className={`${
                isAdmin ? 'pl-3 pr-5 max-w-[120px]' : 'pl-8 pr-5 max-w-[140px]'
              } py-2 bg-transparent text-xs font-medium text-zinc-700 dark:text-zinc-200 focus:outline-none cursor-pointer appearance-none`}
            >
              <option value="All Cities" className="dark:bg-zinc-900">All</option>
              {cities.map((city) => (
                <option key={city.name} value={city.name} className="dark:bg-zinc-900">
                  {city.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-zinc-400 ml-3 shrink-0 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search..."
              className="w-full px-2.5 py-2 bg-transparent text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={onDetectGps}
              disabled={isLocating}
              title="Use my current location"
              className={`px-3 py-2 text-zinc-400 hover:text-[#00B53F] transition shrink-0 ${
                isLocating ? 'animate-spin text-[#00B53F]' : ''
              }`}
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation & Primary Storefront CTA */}
        <nav className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigatePage('admin')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                activePage === 'admin'
                  ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950'
                  : 'text-[#00B53F] hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
              }`}
              title="Admin"
            >
              <Shield className="w-4 h-4" />
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigatePage('shops')}
            aria-label="Shops"
            className={`px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
              activePage === 'shops' || activePage === 'shop_profile' || activePage === 'shop_create'
                ? 'text-[#0F6FFF] bg-blue-50 dark:bg-blue-950/50'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-[#0F6FFF] hover:bg-blue-50/70 dark:hover:bg-blue-950/30'
            }`}
            title="Shops"
          >
            <Store className="w-4 h-4 text-[#0F6FFF]" />
            <span className="hidden sm:inline">Shops</span>
          </button>

          <button
            type="button"
            onClick={onOpenChat}
            aria-label="Chats"
            className={`px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
              activePage === 'chats'
                ? 'text-[#00B53F] bg-emerald-50/70 dark:bg-emerald-950/40 font-semibold'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900'
            }`}
            title="Chats"
          >
            <MessageSquare className="w-4 h-4 text-[#00B53F]" />
            <span className="hidden sm:inline">Chats</span>
            {chatCount > 0 && (
              <span className="font-mono tabular-nums text-[11px] font-bold text-[#00B53F]">
                ({chatCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigatePage('account')}
            aria-label="Profile"
            className={`px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
              activePage === 'account'
                ? 'text-[#00B53F] bg-emerald-50/70 dark:bg-emerald-950/40 font-semibold'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900'
            }`}
            title="Profile"
          >
            <User className="w-4 h-4 text-[#00B53F]" />
            <span className="hidden sm:inline truncate max-w-[96px]">
              {userEmail ? userEmail.split('@')[0] : 'Profile'}
            </span>
          </button>

          {!userEmail && (
            <button
              type="button"
              onClick={onOpenAuth}
              className={`hidden sm:inline-flex px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                activePage === 'auth'
                  ? 'text-[#00B53F] font-semibold'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSell}
            className="hidden md:inline-flex relative overflow-hidden bg-gradient-to-r from-[#00B53F] to-[#009f37] hover:from-[#00c444] hover:to-[#00a83a] text-white px-4 py-2 rounded-full font-semibold text-xs sm:text-sm transition items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] shadow-sm shadow-[#00B53F]/25 cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-7 bg-white/30 blur-[2px] animate-sell-sheen pointer-events-none"
            />
            <Plus className="w-4 h-4 relative z-10" />
            <span className="relative z-10">Sell</span>
          </button>
        </nav>
      </div>

      {/* Compact Mobile Search Bar */}
      <div className="md:hidden px-3 pb-2 pt-1 flex gap-2 border-t border-zinc-100 dark:border-zinc-900">
        <div className="relative shrink-0 w-24">
          <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none text-[#00B53F]">
            <MapPin className="w-3.5 h-3.5" />
          </div>
          {isAdmin ? (
            <select
              value={selectedCountry}
              onChange={(e) => onCountryChange(e.target.value)}
              aria-label="Country"
              className="w-full pl-6 pr-2 py-1.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 focus:outline-none appearance-none truncate"
            >
              <option value="All Countries">All</option>
              {selectedCountry &&
                selectedCountry !== 'All Countries' &&
                !WORLD_COUNTRIES.some((c) => c.name === selectedCountry) && (
                  <option value={selectedCountry}>{selectedCountry}</option>
                )}
              {WORLD_COUNTRIES.map((c) => (
                <option key={c.code} value={c.name}>{c.name}</option>
              ))}
            </select>
          ) : (
            <select
              value={selectedDistrict}
              onChange={(e) => onDistrictChange(e.target.value)}
              aria-label="Nearby City"
              className="w-full pl-6 pr-2 py-1.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 focus:outline-none appearance-none truncate"
            >
              <option value="All Cities">All</option>
              {cities.map((city) => (
                <option key={city.name} value={city.name}>{city.name}</option>
              ))}
            </select>
          )}
        </div>

        <div className="relative flex-1 flex items-center bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full">
          <Search className="w-3.5 h-3.5 text-zinc-400 ml-2.5 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search..."
            className="w-full px-2 py-1.5 bg-transparent text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onDetectGps}
            disabled={isLocating}
            title="Use my current location"
            className={`px-2 text-zinc-400 hover:text-[#00B53F] shrink-0 ${
              isLocating ? 'animate-spin text-[#00B53F]' : ''
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
