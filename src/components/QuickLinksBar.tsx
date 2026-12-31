import React from 'react';
import { Store, Map, DollarSign, Coins, Bike, PlusCircle, BookOpen } from 'lucide-react';
import { PageView } from '../types';

interface QuickLinksBarProps {
  onNavigate: (page: PageView) => void;
  hasMyShop: boolean;
}

export const QuickLinksBar: React.FC<QuickLinksBarProps> = ({
  onNavigate,
  hasMyShop,
}) => {
  const items: Array<{
    id: PageView;
    label: string;
    icon: React.ReactNode;
    iconBg: string;
    hoverRing: string;
    animClass: string;
    delay: string;
    badge?: string;
  }> = [
    {
      id: 'shelf_sprout',
      label: 'Shelf Sprout',
      badge: 'NEW',
      icon: <BookOpen className="w-4 h-4 text-white" />,
      iconBg: 'bg-gradient-to-br from-rose-600 to-red-600',
      hoverRing: 'group-hover:shadow-red-500/35',
      animClass: 'ozara-icon-float',
      delay: '80ms',
    },
    {
      id: 'shops',
      label: 'Shops',
      icon: <Store className="w-4 h-4 text-white" />,
      iconBg: 'bg-gradient-to-br from-[#0F6FFF] to-blue-600',
      hoverRing: 'group-hover:shadow-blue-500/30',
      animClass: 'ozara-icon-tilt',
      delay: '0ms',
    },
    {
      id: 'shop_create',
      label: hasMyShop ? 'My Shop' : 'Open Shop',
      icon: <PlusCircle className="w-4 h-4 text-white ozara-plus-rotate" />,
      iconBg: 'bg-gradient-to-br from-[#00B53F] to-emerald-600',
      hoverRing: 'group-hover:shadow-emerald-500/30',
      animClass: 'ozara-icon-pop',
      delay: '220ms',
    },
    {
      id: 'book_ride',
      label: 'Order Ride',
      icon: <Bike className="w-4 h-4 text-white" />,
      iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600',
      hoverRing: 'group-hover:shadow-teal-500/30',
      animClass: 'ozara-icon-cruise',
      delay: '120ms',
    },
    {
      id: 'rider_jobs',
      label: 'Driver Map',
      icon: <Map className="w-4 h-4 text-white" />,
      iconBg: 'bg-gradient-to-br from-teal-500 to-cyan-600',
      hoverRing: 'group-hover:shadow-cyan-500/30',
      animClass: 'ozara-icon-compass',
      delay: '420ms',
    },
    {
      id: 'dropship',
      label: 'Earn',
      icon: <DollarSign className="w-4 h-4 text-white" />,
      iconBg: 'bg-gradient-to-br from-amber-400 to-orange-500',
      hoverRing: 'group-hover:shadow-amber-500/35',
      animClass: 'ozara-icon-glint',
      delay: '300ms',
    },
    {
      id: 'coins',
      label: 'Coins',
      icon: <Coins className="w-4 h-4 text-white" />,
      iconBg: 'bg-gradient-to-br from-violet-500 to-indigo-600',
      hoverRing: 'group-hover:shadow-violet-500/30',
      animClass: 'ozara-icon-coin',
      delay: '650ms',
    },
  ];

  return (
    <div
      aria-label="Quick shortcuts"
      className="grid grid-cols-4 sm:grid-cols-7 gap-2 sm:gap-2.5"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onNavigate(item.id)}
          className="group relative overflow-visible flex flex-col items-center justify-center gap-1.5 py-2.5 px-1.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 hover:border-[#00B53F]/50 hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.97] transition-all duration-200 cursor-pointer"
        >
          {item.badge && (
            <span className="absolute -top-1.5 right-1.5 z-20 px-1.5 py-[1px] rounded-md bg-red-600 text-white text-[8px] font-black uppercase tracking-wider shadow-xs ring-2 ring-white dark:ring-zinc-900">
              {item.badge}
            </span>
          )}
          <span
            className={`relative overflow-hidden w-9 h-9 rounded-xl ${item.iconBg} flex items-center justify-center shadow-xs group-hover:scale-110 group-hover:shadow-md ${item.hoverRing} transition-all duration-200`}
          >
            <span className="ozara-tile-sheen" aria-hidden="true" />
            <span
              className={`relative z-10 inline-flex items-center justify-center ${item.animClass}`}
              style={{ animationDelay: item.delay }}
            >
              {item.icon}
            </span>
          </span>
          <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 whitespace-nowrap group-hover:text-[#00B53F] transition-colors">
            {item.label}
          </span>
        </button>
      ))}
    </div>
  );
};
