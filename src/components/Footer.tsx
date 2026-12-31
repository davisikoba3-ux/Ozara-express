import React from 'react';
import { CategoryId } from '../types';
import { OzaraLogo } from './OzaraLogo';

interface FooterProps {
  isAdmin?: boolean;
  currentCountry?: string;
  onSelectCountry?: (country: string, city?: string) => void;
  onSelectDistrict?: (city: string) => void;
  onSelectCategory?: (category: CategoryId) => void;
  onOpenSupport?: () => void;
  onOpenTerms?: () => void;
  onOpenReferrals?: () => void;
  onOpenDropship?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onOpenTerms,
  onOpenReferrals,
  onOpenDropship,
}) => {
  return (
    <footer className="py-5 pb-20 md:pb-6 px-4 text-center text-xs text-zinc-400 dark:text-zinc-500">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
        <span className="inline-flex items-center gap-1.5">
          <span>© {new Date().getFullYear()}</span>
          <OzaraLogo className="h-4" />
        </span>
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
      </div>
    </footer>
  );
};
