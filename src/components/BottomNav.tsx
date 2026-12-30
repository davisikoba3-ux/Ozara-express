import React from 'react';
import { Home, LayoutGrid, Plus, Bookmark, User } from 'lucide-react';

interface BottomNavProps {
  activeTab: string;
  onNavigateTab: (tab: 'home' | 'categories' | 'saved' | 'account') => void;
  onOpenSell: () => void;
  savedCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onNavigateTab,
  onOpenSell,
  savedCount,
}) => {
  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-15 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 px-2 flex items-center justify-around transition-colors"
    >
      <button
        type="button"
        onClick={() => onNavigateTab('home')}
        className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 transition cursor-pointer ${
          activeTab === 'home'
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <Home className="w-4 h-4" />
        <span className="text-[10px]">Home</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('categories')}
        className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 transition cursor-pointer ${
          activeTab === 'categories'
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <LayoutGrid className="w-4 h-4" />
        <span className="text-[10px]">Browse</span>
      </button>

      {/* Elevated Live-Animated Center Sell Button */}
      <button
        type="button"
        onClick={onOpenSell}
        aria-label="Sell"
        className="relative -top-3.5 flex flex-col items-center justify-center cursor-pointer group focus:outline-none"
      >
        <span className="relative flex items-center justify-center w-12 h-12 animate-sell-float">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl bg-[#00B53F] animate-sell-ring"
          />
          <span className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-[#00C846] to-[#009b35] text-white flex items-center justify-center shadow-lg shadow-[#00B53F]/30 overflow-hidden group-active:scale-95 transition-transform">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-6 bg-white/30 blur-[2px] animate-sell-sheen pointer-events-none"
            />
            <Plus className="w-6 h-6 stroke-[2.5] relative z-10" />
          </span>
        </span>
        <span className="text-[10px] font-bold text-[#00B53F] mt-0.5 leading-none">
          Sell
        </span>
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('saved')}
        className={`relative flex flex-col items-center justify-center gap-0.5 px-3 py-1 transition cursor-pointer ${
          activeTab === 'saved'
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <Bookmark className="w-4 h-4" />
        <span className="text-[10px]">
          Saved{savedCount > 0 ? ` (${savedCount})` : ''}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('account')}
        className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 transition cursor-pointer ${
          activeTab === 'account'
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <User className="w-4 h-4" />
        <span className="text-[10px]">Profile</span>
      </button>
    </nav>
  );
};
