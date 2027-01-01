import React from 'react';
import { Home, LayoutGrid, Plus, Bookmark, Menu } from 'lucide-react';

interface BottomNavProps {
  activeTab: string;
  menuOpen: boolean;
  onNavigateTab: (tab: 'home' | 'categories' | 'saved') => void;
  onOpenSell: () => void;
  onToggleMenu: () => void;
  savedCount: number;
  hasNotification?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  menuOpen,
  onNavigateTab,
  onOpenSell,
  onToggleMenu,
  savedCount,
  hasNotification = false,
}) => {
  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 min-h-16 pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 px-1.5 flex items-center justify-between gap-1 transition-colors"
    >
      <button
        type="button"
        onClick={() => onNavigateTab('home')}
        className={`flex-1 min-h-[44px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
          !menuOpen && activeTab === 'home'
            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <Home className="w-5 h-5" />
        <span className="text-[10px] leading-tight">Home</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('categories')}
        className={`flex-1 min-h-[44px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
          !menuOpen && activeTab === 'categories'
            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <LayoutGrid className="w-5 h-5" />
        <span className="text-[10px] leading-tight">Browse</span>
      </button>

      {/* Center Highlighted Primary Blue Sell Button with Live CSS */}
      <button
        type="button"
        onClick={onOpenSell}
        aria-label="Sell"
        className="group relative flex-1 min-h-[48px] py-1.5 rounded-2xl bg-gradient-to-b from-[#1A7BFF] via-[#0F6FFF] to-[#0052CC] text-white flex flex-col items-center justify-center gap-0.5 ring-1 ring-inset ring-white/25 animate-sell-blue-glow active:scale-95 transition cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-0.5 rounded-2xl bg-[#0F6FFF]/40 animate-sell-ring"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden"
        >
          <span className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-sell-sheen" />
        </span>
        <Plus className="relative z-10 w-5 h-5 stroke-[2.75] transition-transform duration-300 group-hover:rotate-90" />
        <span className="relative z-10 text-[10px] font-bold leading-tight tracking-tight">Sell</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigateTab('saved')}
        className={`flex-1 min-h-[44px] relative py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
          !menuOpen && activeTab === 'saved'
            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] font-semibold'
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
        onClick={onToggleMenu}
        aria-expanded={menuOpen}
        aria-label={hasNotification ? 'Menu (new notifications)' : 'Menu'}
        className={`flex-1 min-h-[44px] relative py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
          menuOpen
            ? 'bg-[#00B53F] text-white font-semibold'
            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
        }`}
      >
        <span className="relative">
          <Menu className="w-5 h-5" />
          {hasNotification && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-red-600 ring-2 ring-white dark:ring-zinc-950"
            />
          )}
        </span>
        <span className="text-[10px] leading-tight">Menu</span>
      </button>
    </nav>
  );
};
