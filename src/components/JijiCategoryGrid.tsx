import React from 'react';
import { CATEGORY_LIST } from '../data/categories';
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
    <div className="space-y-4 my-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white tracking-tight flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#00B53F] animate-pulse"></span>
          Popular Categories
        </h2>
        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          {CATEGORY_LIST.length} departments
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
        {CATEGORY_LIST.map((c) => {
          const count = listings.filter((l) => l.category === c.id).length;
          const isSelected = selectedCategory === c.id;

          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCategory(isSelected ? 'all' : c.id)}
              className={`group relative flex flex-col items-center text-center p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-md scale-[1.02]'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200/90 dark:border-zinc-800 hover:shadow-md hover:-translate-y-0.5 hover:border-[#00B53F]'
              }`}
            >
              <div className="w-14 h-14 rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 mb-2.5 shadow-sm group-hover:scale-105 transition-transform">
                <img
                  src={c.imageUrl}
                  alt={c.name}
                  className="w-full h-full object-cover"
                />
              </div>

              <h3
                className={`font-display text-xs sm:text-sm font-bold tracking-tight line-clamp-1 ${
                  isSelected ? 'text-white dark:text-zinc-950' : 'text-zinc-900 dark:text-zinc-100 group-hover:text-[#00B53F]'
                }`}
              >
                {c.name}
              </h3>

              <span
                className={`text-[10px] font-mono mt-0.5 font-medium ${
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
