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
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 min-h-16 pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 px-1 flex items-center justify-between transition-colors"
    >
      <button
        type="button"
        onClick={() => onNavigateTab('home')}
        className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 transition cursor-pointer ${
          activeTab === 'home'
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <Home className="w-5 h-5" />
        <span className="text-[10px] leading-tight">Home</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('categories')}
        className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 transition cursor-pointer ${
          activeTab === 'categories'
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <LayoutGrid className="w-5 h-5" />
        <span className="text-[10px] leading-tight">Browse</span>
      </button>

      {/* Elevated Center Sell Button with NatBuy Curved Dome Notch */}
      <div className="flex-1 relative flex flex-col items-center justify-center">
        {/* Curved Dome Backdrop Notch */}
        <div
          aria-hidden="true"
          className="absolute -top-5 w-16 h-16 rounded-full bg-white dark:bg-zinc-950 border-t border-zinc-200 dark:border-zinc-800 pointer-events-none"
        />

        <button
          type="button"
          onClick={onOpenSell}
          aria-label="Sell"
          className="relative -top-3.5 flex flex-col items-center justify-center cursor-pointer group focus:outline-none z-10"
        >
          <span className="relative flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-tr from-[#00A037] via-[#00B53F] to-[#00E04D] text-white shadow-md shadow-[#00B53F]/35 group-active:scale-95 transition-transform">
            <Plus className="w-6 h-6 stroke-[3]" />
          </span>
          <span className="text-[11px] font-black text-[#00B53F] mt-1 leading-none tracking-tight">
            Sell
          </span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => onNavigateTab('saved')}
        className={`flex-1 relative flex flex-col items-center justify-center gap-0.5 py-2 transition cursor-pointer ${
          activeTab === 'saved'
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <span className="relative">
          <Bookmark className="w-5 h-5" />
          {savedCount > 0 && (
            <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#00B53F] text-white text-[9px] font-bold flex items-center justify-center">
              {savedCount > 9 ? '9+' : savedCount}
            </span>
          )}
        </span>
        <span className="text-[10px] leading-tight">Saved</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('account')}
        className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 transition cursor-pointer ${
          activeTab === 'account'
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <User className="w-5 h-5" />
        <span className="text-[10px] leading-tight">Profile</span>
      </button>
    </nav>
  );
};

