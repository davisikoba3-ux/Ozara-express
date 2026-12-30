import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CATEGORY_LIST, CategoryMeta } from '../data/categories';
import { CategoryGlyph } from '../utils/categoryIcons';
import { getCategoryPicture } from '../utils/categoryImages';
import { CategoryId, Listing } from '../types';

interface CategorySliderProps {
  listings: Listing[];
  selectedCategory: CategoryId;
  onSelectCategory: (category: CategoryId) => void;
  variant?: 'slider' | 'grid';
}

interface CategoryTileProps {
  category: CategoryMeta;
  imageUrl: string | null;
  count: number;
  isSelected: boolean;
  variant: 'slider' | 'grid';
  onSelect: () => void;
}

const CategoryTile: React.FC<CategoryTileProps> = ({
  category,
  imageUrl,
  count,
  isSelected,
  variant,
  onSelect,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showPicture = Boolean(imageUrl) && !imgFailed;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex flex-col items-center text-center rounded-2xl border transition-all duration-150 cursor-pointer ${
        variant === 'slider'
          ? 'w-[126px] sm:w-[140px] shrink-0 snap-start p-2.5'
          : 'p-2.5 sm:p-3'
      } ${
        isSelected
          ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-sm'
          : 'bg-white dark:bg-zinc-900 border-zinc-200/90 dark:border-zinc-800 hover:border-[#00B53F] hover:-translate-y-0.5 hover:shadow-sm'
      }`}
    >
      <div
        className={`w-full aspect-square rounded-xl overflow-hidden mb-2 flex items-center justify-center transition-transform duration-150 group-hover:scale-[1.02] ${
          showPicture
            ? 'bg-zinc-100 dark:bg-zinc-800'
            : isSelected
            ? 'bg-white/15 dark:bg-zinc-900/10'
            : category.tintBg
        }`}
      >
        {showPicture ? (
          <img
            src={imageUrl!}
            alt={category.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <CategoryGlyph
            categoryId={category.id}
            className="w-7 h-7"
            selected={isSelected}
          />
        )}
      </div>

      <h3
        className={`font-display text-xs font-bold tracking-tight line-clamp-1 w-full px-0.5 ${
          isSelected
            ? 'text-white dark:text-zinc-950'
            : 'text-zinc-900 dark:text-zinc-100 group-hover:text-[#00B53F]'
        }`}
      >
        {category.name}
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
};

export const CategorySlider: React.FC<CategorySliderProps> = ({
  listings,
  selectedCategory,
  onSelectCategory,
  variant = 'slider',
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const slideBy = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.65));
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const renderItem = (c: CategoryMeta) => {
    const count = listings.filter((l) => l.category === c.id).length;
    const isSelected = selectedCategory === c.id;
    const picUrl = getCategoryPicture(c.id, listings);

    return (
      <CategoryTile
        key={c.id}
        category={c}
        imageUrl={picUrl}
        count={count}
        isSelected={isSelected}
        variant={variant}
        onSelect={() => onSelectCategory(isSelected ? 'all' : c.id)}
      />
    );
  };

  if (variant === 'grid') {
    return (
      <section aria-label="Marketplace Categories" className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
          {CATEGORY_LIST.map(renderItem)}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Browse Categories" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-white tracking-tight">
            Browse Departments
          </h2>
          <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            {CATEGORY_LIST.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => slideBy('left')}
            aria-label="Slide categories left"
            className="w-8 h-8 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F] text-zinc-700 dark:text-zinc-200 flex items-center justify-center transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => slideBy('right')}
            aria-label="Slide categories right"
            className="w-8 h-8 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#00B53F] text-zinc-700 dark:text-zinc-200 flex items-center justify-center transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex items-stretch gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth scrollbar-none pb-1"
      >
        {CATEGORY_LIST.map(renderItem)}
      </div>
    </section>
  );
};
