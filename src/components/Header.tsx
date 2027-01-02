import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  MapPin,
  Plus,
  User,
  Shield,
  LocateFixed,
  ChevronDown,
  X,
  PhoneCall,
  Menu,
  CheckCheck,
  Sun,
  Moon,
} from 'lucide-react';
import { AppNotification, PageView } from '../types';
import { WORLD_COUNTRIES, getCitiesForCountry } from '../data/locations';
import { OzaraLogo } from './OzaraLogo';
import {
  BellAlertIcon,
  MessengerAppIcon,
} from './ServiceIcons';

export interface CallAlertItem {
  id: string;
  listingId: string;
  listingTitle?: string;
  callerName: string;
  status: string;
  createdAt?: number;
}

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
  notifications: AppNotification[];
  unreadNotifCount: number;
  callAlerts: CallAlertItem[];
  onMarkNotificationsRead: () => void;
  onOpenNotification: (notif: AppNotification) => void;
  onOpenCallAlert: (call: CallAlertItem) => void;
  onToggleMenu: () => void;
  hasMenuNotification: boolean;
  userEmail: string | null;
  isAdmin: boolean;
  isDark: boolean;
  onToggleDark: () => void;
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
  notifications,
  unreadNotifCount,
  callAlerts,
  onMarkNotificationsRead,
  onOpenNotification,
  onOpenCallAlert,
  onToggleMenu,
  hasMenuNotification,
  userEmail,
  isAdmin,
  isDark,
  onToggleDark,
  onOpenAuth,
}) => {
  const cities = getCitiesForCountry(selectedCountry);
  const [bellOpen, setBellOpen] = useState(false);
  const bellWrapperRef = useRef<HTMLDivElement | null>(null);

  const ringingCalls = callAlerts.filter((c) => c.status === 'ringing');
  const totalAlertCount = unreadNotifCount + chatCount + ringingCalls.length;

  useEffect(() => {
    if (!bellOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (bellWrapperRef.current && !bellWrapperRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBellOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [bellOpen]);

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => onNavigatePage('home')}
          aria-label="Ozara Express home"
          className="inline-flex items-center shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00B53F] rounded-lg"
        >
          <OzaraLogo className="h-[22px] sm:h-7" />
        </button>

        {/* Unified Search + Location Omnibar (Desktop & Tablet) */}
        <div className="flex-1 max-w-2xl md:min-w-[220px] lg:min-w-[320px] hidden md:flex items-center bg-zinc-100/90 dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-full overflow-hidden focus-within:bg-white dark:focus-within:bg-zinc-900 focus-within:border-[#00B53F] focus-within:ring-2 focus-within:ring-[#00B53F]/15 transition-all">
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

        {/* Right Utility Cluster: Red Bell + Messenger + Menu/Account/Sell */}
        <nav className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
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

          {/* Red Notification Bell (Notifications, Messages & Calls) */}
          <div ref={bellWrapperRef} className="relative">
            <button
              type="button"
              onClick={() => setBellOpen((prev) => !prev)}
              aria-label="Notifications, Messages and Calls"
              aria-expanded={bellOpen}
              title="Notifications, Messages & Calls"
              className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 transition cursor-pointer ${
                bellOpen
                  ? 'bg-red-100 dark:bg-red-950/70 text-red-600 dark:text-red-400'
                  : 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40'
              }`}
            >
              <BellAlertIcon className="w-[21px] h-[21px]" />
              {totalAlertCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-red-600 text-white text-[9px] font-bold font-mono flex items-center justify-center ring-2 ring-white dark:ring-zinc-950">
                  {totalAlertCount > 9 ? '9+' : totalAlertCount}
                </span>
              )}
            </button>

            {bellOpen && (
              <div
                role="dialog"
                aria-label="Alerts, Messages and Calls"
                className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-80 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden z-50 animate-fade-in"
              >
                <div className="px-3.5 py-2.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <BellAlertIcon className="w-4 h-4" />
                    <span className="text-xs font-bold text-zinc-950 dark:text-white">
                      Alerts, Messages &amp; Calls
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkNotificationsRead}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#00B53F] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark read</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setBellOpen(false)}
                      aria-label="Close alerts"
                      className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Quick Channels Strip: Messages + Calls */}
                <div className="grid grid-cols-2 gap-2 p-2.5 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50">
                  <button
                    type="button"
                    onClick={() => {
                      setBellOpen(false);
                      onOpenChat();
                    }}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F] text-left transition cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      <MessengerAppIcon className="w-4 h-4" />
                      <span>Messages</span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] font-bold text-[#00B53F]">
                      {chatCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBellOpen(false);
                      if (callAlerts.length > 0) {
                        onOpenCallAlert(callAlerts[0]);
                      } else {
                        onOpenChat();
                      }
                    }}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-red-400 text-left transition cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      <PhoneCall className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                      <span>Calls</span>
                    </span>
                    <span
                      className={`font-mono tabular-nums text-[11px] font-bold ${
                        ringingCalls.length > 0 ? 'text-red-600' : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {ringingCalls.length > 0 ? `${ringingCalls.length} live` : callAlerts.length}
                    </span>
                  </button>
                </div>

                {/* Live Calls & Notifications Feed */}
                <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
                  {ringingCalls.map((call) => (
                    <button
                      key={`call_${call.id}`}
                      type="button"
                      onClick={() => {
                        setBellOpen(false);
                        onOpenCallAlert(call);
                      }}
                      className="w-full px-3.5 py-2.5 text-left bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100/70 dark:hover:bg-red-950/50 flex items-center justify-between gap-2 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0">
                          <PhoneCall className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-red-700 dark:text-red-300 truncate">
                            Incoming call · {call.callerName}
                          </div>
                          <div className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                            {call.listingTitle || 'Tap to answer or view call'}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-red-600 shrink-0">Answer</span>
                    </button>
                  ))}

                  {notifications.length === 0 && ringingCalls.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      No new notifications right now.
                    </div>
                  ) : (
                    notifications.slice(0, 8).map((notif) => (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() => {
                          setBellOpen(false);
                          onOpenNotification(notif);
                        }}
                        className={`w-full px-3.5 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60 flex items-start gap-2.5 transition cursor-pointer ${
                          !notif.read ? 'bg-red-50/35 dark:bg-red-950/15' : ''
                        }`}
                      >
                        <span
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            !notif.read ? 'bg-red-600' : 'bg-zinc-300 dark:bg-zinc-700'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {notif.title}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2">
                            {notif.body}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Messenger Button */}
          <button
            type="button"
            onClick={onOpenChat}
            aria-label="Messages"
            className={`relative w-8 h-8 sm:w-auto sm:h-9 sm:px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
              activePage === 'chats'
                ? 'text-[#00B53F] bg-emerald-50/70 dark:bg-emerald-950/40 font-semibold'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900'
            }`}
            title="Messages"
          >
            <MessengerAppIcon className="w-5 h-5" />
            <span className="hidden lg:inline">Messages</span>
            {chatCount > 0 && (
              <span className="lg:hidden absolute top-0.5 right-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[#00B53F] text-white text-[9px] font-bold flex items-center justify-center">
                {chatCount > 9 ? '9+' : chatCount}
              </span>
            )}
            {chatCount > 0 && (
              <span className="hidden lg:inline font-mono tabular-nums text-[11px] font-bold text-[#00B53F]">
                ({chatCount})
              </span>
            )}
          </button>

          {/* Clear Light / Dark Mode Switch */}
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 hover:border-[#00B53F] text-zinc-700 dark:text-zinc-200 flex items-center justify-center gap-1.5 text-xs font-semibold shrink-0 transition cursor-pointer"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-zinc-700" />
            )}
            <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>

          {/* Desktop Profile */}
          <button
            type="button"
            onClick={() => (userEmail ? onNavigatePage('account') : onOpenAuth())}
            aria-label={userEmail ? 'Profile' : 'Sign in'}
            className={`hidden md:flex min-w-9 h-9 px-2.5 rounded-xl text-xs font-medium items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
              activePage === 'account'
                ? 'text-[#00B53F] bg-emerald-50/70 dark:bg-emerald-950/40 font-semibold'
                : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900'
            }`}
            title={userEmail ? 'Profile' : 'Sign in'}
          >
            <User className="w-[18px] h-[18px] text-[#00B53F]" />
            <span className="hidden xl:inline truncate max-w-[90px]">
              {userEmail ? userEmail.split('@')[0] : 'Sign in'}
            </span>
          </button>

          {/* Desktop Menu Button (with Red Dot for Notifications & Dark Mode inside Menu) */}
          <button
            type="button"
            onClick={onToggleMenu}
            aria-label="Open Menu"
            title="Menu & Settings (Dark Mode)"
            className="hidden md:flex relative w-9 h-9 rounded-xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 items-center justify-center shrink-0 transition cursor-pointer"
          >
            <Menu className="w-[19px] h-[19px]" />
            {hasMenuNotification && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-600 ring-2 ring-white dark:ring-zinc-950"
              />
            )}
          </button>

          {/* Primary Desktop Blue Sell CTA with Live CSS */}
          <button
            type="button"
            onClick={onOpenSell}
            className="hidden md:inline-flex group relative bg-gradient-to-r from-[#0F6FFF] via-[#1A7BFF] to-[#0052CC] hover:brightness-110 text-white px-4 h-9 rounded-full font-bold text-xs sm:text-sm transition items-center gap-1.5 whitespace-nowrap shrink-0 ring-1 ring-inset ring-white/25 animate-sell-blue-glow active:scale-[0.97] cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-0.5 rounded-full bg-[#0F6FFF]/40 animate-sell-ring"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full overflow-hidden"
            >
              <span className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-sell-sheen" />
            </span>
            <Plus className="relative z-10 w-4 h-4 stroke-[2.75] transition-transform duration-300 group-hover:rotate-90" />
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
