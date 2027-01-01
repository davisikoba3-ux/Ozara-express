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
  ChevronDown,
  X,
  HandCoins,
  Sun,
  Moon,
} from 'lucide-react';
import { PageView } from '../types';
import { WORLD_COUNTRIES, getCitiesForCountry } from '../data/locations';
import { OzaraLogo } from './OzaraLogo';
import { OzaraCoin } from './OzaraCoin';
import { PWAInstallButton } from './PWAInstallButton';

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
  onOpenPostRequest: () => void;
  onNavigatePage: (page: PageView) => void;
  activePage: PageView;
  onOpenChat: () => void;
  chatCount: number;
  userEmail: string | null;
  isAdmin: boolean;
  onOpenAuth: () => void;
  isDark: boolean;
  onToggleDark: () => void;
  coinsBalance?: number;
  onOpenCoins?: () => void;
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
  onOpenPostRequest,
  onNavigatePage,
  activePage,
  onOpenChat,
  chatCount,
  userEmail,
  isAdmin,
  onOpenAuth,
  isDark,
  onToggleDark,
  coinsBalance = 0,
  onOpenCoins,
}) => {
  const cities = getCitiesForCountry(selectedCountry);

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-4 lg:gap-6">
        {/* Official Ozara Express Logo */}
        <button
          type="button"
          onClick={() => onNavigatePage('home')}
          aria-label="Ozara Express home"
          className="inline-flex items-center shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00B53F] rounded-lg"
        >
          <OzaraLogo className="h-[24px] sm:h-7" />
        </button>

        {/* Unified Search + Location Omnibar (Desktop & Tablet) */}
        <div className="flex-1 max-w-2xl md:min-w-[240px] lg:min-w-[340px] hidden md:flex items-center bg-zinc-100/90 dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-full overflow-hidden focus-within:bg-white dark:focus-within:bg-zinc-900 focus-within:border-[#00B53F] focus-within:ring-2 focus-within:ring-[#00B53F]/15 transition-all">
          {isAdmin && (
            <div className="relative shrink-0 border-r border-zinc-200 dark:border-zinc-800">
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-[#00B53F]">
                <MapPin className="w-3.5 h-3.5" />
              </div>
              <select
                value={selectedCountry}
                onChange={(e) => onCountryChange(e.target.value)}
                aria-label="Country"
                className="pl-7 pr-6 py-2 bg-transparent text-xs font-semibold text-zinc-800 dark:text-zinc-100 focus:outline-none cursor-pointer appearance-none max-w-[132px]"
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
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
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
                isAdmin ? 'pl-3 pr-6 max-w-[120px]' : 'pl-8 pr-6 max-w-[140px]'
              } py-2 bg-transparent text-xs font-medium text-zinc-700 dark:text-zinc-200 focus:outline-none cursor-pointer appearance-none`}
            >
              <option value="All Cities" className="dark:bg-zinc-900">All Cities</option>
              {cities.map((city) => (
                <option key={city.name} value={city.name} className="dark:bg-zinc-900">
                  {city.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
          </div>

          <div className="relative flex-1 flex items-center">
            <Search className="w-4 h-4 text-zinc-400 ml-3 shrink-0 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search phones, cars, shops..."
              className="w-full px-2.5 py-2 bg-transparent text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onDetectGps}
              disabled={isLocating}
              title="Use my current location"
              className={`px-3 py-2 text-zinc-400 hover:text-[#00B53F] transition shrink-0 cursor-pointer ${
                isLocating ? 'animate-pulse text-[#00B53F]' : ''
              }`}
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation & Primary Storefront CTA */}
        <nav className="flex items-center gap-1 sm:gap-2 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigatePage('admin')}
              className={`hidden md:flex min-w-9 h-9 px-2.5 rounded-xl text-xs font-semibold items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
                activePage === 'admin'
                  ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950'
                  : 'text-[#00B53F] hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
              }`}
              title="Admin"
            >
              <Shield className="w-4 h-4" />
              <span className="hidden lg:inline">Admin</span>
            </button>
          )}

          {onOpenCoins && (
            <button
              type="button"
              onClick={onOpenCoins}
              title="My Coins"
              aria-label={`Coins balance: ${coinsBalance.toLocaleString()}`}
              className="hidden xl:inline-flex h-9 px-2.5 rounded-xl text-xs font-bold font-mono tabular-nums text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer"
            >
              <OzaraCoin size={18} />
              <span>{coinsBalance.toLocaleString()}</span>
            </button>
          )}

          <div className="hidden xl:inline-flex">
            <PWAInstallButton variant="header" />
          </div>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="w-9 h-9 rounded-xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            {isDark ? (
              <Sun className="w-[18px] h-[18px] text-amber-400" />
            ) : (
              <Moon className="w-[18px] h-[18px] text-zinc-600" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigatePage('shops')}
            aria-label="Shops"
            className={`hidden md:flex min-w-9 h-9 px-2.5 rounded-xl text-xs sm:text-sm font-semibold items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
              activePage === 'shops' || activePage === 'shop_profile' || activePage === 'shop_create'
                ? 'text-[#0F6FFF] bg-blue-50 dark:bg-blue-950/50'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-[#0F6FFF] hover:bg-blue-50/70 dark:hover:bg-blue-950/30'
            }`}
            title="Shops"
          >
            <Store className="w-[18px] h-[18px] text-[#0F6FFF]" />
            <span className="hidden sm:inline">Shops</span>
          </button>

          <button
            type="button"
            onClick={onOpenChat}
            aria-label="Messages"
            className={`relative min-w-9 h-9 px-2 sm:px-2.5 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
              activePage === 'chats'
                ? 'text-[#00B53F] bg-emerald-50/70 dark:bg-emerald-950/40 font-semibold'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900'
            }`}
            title="Messages"
          >
            <MessageSquare className="w-[19px] h-[19px] text-[#00B53F]" />
            <span className="hidden sm:inline">Messages</span>
            {chatCount > 0 && (
              <span className="sm:hidden absolute top-1 right-1 min-w-[14px] h-[14px] px-1 rounded-full bg-[#00B53F] text-white text-[9px] font-bold flex items-center justify-center">
                {chatCount > 9 ? '9+' : chatCount}
              </span>
            )}
            {chatCount > 0 && (
              <span className="hidden sm:inline font-mono tabular-nums text-[11px] font-bold text-[#00B53F]">
                ({chatCount})
              </span>
            )}
          </button>

          {/* Profile button shown on tablet/desktop (already in BottomNav on mobile) */}
          <button
            type="button"
            onClick={() => onNavigatePage('account')}
            aria-label="Profile"
            className={`hidden md:flex min-w-9 h-9 px-2.5 rounded-xl text-xs sm:text-sm font-medium items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
              activePage === 'account'
                ? 'text-[#00B53F] bg-emerald-50/70 dark:bg-emerald-950/40 font-semibold'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900'
            }`}
            title="Profile"
          >
            <User className="w-[18px] h-[18px] text-[#00B53F]" />
            <span className="hidden lg:inline truncate max-w-[96px]">
              {userEmail ? userEmail.split('@')[0] : 'Profile'}
            </span>
          </button>

          {!userEmail && (
            <button
              type="button"
              onClick={onOpenAuth}
              className={`hidden md:inline-flex h-9 px-2.5 rounded-xl text-xs sm:text-sm font-medium items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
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
            onClick={onOpenPostRequest}
            className={`hidden xl:inline-flex h-9 px-3.5 rounded-full text-xs sm:text-sm font-semibold border transition items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] cursor-pointer ${
              activePage === 'post_request'
                ? 'bg-[#0F6FFF] border-[#0F6FFF] text-white shadow-sm shadow-[#0F6FFF]/25'
                : 'border-[#0F6FFF]/35 bg-blue-50/80 dark:bg-blue-950/45 text-[#0F6FFF] dark:text-blue-300 hover:bg-[#0F6FFF] hover:text-white'
            }`}
          >
            <HandCoins className="w-4 h-4 shrink-0" />
            <span>Post Request</span>
          </button>

          <button
            type="button"
            onClick={onOpenSell}
            className="hidden md:inline-flex relative overflow-hidden bg-gradient-to-r from-[#00B53F] to-[#009f37] hover:from-[#00c444] hover:to-[#00a83a] text-white px-4 h-9 rounded-full font-semibold text-xs sm:text-sm transition items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] shadow-sm shadow-[#00B53F]/25 cursor-pointer"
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

      {/* Clean Mobile Search + City Bar */}
      <div className="md:hidden px-3 pb-2.5 pt-1.5 flex items-center gap-2 border-t border-zinc-100 dark:border-zinc-900">
        <div className="relative shrink-0 w-[108px]">
          <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none text-[#00B53F]">
            <MapPin className="w-3.5 h-3.5" />
          </div>
          {isAdmin ? (
            <select
              value={selectedCountry}
              onChange={(e) => onCountryChange(e.target.value)}
              aria-label="Country"
              className="w-full h-9 pl-6 pr-5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 focus:outline-none appearance-none truncate"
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
              className="w-full h-9 pl-6 pr-5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 focus:outline-none appearance-none truncate"
            >
              <option value="All Cities">All Cities</option>
              {cities.map((city) => (
                <option key={city.name} value={city.name}>{city.name}</option>
              ))}
            </select>
          )}
          <ChevronDown className="w-3 h-3 text-zinc-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
        </div>

        <div className="relative flex-1 flex items-center h-9 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full focus-within:border-[#00B53F] focus-within:bg-white dark:focus-within:bg-zinc-900 transition">
          <Search className="w-3.5 h-3.5 text-zinc-400 ml-3 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search products, shops..."
            className="w-full px-2 py-1.5 bg-transparent text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onDetectGps}
            disabled={isLocating}
            title="Use my current location"
            className={`px-2.5 text-zinc-400 hover:text-[#00B53F] shrink-0 cursor-pointer ${
              isLocating ? 'animate-pulse text-[#00B53F]' : ''
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};

