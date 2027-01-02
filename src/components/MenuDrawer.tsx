import React, { useEffect, useState } from 'react';
import {
  X,
  User,
  Map,
  HandCoins,
  Bookmark,
  Headphones,
  FileText,
  Shield,
  LogOut,
  LogIn,
  Sun,
  Moon,
  Phone,
  Mail,
  MapPin,
  PlusCircle,
  ChevronDown,
  Download,
} from 'lucide-react';
import { PageView } from '../types';
import { CurrencyCode } from '../utils/shipping';
import { OzaraCoin } from './OzaraCoin';
import {
  BooksAppIcon,
  RideAppIcon,
  ResellAppIcon,
  ShopsAppIcon,
  MessengerAppIcon,
} from './ServiceIcons';

interface MenuDrawerProps {
  open: boolean;
  onClose: () => void;
  activePage: PageView;
  userEmail: string | null;
  isAdmin: boolean;
  hasMyShop: boolean;
  savedCount: number;
  chatCount: number;
  unreadNotifCount?: number;
  coinsBalance: number;
  currency: CurrencyCode;
  isDark: boolean;
  onNavigate: (page: PageView) => void;
  onOpenMyShop: () => void;
  onOpenSupport: () => void;
  onChangeCurrency: (c: CurrencyCode) => void;
  onToggleDark: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  officialApkUrl?: string;
}

const DEFAULT_OFFICIAL_APK_URL =
  'https://github.com/user-attachments/assets/ac8201dd-f4f8-4d95-b541-d76274e7bff2';

const TikTokIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.19 8.19 0 0 0 4.76 1.52V6.79a4.84 4.84 0 0 1-1-.1z" />
  </svg>
);

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.82 14.07c-.24.69-1.43 1.33-1.97 1.39-.51.06-1.15.09-1.85-.12-.43-.13-.98-.32-1.69-.62-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.08.92 2.23.08.15.13.33.03.53-.1.2-.15.32-.3.5-.15.18-.31.39-.45.53-.15.15-.3.31-.13.61.17.3.78 1.28 1.67 2.07 1.15 1.02 2.11 1.34 2.41 1.49.3.15.47.12.65-.08.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.81 2.02.96.3.15.5.22.57.35.07.12.07.72-.17 1.41z" />
  </svg>
);

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  open,
  onClose,
  activePage,
  userEmail,
  isAdmin,
  hasMyShop,
  savedCount,
  chatCount,
  unreadNotifCount = 0,
  coinsBalance,
  currency,
  isDark,
  onNavigate,
  onOpenMyShop,
  onOpenSupport,
  onChangeCurrency,
  onToggleDark,
  onOpenAuth,
  onSignOut,
  officialApkUrl = DEFAULT_OFFICIAL_APK_URL,
}) => {
  const safeApkUrl = /^https:\/\/\S+/i.test((officialApkUrl || '').trim())
    ? officialApkUrl.trim()
    : DEFAULT_OFFICIAL_APK_URL;
  const [showMoreSettings, setShowMoreSettings] = useState(false);
  const [showAppearance, setShowAppearance] = useState(false);

  useEffect(() => {
    if (!open) {
      setShowMoreSettings(false);
      setShowAppearance(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const go = (fn: () => void) => {
    onClose();
    fn();
  };

  const tiles: Array<{
    id: string;
    label: string;
    icon: React.ReactNode;
    active?: boolean;
    meta?: string;
    badge?: string;
    danger?: boolean;
    href?: string;
    onClick: () => void;
  }> = [
    {
      id: 'download_apk',
      label: 'Download APK',
      badge: 'NEW',
      href: safeApkUrl,
      icon: <Download className="w-[18px] h-[18px] text-[#00B53F]" />,
      onClick: () => onClose(),
    },
    {
      id: 'account',
      label: 'Profile & Alerts',
      badge: unreadNotifCount > 0 ? String(unreadNotifCount) : undefined,
      icon: <User className="w-[18px] h-[18px] text-[#00B53F]" />,
      active: activePage === 'account',
      onClick: () => go(() => onNavigate('account')),
    },
    {
      id: 'book_ride',
      label: 'Order a Ride',
      icon: <RideAppIcon className="w-5 h-5" />,
      active: activePage === 'book_ride',
      onClick: () => go(() => onNavigate('book_ride')),
    },
    {
      id: 'rider_jobs',
      label: 'Driver Map',
      icon: <Map className="w-[18px] h-[18px] text-teal-600 dark:text-teal-400" />,
      active: activePage === 'rider_jobs',
      onClick: () => go(() => onNavigate('rider_jobs')),
    },
    {
      id: 'rider_signup',
      label: 'Become a Rider',
      icon: <PlusCircle className="w-[18px] h-[18px] text-emerald-600 dark:text-emerald-400" />,
      active: activePage === 'rider_signup',
      onClick: () => go(() => onNavigate('rider_signup')),
    },
    {
      id: 'shelf_sprout',
      label: 'Shelf Sprout',
      badge: 'NEW',
      icon: <BooksAppIcon className="w-5 h-5" />,
      active: activePage === 'shelf_sprout',
      onClick: () => go(() => onNavigate('shelf_sprout')),
    },
    {
      id: 'dropship',
      label: 'Dropshipping',
      icon: <ResellAppIcon className="w-5 h-5" />,
      active: activePage === 'dropship',
      onClick: () => go(() => onNavigate('dropship')),
    },
    {
      id: 'shops',
      label: hasMyShop ? 'My Shop' : 'Shops',
      icon: <ShopsAppIcon className="w-5 h-5" />,
      active: activePage === 'shops' || activePage === 'shop_profile' || activePage === 'shop_create',
      onClick: () => go(() => (hasMyShop ? onOpenMyShop() : onNavigate('shops'))),
    },
    {
      id: 'coins',
      label: 'My Coins',
      meta: `${coinsBalance.toLocaleString()}`,
      icon: <OzaraCoin size={19} />,
      active: activePage === 'coins',
      onClick: () => go(() => onNavigate('coins')),
    },
    {
      id: 'post_request',
      label: 'Post Request',
      icon: <HandCoins className="w-[18px] h-[18px] text-[#0F6FFF]" />,
      active: activePage === 'post_request',
      onClick: () => go(() => onNavigate('post_request')),
    },
    {
      id: 'saved',
      label: 'Saved Items',
      meta: savedCount > 0 ? String(savedCount) : undefined,
      icon: <Bookmark className="w-[18px] h-[18px] text-[#00B53F]" />,
      active: activePage === 'saved',
      onClick: () => go(() => onNavigate('saved')),
    },
    {
      id: 'chats',
      label: 'Messages',
      meta: chatCount > 0 ? String(chatCount) : undefined,
      icon: <MessengerAppIcon className="w-5 h-5" />,
      active: activePage === 'chats',
      onClick: () => go(() => onNavigate('chats')),
    },
    {
      id: 'support',
      label: 'EMMA AI Support',
      meta: 'AI',
      icon: <Headphones className="w-[18px] h-[18px] text-[#0F6FFF]" />,
      onClick: () => go(onOpenSupport),
    },
    {
      id: 'terms',
      label: 'Legal & Help',
      icon: <FileText className="w-[18px] h-[18px] text-zinc-500 dark:text-zinc-400" />,
      active: activePage === 'terms',
      onClick: () => go(() => onNavigate('terms')),
    },
    ...(isAdmin
      ? [
          {
            id: 'admin',
            label: 'Admin Panel',
            icon: <Shield className="w-[18px] h-[18px] text-[#00B53F]" />,
            active: activePage === 'admin',
            onClick: () => go(() => onNavigate('admin')),
          },
        ]
      : []),
    userEmail
      ? {
          id: 'logout',
          label: 'Log Out',
          danger: true,
          icon: <LogOut className="w-[18px] h-[18px] text-red-500" />,
          onClick: () => go(onSignOut),
        }
      : {
          id: 'login',
          label: 'Sign In',
          icon: <LogIn className="w-[18px] h-[18px] text-[#00B53F]" />,
          onClick: () => go(onOpenAuth),
        },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ozara Express Menu"
      className="fixed inset-0 z-40 bg-zinc-50 dark:bg-zinc-950 flex flex-col animate-fade-in"
    >
      {/* Top Bar */}
      <div className="px-4 sm:px-6 h-14 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 shrink-0 max-w-2xl w-full mx-auto">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white tracking-tight">
            Menu
          </h2>
          {userEmail && (
            <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              · {userEmail.split('@')[0]}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="w-10 h-10 rounded-full bg-zinc-200/80 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 flex items-center justify-center transition cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable 2-Column Tile Grid */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 max-w-2xl w-full mx-auto space-y-6 pb-28">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {tiles.map((tile) =>
            tile.href ? (
              <a
                key={tile.id}
                href={tile.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={tile.onClick}
                className="relative min-h-[54px] px-3.5 py-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition active:scale-[0.98] bg-emerald-50/70 dark:bg-emerald-950/35 border-[#00B53F]/45 hover:border-[#00B53F] text-zinc-950 dark:text-white"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{tile.icon}</span>
                  <span className="text-xs sm:text-[13px] font-semibold truncate">
                    {tile.label}
                  </span>
                </span>
                {tile.badge && (
                  <span className="px-1.5 py-[1px] rounded bg-red-600 text-white text-[9px] font-black uppercase tracking-wider shrink-0">
                    {tile.badge}
                  </span>
                )}
              </a>
            ) : (
              <button
                key={tile.id}
                type="button"
                onClick={tile.onClick}
                className={`relative min-h-[54px] px-3.5 py-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition active:scale-[0.98] cursor-pointer ${
                  tile.active
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-[#00B53F]/60 text-zinc-950 dark:text-white'
                    : tile.danger
                    ? 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-red-300 dark:hover:border-red-800 text-red-600 dark:text-red-400'
                    : 'bg-white dark:bg-zinc-900 border-zinc-200/90 dark:border-zinc-800 hover:border-[#00B53F]/50 text-zinc-900 dark:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{tile.icon}</span>
                  <span className="text-xs sm:text-[13px] font-semibold truncate">
                    {tile.label}
                  </span>
                </span>

                {tile.badge && (
                  <span className="px-1.5 py-[1px] rounded bg-red-600 text-white text-[9px] font-black uppercase tracking-wider shrink-0">
                    {tile.badge}
                  </span>
                )}
                {!tile.badge && tile.meta && (
                  <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                    {tile.meta}
                  </span>
                )}
              </button>
            )
          )}
        </div>

        {/* Utility Row: Currency switch (Light Mode is default; Dark Mode tucked deep inside More settings) */}
        <div className="pt-2 flex flex-col items-center gap-4">
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => onChangeCurrency(currency === 'UGX' ? 'USD' : 'UGX')}
              className="h-11 px-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F] text-xs font-bold text-zinc-900 dark:text-white inline-flex items-center gap-2 transition cursor-pointer"
            >
              <span>{currency === 'UGX' ? '🇺🇬 UGX' : '🇺🇸 USD'}</span>
              <span className="text-zinc-400 font-normal">· Switch</span>
            </button>
          </div>

          {/* Contact & Social Icon Strip */}
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <a
              href="https://tiktok.com/@ozaraexpress"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Ozara Express on TikTok"
              title="TikTok @ozaraexpress"
              className="w-11 h-11 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F] text-zinc-800 dark:text-white flex items-center justify-center transition"
            >
              <TikTokIcon className="w-4 h-4" />
            </a>
            <a
              href="https://wa.me/256747943247"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat on WhatsApp"
              title="WhatsApp Support"
              className="w-11 h-11 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F] text-[#00B53F] flex items-center justify-center transition"
            >
              <WhatsAppIcon className="w-4 h-4" />
            </a>
            <a
              href="tel:+256747943247"
              aria-label="Call Ozara Express"
              title="Call +256 747 943247"
              className="w-11 h-11 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F] text-[#0F6FFF] flex items-center justify-center transition"
            >
              <Phone className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={() => go(onOpenSupport)}
              aria-label="Message Support"
              title="Live Admin Chat"
              className="w-11 h-11 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F] text-[#0F6FFF] flex items-center justify-center transition cursor-pointer"
            >
              <Mail className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => go(() => onNavigate('rider_jobs'))}
              aria-label="Live Rider Map"
              title="Live Rider Map"
              className="w-11 h-11 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F] text-[#00B53F] flex items-center justify-center transition cursor-pointer"
            >
              <MapPin className="w-4 h-4" />
            </button>
          </div>

          {/* Tucked deep inside Menu: More settings -> Appearance -> Theme */}
          <div className="w-full pt-3 mt-1 border-t border-zinc-200/70 dark:border-zinc-800/70 flex flex-col items-center">
            <button
              type="button"
              onClick={() => {
                setShowMoreSettings((prev) => {
                  const next = !prev;
                  if (!next) setShowAppearance(false);
                  return next;
                });
              }}
              aria-expanded={showMoreSettings}
              className="text-[11px] font-medium text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300 inline-flex items-center gap-1 py-1.5 px-2.5 rounded-lg transition cursor-pointer"
            >
              <span>More settings</span>
              <ChevronDown
                className={`w-3 h-3 transition-transform duration-200 ${
                  showMoreSettings ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showMoreSettings && (
              <div className="w-full max-w-[260px] mt-1.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/70 p-2 flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => setShowAppearance((prev) => !prev)}
                  aria-expanded={showAppearance}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/70 transition cursor-pointer"
                >
                  <span>Display &amp; appearance</span>
                  <ChevronDown
                    className={`w-3 h-3 transition-transform duration-200 ${
                      showAppearance ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showAppearance && (
                  <div className="px-2 pt-1 pb-1.5">
                    <button
                      type="button"
                      onClick={onToggleDark}
                      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                      className="w-full h-9 px-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/90 border border-zinc-200 dark:border-zinc-700 hover:border-[#00B53F] text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 flex items-center justify-between transition cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        {isDark ? (
                          <Sun className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Moon className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-300" />
                        )}
                        <span>{isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                      </span>
                      <span className="text-[10px] font-normal text-zinc-400">
                        {isDark ? 'Dark' : 'Light'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
