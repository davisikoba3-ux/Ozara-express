import React from 'react';
import {
  LayoutGrid,
  Smartphone,
  Laptop,
  Car,
  Bike,
  Cog,
  Armchair,
  Building2,
  Shirt,
  Tv,
  Refrigerator,
  Sun,
  Sparkles,
  Baby,
  Dumbbell,
  Sprout,
  PawPrint,
  Hammer,
  BookOpen,
  Briefcase,
  Wrench,
} from 'lucide-react';
import { CategoryId } from '../types';

const CATEGORY_ACCENT_TEXT: Record<CategoryId, string> = {
  all: 'text-[#00B53F]',
  phones: 'text-sky-600 dark:text-sky-400',
  laptops: 'text-indigo-600 dark:text-indigo-400',
  vehicles: 'text-rose-600 dark:text-rose-400',
  motorcycles: 'text-emerald-600 dark:text-emerald-400',
  spareparts: 'text-zinc-700 dark:text-zinc-300',
  furniture: 'text-amber-600 dark:text-amber-400',
  property: 'text-emerald-600 dark:text-emerald-400',
  fashion: 'text-violet-600 dark:text-violet-400',
  electronics: 'text-cyan-600 dark:text-cyan-400',
  appliances: 'text-slate-600 dark:text-slate-300',
  solar: 'text-amber-500 dark:text-amber-400',
  beauty: 'text-pink-600 dark:text-pink-400',
  babies: 'text-purple-600 dark:text-purple-400',
  sports: 'text-orange-600 dark:text-orange-400',
  agriculture: 'text-lime-600 dark:text-lime-400',
  animals: 'text-amber-700 dark:text-amber-400',
  construction: 'text-yellow-600 dark:text-yellow-400',
  books: 'text-blue-600 dark:text-blue-400',
  jobs: 'text-sky-700 dark:text-sky-400',
  services: 'text-slate-700 dark:text-slate-300',
};

interface CategoryGlyphProps {
  categoryId: CategoryId;
  className?: string;
  selected?: boolean;
}

export const CategoryGlyph: React.FC<CategoryGlyphProps> = ({
  categoryId,
  className = 'w-5 h-5',
  selected = false,
}) => {
  const colorClass = selected
    ? 'text-white dark:text-zinc-950'
    : CATEGORY_ACCENT_TEXT[categoryId] || 'text-[#00B53F]';
  const combined = `${className} ${colorClass} shrink-0`;

  switch (categoryId) {
    case 'phones':
      return <Smartphone className={combined} strokeWidth={1.85} />;
    case 'laptops':
      return <Laptop className={combined} strokeWidth={1.85} />;
    case 'vehicles':
      return <Car className={combined} strokeWidth={1.85} />;
    case 'motorcycles':
      return <Bike className={combined} strokeWidth={1.85} />;
    case 'spareparts':
      return <Cog className={combined} strokeWidth={1.85} />;
    case 'furniture':
      return <Armchair className={combined} strokeWidth={1.85} />;
    case 'property':
      return <Building2 className={combined} strokeWidth={1.85} />;
    case 'fashion':
      return <Shirt className={combined} strokeWidth={1.85} />;
    case 'electronics':
      return <Tv className={combined} strokeWidth={1.85} />;
    case 'appliances':
      return <Refrigerator className={combined} strokeWidth={1.85} />;
    case 'solar':
      return <Sun className={combined} strokeWidth={1.85} />;
    case 'beauty':
      return <Sparkles className={combined} strokeWidth={1.85} />;
    case 'babies':
      return <Baby className={combined} strokeWidth={1.85} />;
    case 'sports':
      return <Dumbbell className={combined} strokeWidth={1.85} />;
    case 'agriculture':
      return <Sprout className={combined} strokeWidth={1.85} />;
    case 'animals':
      return <PawPrint className={combined} strokeWidth={1.85} />;
    case 'construction':
      return <Hammer className={combined} strokeWidth={1.85} />;
    case 'books':
      return <BookOpen className={combined} strokeWidth={1.85} />;
    case 'jobs':
      return <Briefcase className={combined} strokeWidth={1.85} />;
    case 'services':
      return <Wrench className={combined} strokeWidth={1.85} />;
    case 'all':
    default:
      return <LayoutGrid className={combined} strokeWidth={1.85} />;
  }
};
