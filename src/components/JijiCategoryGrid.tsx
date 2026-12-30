import React from 'react';
import { CATEGORY_LIST } from '../data/categories';
import { CategoryIcon } from './CategoryIcon';
import { CategoryId, Listing } from '../types';

interface JijiCategoryGridProps {
  listings: Listing[];
  selectedCategory: CategoryId;
  onSelectCategory: (category: CategoryId) => void;
}

export const JijiCategoryGrid: React.FC<JijiCategoryGridProps> = ({
  listings,
  selectedCategory,
  onSelectCategory,
}) => {
  return (
    <section aria-label="Marketplace Categories" className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white tracking-tight">
          Browse Categories
        </h2>
        <span className="text-xs font-mono tabular-nums font-medium text-zinc-500 dark:text-zinc-400">
          {CATEGORY_LIST.length} categories
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
        {CATEGORY_LIST.map((c) => {
          const count = listings.filter((l) => l.category === c.id).length;
          const isSelected = selectedCategory === c.id;

          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCategory(isSelected ? 'all' : c.id)}
              className={`group flex flex-col items-center text-center p-3.5 rounded-2xl border transition-all duration-150 cursor-pointer ${
                isSelected
                  ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-sm'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200/90 dark:border-zinc-800 hover:border-[#00B53F] hover:-translate-y-0.5 hover:shadow-sm'
              }`}
            >
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-2.5 transition-transform duration-150 group-hover:scale-105 ${
                  isSelected ? 'bg-white/10 dark:bg-zinc-900/10' : c.tintBg
                }`}
              >
                <CategoryIcon categoryId={c.id} className="w-11 h-11" />
              </div>

              <h3
                className={`font-display text-xs sm:text-sm font-bold tracking-tight line-clamp-1 ${
                  isSelected
                    ? 'text-white dark:text-zinc-950'
                    : 'text-zinc-900 dark:text-zinc-100 group-hover:text-[#00B53F]'
                }`}
              >
                {c.name}
              </h3>

              <span
                className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                  isSelected
                    ? 'text-zinc-300 dark:text-zinc-700'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {count} {count === 1 ? 'ad' : 'ads'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
