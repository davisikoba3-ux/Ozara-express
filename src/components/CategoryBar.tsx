import React from 'react';
import { CATEGORY_LIST } from '../data/categories';
import { CategoryGlyph } from '../utils/categoryIcons';
import { getCategoryPicture } from '../utils/categoryImages';
import { CategoryId, Listing } from '../types';
import { SmartImage } from './SmartImage';

interface CategoryBarProps {
  listings: Listing[];
  selectedCategory: CategoryId;
  onSelectCategory: (category: CategoryId) => void;
}

const CategoryChipThumb: React.FC<{
  categoryId: CategoryId;
  name: string;
  imageUrl: string | null;
  selected: boolean;
}> = ({ categoryId, name, imageUrl, selected }) => {
  if (!imageUrl) {
    return (
      <CategoryGlyph
        categoryId={categoryId}
        className="w-3.5 h-3.5"
        selected={selected}
      />
    );
  }

  return (
    <SmartImage
      src={imageUrl}
      alt={name}
      containerClassName="relative w-4 h-4 rounded-full overflow-hidden shrink-0 bg-white"
      className="w-full h-full object-cover"
      fallback={
        <CategoryGlyph
          categoryId={categoryId}
          className="w-3.5 h-3.5"
          selected={selected}
        />
      }
    />
  );
};

export const CategoryBar: React.FC<CategoryBarProps> = ({
  listings,
  selectedCategory,
  onSelectCategory,
}) => {
  const items: { id: CategoryId; name: string }[] = [
    { id: 'all', name: 'All Categories' },
    ...CATEGORY_LIST.map((c) => ({ id: c.id, name: c.name })),
  ];

  return (
    <div className="bg-white dark:bg-zinc-950 border-b border-zinc-200/80 dark:border-zinc-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-2.5">
          {items.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const picUrl = getCategoryPicture(cat.id, listings);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900'
                }`}
              >
                <CategoryChipThumb
                  categoryId={cat.id}
                  name={cat.name}
                  imageUrl={picUrl}
                  selected={isSelected}
                />
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
