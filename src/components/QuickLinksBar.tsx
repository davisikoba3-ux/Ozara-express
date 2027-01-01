import React from 'react';
import { Store, Map, DollarSign, Bike, PlusCircle, BookOpen, HandCoins } from 'lucide-react';
import { PageView } from '../types';
import { OzaraCoin } from './OzaraCoin';

interface QuickLinksBarProps {
  onNavigate: (page: PageView) => void;
  hasMyShop: boolean;
  activePage?: PageView;
}

export const QuickLinksBar: React.FC<QuickLinksBarProps> = ({
  onNavigate,
  hasMyShop,
  activePage,
}) => {
  const items: Array<{
    id: PageView;
    label: string;
    icon: React.ReactNode;
    badge?: string;
    accent?: boolean;
  }> = [
    {
      id: 'shelf_sprout',
      label: 'Books',
      badge: 'NEW',
      icon: <BookOpen className="w-5 h-5 text-red-600 dark:text-red-400" />,
    },
    {
      id: 'book_ride',
      label: 'Rides',
      icon: <Bike className="w-5 h-5 text-[#00B53F]" />,
    },
    {
      id: 'shops',
      label: 'Shops',
      icon: <Store className="w-5 h-5 text-[#0F6FFF]" />,
    },
    {
      id: 'dropship',
      label: 'Resell',
      icon: <DollarSign className="w-5 h-5 text-amber-500" />,
    },
    {
      id: 'rider_jobs',
      label: 'Live Map',
      icon: <Map className="w-5 h-5 text-teal-600 dark:text-teal-400" />,
    },
    {
      id: 'post_request',
      label: 'Request',
      icon: <HandCoins className="w-5 h-5 text-sky-600 dark:text-sky-400" />,
    },
    {
      id: 'coins',
      label: 'Coins',
      icon: <OzaraCoin size={21} />,
    },
    {
      id: 'shop_create',
      label: hasMyShop ? 'My Shop' : 'Open Shop',
      icon: <PlusCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
    },
  ];

  return (
    <div
      aria-label="Quick shortcuts"
      className="flex items-stretch gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar pb-1 snap-x snap-mandatory"
    >
      {items.map((item) => {
        const isActive = activePage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className={`group relative snap-start shrink-0 min-w-[74px] sm:min-w-[88px] lg:flex-1 flex flex-col items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-2xl border transition-all duration-150 active:scale-[0.97] cursor-pointer ${
              isActive
                ? 'bg-[#00B53F] border-[#00B53F] text-white shadow-sm'
                : 'bg-white dark:bg-zinc-900 border-zinc-200/90 dark:border-zinc-800 hover:border-[#00B53F]/50 text-zinc-800 dark:text-zinc-200'
            }`}
          >
            {item.badge && (
              <span className="absolute -top-1.5 right-1 z-10 px-1.5 py-[1px] rounded bg-red-600 text-white text-[8px] font-black uppercase tracking-wider ring-2 ring-white dark:ring-zinc-950">
                {item.badge}
              </span>
            )}
            <span className={isActive ? 'text-white' : ''}>{item.icon}</span>
            <span className="text-[11px] font-semibold whitespace-nowrap leading-none">
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
