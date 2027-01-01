import React, { useEffect } from 'react';
import { X, Check } from 'lucide-react';
import { OzaraCoin } from './OzaraCoin';

export type SocialPlatformId = 'whatsapp' | 'tiktok' | 'facebook';

export interface SocialPlatformOption {
  id: SocialPlatformId;
  name: string;
  shortName: string;
  handle: string;
  url: string;
  rewardCoins: number;
  accentBg: string;
  icon: React.ReactNode;
}

export const OZARA_SOCIAL_PLATFORMS: SocialPlatformOption[] = [
  {
    id: 'whatsapp',
    name: 'WhatsApp Channel',
    shortName: 'WhatsApp',
    handle: 'Daily deals & instant updates',
    url: 'https://www.whatsapp.com/channel/0029VbAKy7Z47Xe75NjSlE2P',
    rewardCoins: 15,
    accentBg: 'bg-[#25D366] text-white',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.79 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.93-4.38-.15-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .9 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.66-.15.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.12.07.7-.17 1.38z" />
      </svg>
    ),
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    shortName: 'TikTok',
    handle: '@ozaraexpress · Product clips',
    url: 'https://www.tiktok.com/@ozaraexpress',
    rewardCoins: 15,
    accentBg: 'bg-zinc-950 text-white ring-1 ring-zinc-300 dark:ring-zinc-700',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
      </svg>
    ),
  },
  {
    id: 'facebook',
    name: 'Facebook',
    shortName: 'Facebook',
    handle: 'Ozara Express Official Page',
    url: 'https://www.facebook.com/profile.php?id=61597881557976',
    rewardCoins: 15,
    accentBg: 'bg-[#1877F2] text-white',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
        <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14c-.3-.04-1.3-.14-2.47-.14-2.44 0-4.12 1.49-4.12 4.23v2.37H7.43v3.2h2.77V22h3.3z" />
      </svg>
    ),
  },
];

interface SocialFollowModalProps {
  open: boolean;
  followedPlatforms: SocialPlatformId[];
  coinsBalance: number;
  isSignedIn: boolean;
  onFollowPlatform: (platform: SocialPlatformOption) => void;
  onContinue: () => void;
  onNeverAskAgain: () => void;
}

export const SocialFollowModal: React.FC<SocialFollowModalProps> = ({
  open,
  followedPlatforms,
  coinsBalance,
  onFollowPlatform,
  onContinue,
  onNeverAskAgain,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onContinue();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onContinue]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Follow Ozara Express and earn Coins"
      className="fixed bottom-20 md:bottom-4 right-3 left-3 sm:left-auto sm:w-[320px] z-50 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden animate-fade-in"
    >
      {/* Compact Header */}
      <div className="px-3 py-2 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <OzaraCoin size={22} className="shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-zinc-950 dark:text-white leading-tight truncate">
              Follow Us · Earn +45 Coins
            </p>
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
              Balance: <span className="font-mono tabular-nums font-semibold">{coinsBalance.toLocaleString()} OZC</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onContinue}
          aria-label="Close"
          className="w-6 h-6 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Compact 3-Platform Row */}
      <div className="px-3 py-2 grid grid-cols-3 gap-1.5">
        {OZARA_SOCIAL_PLATFORMS.map((platform) => {
          const isClaimed = followedPlatforms.includes(platform.id);
          return (
            <a
              key={platform.id}
              href={platform.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onFollowPlatform(platform)}
              className={`px-2 py-1.5 rounded-xl border text-center flex flex-col items-center gap-1 transition ${
                isClaimed
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800'
                  : 'bg-zinc-50 dark:bg-zinc-950/50 border-zinc-200 dark:border-zinc-800 hover:border-[#0F6FFF]'
              }`}
            >
              <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${platform.accentBg}`}>
                {platform.icon}
              </span>
              <span className="text-[10px] font-bold text-zinc-900 dark:text-zinc-100 leading-none truncate w-full">
                {platform.shortName}
              </span>
              <span
                className={`text-[9px] font-bold font-mono inline-flex items-center gap-0.5 leading-none ${
                  isClaimed ? 'text-[#00B53F]' : 'text-[#0F6FFF]'
                }`}
              >
                {isClaimed ? (
                  <>
                    <Check className="w-2.5 h-2.5" />
                    <span>Earned</span>
                  </>
                ) : (
                  <span>+{platform.rewardCoins} OZC</span>
                )}
              </span>
            </a>
          );
        })}
      </div>

      {/* Compact Action Row */}
      <div className="px-3 pb-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={onNeverAskAgain}
          className="flex-1 h-8 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 whitespace-nowrap transition cursor-pointer"
        >
          Never ask again
        </button>
        <button
          type="button"
          onClick={onContinue}
          className="flex-1 h-8 px-2 rounded-lg bg-[#00B53F] hover:bg-[#009b35] text-white text-[11px] font-bold whitespace-nowrap transition cursor-pointer"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
