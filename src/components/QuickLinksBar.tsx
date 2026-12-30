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
    gradient: string;
    shadow: string;
  }> = [
    {
      id: 'shops',
      label: 'Shops',
      icon: <Store className="w-4 h-4" />,
      gradient: 'from-[#0F6FFF] to-[#2563EB]',
      shadow: 'shadow-blue-500/20',
    },
    {
      id: 'shop_create',
      label: hasMyShop ? 'My Shop' : 'Open Shop',
      icon: <PlusCircle className="w-4 h-4" />,
      gradient: 'from-[#00B53F] to-[#059669]',
      shadow: 'shadow-emerald-500/20',
    },
    {
      id: 'rider_jobs',
      label: 'Rider Map',
      icon: <Map className="w-4 h-4" />,
      gradient: 'from-[#10B981] to-[#0D9488]',
      shadow: 'shadow-teal-500/20',
    },
    {
      id: 'dropship',
      label: 'Earn',
      icon: <DollarSign className="w-4 h-4" />,
      gradient: 'from-[#F59E0B] to-[#D97706]',
      shadow: 'shadow-amber-500/20',
    },
    {
      id: 'referrals',
      label: 'Rewards',
      icon: <Gift className="w-4 h-4" />,
      gradient: 'from-[#7C3AED] to-[#6D28D9]',
      shadow: 'shadow-violet-500/20',
    },
    {
      id: 'saved',
      label: 'Saved',
      icon: <Bookmark className="w-4 h-4" />,
      gradient: 'from-[#F43F5E] to-[#E11D48]',
      shadow: 'shadow-rose-500/20',
    },
  ];

  return (
    <div
      aria-label="Quick shortcuts"
      className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto pb-1 scrollbar-none"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onNavigate(item.id)}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r ${item.gradient} text-white text-xs font-bold whitespace-nowrap shrink-0 shadow-sm ${item.shadow} hover:opacity-95 active:scale-[0.97] transition cursor-pointer`}
        >
          {item.icon}
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
};
