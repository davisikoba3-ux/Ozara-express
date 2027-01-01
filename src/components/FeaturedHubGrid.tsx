import React from 'react';
import { PageView } from '../types';
import {
  BooksAppIcon,
  RideAppIcon,
  ResellAppIcon,
  ShopsAppIcon,
} from './ServiceIcons';

interface FeaturedHubGridProps {
  onNavigate: (page: PageView) => void;
}

export const FeaturedHubGrid: React.FC<FeaturedHubGridProps> = ({ onNavigate }) => {
  const items: Array<{
    id: PageView;
    title: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'shelf_sprout',
      title: 'Books',
      icon: <BooksAppIcon className="w-6 h-6" />,
    },
    {
      id: 'book_ride',
      title: 'Ozara Ride',
      icon: <RideAppIcon className="w-6 h-6" />,
    },
    {
      id: 'dropship',
      title: 'Resell',
      icon: <ResellAppIcon className="w-6 h-6" />,
    },
    {
      id: 'shops',
      title: 'Shops',
      icon: <ShopsAppIcon className="w-6 h-6" />,
    },
  ];

  return (
    <section aria-label="Featured Services" className="grid grid-cols-4 gap-2">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onNavigate(item.id)}
          className="group h-12 px-2 sm:px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 hover:-translate-y-0.5 shadow-2xs hover:shadow-sm flex items-center justify-center sm:justify-start gap-2 transition active:scale-[0.98] cursor-pointer"
        >
          <span className="shrink-0 transition-transform duration-200 group-hover:scale-105">
            {item.icon}
          </span>
          <span className="text-[11px] sm:text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
            {item.title}
          </span>
        </button>
      ))}
    </section>
  );
};
