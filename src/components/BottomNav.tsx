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
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 px-2 flex items-center justify-around transition-colors"
    >
      <button
        type="button"
        onClick={() => onNavigateTab('home')}
        className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 transition ${
          activeTab === 'home'
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <Home className="w-4 h-4" />
        <span className="text-[10px]">Store</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('categories')}
        className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 transition ${
          activeTab === 'categories'
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <LayoutGrid className="w-4 h-4" />
        <span className="text-[10px]">Browse</span>
      </button>

      <button
        type="button"
        onClick={onOpenSell}
        aria-label="Sell item"
        className="flex items-center gap-1 bg-[#00B53F] hover:bg-[#009b35] text-white px-3.5 py-2 rounded-xl text-xs font-semibold transition active:scale-95"
      >
        <Plus className="w-4 h-4" />
        <span>Sell</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('saved')}
        className={`relative flex flex-col items-center justify-center gap-0.5 px-3 py-1 transition ${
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
        className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 transition ${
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
