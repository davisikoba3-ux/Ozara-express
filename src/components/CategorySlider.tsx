import React from 'react';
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

interface CategoryTileProps {
  category: CategoryMeta;
  imageUrl: string | null;
  isSelected: boolean;
  onSelect: () => void;
}

const CategoryTile: React.FC<CategoryTileProps> = ({
  category,
  imageUrl,
  isSelected,
  onSelect,
}) => {
  const showPicture = Boolean(imageUrl);
  const label = SHORT_LABELS[category.id] || category.name;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex flex-col items-center text-center py-2 px-1 rounded-xl transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.97] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00B53F]"
    >
      <div
        className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden mb-1.5 flex items-center justify-center transition-all ${
          isSelected
            ? 'ring-2 ring-[#00B53F] ring-offset-2 dark:ring-offset-zinc-900'
            : ''
        } ${
          showPicture
            ? 'bg-white'
            : category.tintBg
        }`}
      >
        {showPicture ? (
          <SmartImage
            src={imageUrl!}
            alt={label}
            containerClassName="relative w-full h-full overflow-hidden bg-white"
            className="w-full h-full object-contain p-0.5 group-hover:scale-105 transition-transform duration-200"
            fallback={
              <CategoryGlyph
                categoryId={category.id}
                className="w-7 h-7 sm:w-8 sm:h-8"
                selected={false}
              />
            }
          />
        ) : (
          <CategoryGlyph
            categoryId={category.id}
            className="w-7 h-7 sm:w-8 sm:h-8 group-hover:scale-105 transition-transform duration-200"
            selected={false}
          />
        )}
      </div>

      <span
        className={`text-[11px] sm:text-xs font-medium leading-tight line-clamp-1 ${
          isSelected
            ? 'text-[#00B53F] font-semibold'
            : 'text-zinc-700 dark:text-zinc-300 group-hover:text-zinc-950 dark:group-hover:text-white'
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
}) => {
  return (
    <section
      aria-label="Categories"
      className="bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl p-3 sm:p-5 border border-zinc-100 dark:border-zinc-800/80 shadow-xs"
    >
      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 gap-x-1 gap-y-2 sm:gap-x-2 sm:gap-y-3">
        {CATEGORY_LIST.map((c) => {
          const isSelected = selectedCategory === c.id;
          const picUrl = getCategoryPicture(c.id, listings);

          return (
            <CategoryTile
              key={c.id}
              category={c}
              imageUrl={picUrl}
              isSelected={isSelected}
              onSelect={() => onSelectCategory(isSelected ? 'all' : c.id)}
            />
          );
        })}
      </div>
    </section>
  );
};
