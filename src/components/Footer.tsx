import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Calendar, Info, X } from 'lucide-react';
import { CategoryId, PageView } from '../types';
import { OzaraLogo } from './OzaraLogo';

interface FooterProps {
  isAdmin?: boolean;
  currentCountry?: string;
  onSelectCountry?: (country: string, city?: string) => void;
  onSelectDistrict?: (city: string) => void;
  onSelectCategory?: (category: CategoryId) => void;
  onNavigatePage?: (page: PageView) => void;
  onOpenSupport?: () => void;
  onOpenTerms?: () => void;
  onOpenReferrals?: () => void;
  onOpenDropship?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigatePage,
  onOpenSupport,
  onOpenTerms,
  onOpenReferrals,
  onOpenDropship,
}) => {
  const [aboutOpen, setAboutOpen] = useState(false);

  const handleSpaNav = (e: React.MouseEvent<HTMLAnchorElement>, page: PageView) => {
    if (onNavigatePage && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      onNavigatePage(page);
    }
  };

  useEffect(() => {
    if (!aboutOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAboutOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [aboutOpen]);

  return (
    <>
      <footer className="border-t border-zinc-200/80 dark:border-zinc-800/80 bg-white/70 dark:bg-zinc-950/70 py-5 pb-20 md:pb-6 px-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
        <div className="max-w-7xl mx-auto flex flex-col items-center justify-center gap-2.5">
          {/* Creator & Launch Year Bar */}
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5">
            <a
              href="/"
              onClick={(e) => handleSpaNav(e, 'home')}
              aria-label="Ozara Express Home"
              className="inline-flex items-center hover:opacity-90 transition"
            >
              <OzaraLogo className="h-4 shrink-0" />
            </a>
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              © 2027{' '}
              <a
                href="/"
                onClick={(e) => handleSpaNav(e, 'home')}
                className="hover:text-[#00B53F] transition font-semibold"
              >
                Ozara Express
              </a>{' '}
              • Created by{' '}
              <strong className="font-semibold text-zinc-900 dark:text-white">
                OZARA+ Technologies
              </strong>{' '}
              <span className="text-zinc-500 dark:text-zinc-400">(Ozara Technologies)</span>
            </span>
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:border-[#00B53F] hover:text-[#00B53F] font-semibold transition cursor-pointer shadow-2xs"
            >
              <Info className="w-3 h-3 text-[#00B53F]" />
              <span>About</span>
            </button>
          </div>

          {/* Clean, Crawlable Storefront & Social Links */}
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-zinc-400 dark:text-zinc-500"
          >
            <a
              href="/shops"
              onClick={(e) => handleSpaNav(e, 'shops')}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 transition"
            >
              Shops
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/?view=categories"
              onClick={(e) => handleSpaNav(e, 'categories')}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 transition"
            >
              Categories
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/ride"
              onClick={(e) => handleSpaNav(e, 'book_ride')}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 transition"
            >
              Ozara Ride
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/shelf-sprout"
              onClick={(e) => handleSpaNav(e, 'shelf_sprout')}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 transition"
            >
              Shelf Sprout
            </a>
            {onOpenReferrals && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenReferrals}
                  className="hover:text-zinc-900 dark:hover:text-zinc-200 transition cursor-pointer"
                >
                  Coins Dashboard
                </button>
              </>
            )}
            {onOpenDropship && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenDropship}
                  className="text-[#00B53F] hover:underline transition cursor-pointer font-medium"
                >
                  Earn Money
                </button>
              </>
            )}
            {onOpenSupport && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="hover:text-[#0F6FFF] transition cursor-pointer font-medium"
                >
                  EMMA AI Support
                </button>
              </>
            )}
            {onOpenTerms && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenTerms}
                  className="hover:text-zinc-900 dark:hover:text-zinc-200 transition cursor-pointer"
                >
                  Terms
                </button>
              </>
            )}
            <span aria-hidden="true">·</span>
            <a
              href="https://www.whatsapp.com/channel/0029VbAKy7Z47Xe75NjSlE2P"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1.5 text-[#00B53F] hover:underline transition font-medium"
            >
              <span className="ozara-social-badge w-4 h-4 rounded-full bg-[#25D366] text-white inline-flex items-center justify-center shrink-0">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-2.5 h-2.5 ozara-icon-wave" aria-hidden="true">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.79 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.93-4.38-.15-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .9 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.66-.15.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.12.07.7-.17 1.38z" />
                </svg>
              </span>
              <span>WhatsApp Channel</span>
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://www.tiktok.com/@ozaraexpress"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:underline transition font-medium"
            >
              <span className="ozara-social-badge w-4 h-4 rounded-full bg-zinc-950 dark:bg-black text-white inline-flex items-center justify-center shrink-0 ring-1 ring-zinc-200 dark:ring-zinc-700">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-2.5 h-2.5 ozara-icon-tiktok" aria-hidden="true">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                </svg>
              </span>
              <span>TikTok @ozaraexpress</span>
            </a>
          </nav>
        </div>
      </footer>

      {aboutOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[900] bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ozara-about-title"
            aria-describedby="ozara-about-desc"
            onClick={() => setAboutOpen(false)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 shadow-2xl p-6 space-y-5 ozara-confirm-in"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-900/60 flex items-center justify-center shrink-0">
                    <Info className="w-5 h-5 text-[#00B53F]" />
                  </div>
                  <div>
                    <OzaraLogo className="h-5" />
                    <h3
                      id="ozara-about-title"
                      className="font-display text-base font-extrabold text-zinc-950 dark:text-white leading-tight mt-0.5"
                    >
                      About Ozara Express
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setAboutOpen(false)}
                  aria-label="Close About dialog"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3">
                <p
                  id="ozara-about-desc"
                  className="text-sm text-zinc-700 dark:text-zinc-200 leading-relaxed"
                >
                  Ozara Express was created in 2027 by OZARA+ Technologies to connect buyers and sellers with seamless shopping and fast delivery.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 px-3 py-2 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#00B53F] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-semibold">
                        Creator
                      </p>
                      <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                        OZARA+ Technologies
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 px-3 py-2 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#0F6FFF] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-semibold">
                        Launch Year
                      </p>
                      <p className="text-xs font-bold font-mono text-zinc-900 dark:text-white">
                        2027
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="w-full h-11 px-4 rounded-2xl bg-[#00B53F] hover:bg-[#009b35] text-white text-sm font-bold shadow-md shadow-[#00B53F]/20 transition active:scale-[0.98] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
