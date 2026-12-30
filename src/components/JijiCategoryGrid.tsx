import React from 'react';
import { CATEGORY_LIST, getCategoryIcon } from '../data/categories';
import { CategoryId, Listing } from '../types';

interface JijiCategoryGridProps {
  listings: Listing[];
  selectedCategory: CategoryId;
  onSelectCategory: (category: CategoryId) => void;
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string; ring: string }> = {
  phones: { bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-600 dark:text-blue-400', ring: 'group-hover:border-blue-500' },
  laptops: { bg: 'bg-indigo-50 dark:bg-indigo-950/40', text: 'text-indigo-600 dark:text-indigo-400', ring: 'group-hover:border-indigo-500' },
  vehicles: { bg: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-[#00B53F] dark:text-emerald-400', ring: 'group-hover:border-[#00B53F]' },
  furniture: { bg: 'bg-amber-50 dark:bg-amber-950/40', text: 'text-amber-600 dark:text-amber-400', ring: 'group-hover:border-amber-500' },
  property: { bg: 'bg-rose-50 dark:bg-rose-950/40', text: 'text-rose-600 dark:text-rose-400', ring: 'group-hover:border-rose-500' },
  fashion: { bg: 'bg-purple-50 dark:bg-purple-950/40', text: 'text-purple-600 dark:text-purple-400', ring: 'group-hover:border-purple-500' },
  electronics: { bg: 'bg-cyan-50 dark:bg-cyan-950/40', text: 'text-cyan-600 dark:text-cyan-400', ring: 'group-hover:border-cyan-500' },
  appliances: { bg: 'bg-teal-50 dark:bg-teal-950/40', text: 'text-teal-600 dark:text-teal-400', ring: 'group-hover:border-teal-500' },
  beauty: { bg: 'bg-pink-50 dark:bg-pink-950/40', text: 'text-pink-600 dark:text-pink-400', ring: 'group-hover:border-pink-500' },
  babies: { bg: 'bg-violet-50 dark:bg-violet-950/40', text: 'text-violet-600 dark:text-violet-400', ring: 'group-hover:border-violet-500' },
  sports: { bg: 'bg-orange-50 dark:bg-orange-950/40', text: 'text-orange-600 dark:text-orange-400', ring: 'group-hover:border-orange-500' },
  agriculture: { bg: 'bg-lime-50 dark:bg-lime-950/40', text: 'text-lime-700 dark:text-lime-400', ring: 'group-hover:border-lime-500' },
  construction: { bg: 'bg-yellow-50 dark:bg-yellow-950/40', text: 'text-yellow-700 dark:text-yellow-400', ring: 'group-hover:border-yellow-500' },
  jobs: { bg: 'bg-sky-50 dark:bg-sky-950/40', text: 'text-sky-600 dark:text-sky-400', ring: 'group-hover:border-sky-500' },
  services: { bg: 'bg-slate-100 dark:bg-slate-800/80', text: 'text-slate-700 dark:text-slate-300', ring: 'group-hover:border-slate-500' },
};

export const JijiCategoryGrid: React.FC<JijiCategoryGridProps> = ({
  listings,
  selectedCategory,
  onSelectCategory,
}) => {
  return (
    <div className="space-y-4 my-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white tracking-tight flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#00B53F] animate-pulse"></span>
          Popular Categories (Jiji Style)
        </h2>
        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          {CATEGORY_LIST.length} departments
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {CATEGORY_LIST.map((c) => {
          const count = listings.filter((l) => l.category === c.id).length;
          const isSelected = selectedCategory === c.id;
          const theme = CATEGORY_COLORS[c.id] || {
            bg: 'bg-emerald-50 dark:bg-emerald-950/40',
            text: 'text-[#00B53F]',
            ring: 'group-hover:border-[#00B53F]',
          };

          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCategory(isSelected ? 'all' : c.id)}
              className={`group relative flex flex-col items-center text-center p-4 rounded-2xl border transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-md scale-[1.02]'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200/90 dark:border-zinc-800 hover:shadow-md hover:-translate-y-0.5 ' + theme.ring
              }`}
            >
              <div
                className={`w-14 h-14 rounded-2xl ${
                  isSelected ? 'bg-white/10 dark:bg-zinc-900/20 text-white dark:text-zinc-950' : theme.bg + ' ' + theme.text
                } flex items-center justify-center mb-3 transition-transform group-hover:scale-110 shadow-sm`}
              >
                {getCategoryIcon(c.iconName)}
              </div>

              <h3
                className={`font-display text-xs sm:text-sm font-bold tracking-tight line-clamp-1 ${
                  isSelected ? 'text-white dark:text-zinc-950' : 'text-zinc-900 dark:text-zinc-100 group-hover:text-[#00B53F]'
                }`}
              >
                {c.name}
              </h3>

              <span
                className={`text-[10px] font-mono mt-1 font-medium ${
                  isSelected ? 'text-zinc-300 dark:text-zinc-700' : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {count} {count === 1 ? 'ad' : 'ads'}
              </span>

              {isSelected && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#00B53F]"></span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
