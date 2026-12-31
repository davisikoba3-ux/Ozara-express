import React from 'react';
import { Store, Map, DollarSign, Gift, Bookmark, PlusCircle } from 'lucide-react';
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
  }> = [
    {
      id: 'shops',
      label: 'Shops',
      icon: <Store className="w-4 h-4 text-white" />,
      iconBg: 'bg-[#0F6FFF]',
    },
    {
      id: 'shop_create',
      label: hasMyShop ? 'My Shop' : 'Open Shop',
      icon: <PlusCircle className="w-4 h-4 text-white" />,
      iconBg: 'bg-[#00B53F]',
    },
    {
      id: 'rider_jobs',
      label: 'Rider Map',
      icon: <Map className="w-4 h-4 text-white" />,
      iconBg: 'bg-teal-600',
    },
    {
      id: 'dropship',
      label: 'Earn',
      icon: <DollarSign className="w-4 h-4 text-white" />,
      iconBg: 'bg-amber-500',
    },
    {
      id: 'referrals',
      label: 'Rewards',
      icon: <Gift className="w-4 h-4 text-white" />,
      iconBg: 'bg-violet-600',
    },
    {
      id: 'saved',
      label: 'Saved',
      icon: <Bookmark className="w-4 h-4 text-white" />,
      iconBg: 'bg-rose-500',
    },
  ];

  return (
    <div
      aria-label="Quick shortcuts"
      className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-2.5"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onNavigate(item.id)}
          className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 hover:border-[#00B53F]/50 hover:shadow-xs active:scale-[0.98] transition cursor-pointer"
        >
          <span
            className={`w-9 h-9 rounded-xl ${item.iconBg} flex items-center justify-center shadow-xs`}
          >
            {item.icon}
          </span>
          <span className="text-[11px] sm:text-xs font-semibold text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
            {item.label}
          </span>
        </button>
      ))}
    </div>
  );
};

