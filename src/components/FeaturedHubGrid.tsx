import React from 'react';
import { BookOpen, Bike, DollarSign, Store, ArrowRight } from 'lucide-react';
import { PageView } from '../types';

interface FeaturedHubGridProps {
  onNavigate: (page: PageView) => void;
}

export const FeaturedHubGrid: React.FC<FeaturedHubGridProps> = ({ onNavigate }) => {
  const cards: Array<{
    id: PageView;
    title: string;
    subtitle: string;
    badge?: string;
    gradient: string;
    iconBg: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'shelf_sprout',
      title: 'Shelf Sprout',
      subtitle: 'eBooks & Novels',
      badge: 'NEW',
      gradient: 'from-zinc-950 via-zinc-900 to-red-950/90',
      iconBg: 'bg-red-600/90',
      icon: <BookOpen className="w-6 h-6 text-white ozara-icon-float" />,
    },
    {
      id: 'book_ride',
      title: 'Ozara Ride',
      subtitle: 'Same-day delivery',
      gradient: 'from-zinc-950 via-zinc-900 to-emerald-950/90',
      iconBg: 'bg-[#00B53F]',
      icon: <Bike className="w-6 h-6 text-white ozara-icon-cruise" />,
    },
    {
      id: 'dropship',
      title: 'Dropshipping',
      subtitle: 'Resell & earn daily',
      gradient: 'from-zinc-950 via-zinc-900 to-amber-950/90',
      iconBg: 'bg-amber-500',
      icon: <DollarSign className="w-6 h-6 text-white ozara-icon-glint" />,
    },
    {
      id: 'shops',
      title: 'Shops Hub',
      subtitle: 'Trusted storefronts',
      gradient: 'from-zinc-950 via-zinc-900 to-blue-950/90',
      iconBg: 'bg-[#0F6FFF]',
      icon: <Store className="w-6 h-6 text-white ozara-icon-tilt" />,
    },
  ];

  return (
    <section aria-label="Featured Services" className="space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="font-display text-sm sm:text-base font-bold text-zinc-950 dark:text-white tracking-tight">
          Featured Services
        </h2>
        <button
          type="button"
          onClick={() => onNavigate('categories')}
          className="text-xs font-semibold text-[#00B53F] hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <span>All Categories</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigate(card.id)}
            className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${card.gradient} border border-zinc-800/80 p-3.5 sm:p-4 text-left flex items-center justify-between gap-2.5 min-h-[76px] hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] transition-all duration-200 cursor-pointer`}
          >
            <div className="min-w-0 z-10">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs sm:text-sm font-bold text-white truncate">
                  {card.title}
                </span>
                {card.badge && (
                  <span className="px-1.5 py-[1px] rounded bg-red-600 text-white text-[8px] font-black uppercase tracking-wider shrink-0">
                    {card.badge}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-300 truncate mt-0.5">
                {card.subtitle}
              </p>
            </div>

            <span
              className={`w-11 h-11 rounded-xl ${card.iconBg} flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform`}
            >
              {card.icon}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};
