import React from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import { CATEGORY_LIST, CategoryMeta } from '../data/categories';
import { CategoryGlyph } from '../utils/categoryIcons';
import { getCategoryPicture } from '../utils/categoryImages';
import { CategoryId, Listing } from '../types';
import { SmartImage } from './SmartImage';

interface CategorySliderProps {
  listings: Listing[];
  selectedCategory: CategoryId;
  onSelectCategory: (category: CategoryId) => void;
  variant?: 'slider' | 'grid';
  onSeeAll?: () => void;
}

const SHORT_LABELS: Partial<Record<CategoryId, string>> = {
  phones: 'Phones',
  vehicles: 'Vehicles',
  property: 'Property',
  electronics: 'Electronics',
  laptops: 'Laptops',
  appliances: 'Appliances',
  furniture: 'Furniture',
  fashion: 'Fashion',
  beauty: 'Health',
  motorcycles: 'Bikes',
  spareparts: 'Parts',
  solar: 'Solar',
  babies: 'Babies',
  sports: 'Sports',
  agriculture: 'Food',
  animals: 'Pets',
  construction: 'Tools',
  books: 'Books',
  jobs: 'Jobs',
  services: 'Services',
};

function getCategoryMotionClass(id: CategoryId): string {
  switch (id) {
    case 'vehicles':
    case 'motorcycles':
    case 'spareparts':
      return 'ozara-cat-drive';
    case 'solar':
    case 'beauty':
    case 'services':
      return 'ozara-cat-spark';
    case 'fashion':
    case 'agriculture':
    case 'babies':
    case 'animals':
    case 'furniture':
      return 'ozara-cat-sway';
    case 'sports':
    case 'construction':
    case 'property':
    case 'appliances':
      return 'ozara-cat-pop';
    case 'phones':
    case 'laptops':
    case 'electronics':
    case 'books':
    case 'jobs':
    default:
      return 'ozara-cat-bob';
  }
}

interface CategoryTileProps {
  category: CategoryMeta;
  imageUrl: string | null;
  isSelected: boolean;
  compact?: boolean;
  index: number;
  onSelect: () => void;
}

const CategoryTile: React.FC<CategoryTileProps> = ({
  category,
  imageUrl,
  isSelected,
  compact = false,
  index,
  onSelect,
}) => {
  const showPicture = Boolean(imageUrl);
  const label = SHORT_LABELS[category.id] || category.name;
  const motionClass = getCategoryMotionClass(category.id);
  const floatDelay = `${(index % 6) * 240}ms`;
  const enterDelay = `${Math.min(index, 12) * 35}ms`;

  return (
    <button
      type="button"
      onClick={onSelect}
      style={{ animationDelay: enterDelay }}
      className={`ozara-cat-enter group flex flex-col items-center text-center py-1.5 px-1 rounded-xl transition-transform duration-200 hover:-translate-y-1 active:scale-[0.95] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00B53F] ${
        compact ? 'w-[76px] sm:w-auto shrink-0' : ''
      }`}
    >
      <div
        className={`relative ${
          compact ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-16 h-16 sm:w-20 sm:h-20'
        } rounded-2xl overflow-hidden mb-1.5 flex items-center justify-center transition-all duration-300 group-hover:shadow-md group-hover:shadow-[#00B53F]/10 ${
          isSelected
            ? 'ring-2 ring-[#00B53F] ring-offset-2 dark:ring-offset-zinc-900 ozara-cat-active-glow'
            : 'border border-zinc-200/70 dark:border-zinc-800/80 group-hover:border-[#00B53F]/50'
        } ${showPicture ? 'bg-white dark:bg-zinc-950' : category.tintBg}`}
      >
        {/* Diagonal light sheen sweep on hover */}
        <span
          aria-hidden="true"
          className="ozara-cat-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 dark:via-white/20 to-transparent z-10 -translate-x-full"
        />

        {showPicture ? (
          <>
            <SmartImage
              src={imageUrl!}
              alt={label}
              containerClassName="relative w-full h-full overflow-hidden bg-white"
              className="w-full h-full object-contain p-1 group-hover:scale-110 group-hover:-rotate-2 transition-transform duration-300"
              fallback={
                <span
                  className={`inline-flex items-center justify-center ${motionClass}`}
                  style={{ animationDelay: floatDelay }}
                >
                  <CategoryGlyph
                    categoryId={category.id}
                    className="w-7 h-7 sm:w-8 sm:h-8"
                    selected={false}
                  />
                </span>
              }
            />
            {/* Corner animated category icon emblem */}
            <span
              className={`absolute bottom-1 right-1 w-5 h-5 sm:w-5.5 sm:h-5.5 rounded-lg flex items-center justify-center shadow-xs border border-white/80 dark:border-zinc-800 backdrop-blur-xs transition-transform duration-200 group-hover:scale-115 ${
                isSelected
                  ? 'bg-[#00B53F] text-white'
                  : `${category.tintBg} bg-white/95 dark:bg-zinc-900/95`
              }`}
            >
              <span
                className={`inline-flex items-center justify-center ${motionClass}`}
                style={{ animationDelay: floatDelay }}
              >
                <CategoryGlyph
                  categoryId={category.id}
                  className="w-3 h-3"
                  selected={isSelected}
                />
              </span>
            </span>
          </>
        ) : (
          <span
            className={`inline-flex items-center justify-center ${motionClass} group-hover:scale-115 transition-transform duration-300`}
            style={{ animationDelay: floatDelay }}
          >
            <CategoryGlyph
              categoryId={category.id}
              className="w-6 h-6 sm:w-7 sm:h-7"
              selected={false}
            />
          </span>
        )}
      </div>

      <span
        className={`text-[11px] sm:text-xs font-medium leading-tight line-clamp-1 transition-colors ${
          isSelected
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-700 dark:text-zinc-300 group-hover:text-[#00B53F] dark:group-hover:text-white'
        }`}
      >
        {label}
      </span>
    </button>
  );
};

export const CategorySlider: React.FC<CategorySliderProps> = ({
  listings,
  selectedCategory,
  onSelectCategory,
  variant = 'grid',
  onSeeAll,
}) => {
  const isCompact = variant === 'slider';
  const visibleCategories = isCompact ? CATEGORY_LIST.slice(0, 10) : CATEGORY_LIST;

  return (
    <section
      aria-label="Categories"
      className="bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl p-3 sm:p-5 border border-zinc-200/80 dark:border-zinc-800/80 shadow-xs space-y-2.5"
    >
      {isCompact && (
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-sm sm:text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#00B53F] ozara-cat-spark" />
            <span>Categories</span>
          </h2>
          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#00B53F] hover:underline cursor-pointer"
            >
              <span>See all</span>
              <ChevronRight className="w-3.5 h-3.5 ozara-arrow-nudge" />
            </button>
          )}
        </div>
      )}

      <div
        className={
          isCompact
            ? 'flex items-start gap-2 overflow-x-auto pb-1 scrollbar-none sm:grid sm:grid-cols-5 md:grid-cols-10 sm:gap-2 sm:overflow-visible'
            : 'grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 gap-x-1 gap-y-2 sm:gap-x-2 sm:gap-y-3'
        }
      >
        {visibleCategories.map((c, idx) => {
          const isSelected = selectedCategory === c.id;
          const picUrl = getCategoryPicture(c.id, listings);

          return (
            <CategoryTile
              key={c.id}
              category={c}
              imageUrl={picUrl}
              isSelected={isSelected}
              compact={isCompact}
              index={idx}
              onSelect={() => onSelectCategory(isSelected ? 'all' : c.id)}
            />
          );
        })}
      </div>
    </section>
  );
};
