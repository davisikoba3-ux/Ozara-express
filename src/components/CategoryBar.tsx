import React from 'react';
import {
  Smartphone,
  Laptop,
  Car,
  Armchair,
  Home,
  Shirt,
  Tv,
  Briefcase,
  Wrench,
  LayoutGrid,
  Plug,
  Heart,
  Baby,
  Dumbbell,
  Sprout,
  Hammer,
} from 'lucide-react';
import { CategoryId } from '../types';

interface CategoryBarProps {
  selectedCategory: CategoryId;
  onSelectCategory: (category: CategoryId) => void;
}

interface CategoryItem {
  id: CategoryId;
  name: string;
  icon: React.ReactNode;
}

const CATEGORIES: CategoryItem[] = [
  { id: 'all', name: 'All Departments', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { id: 'phones', name: 'Phones & Tablets', icon: <Smartphone className="w-3.5 h-3.5" /> },
  { id: 'laptops', name: 'Laptops & Tech', icon: <Laptop className="w-3.5 h-3.5" /> },
  { id: 'vehicles', name: 'Vehicles & Cars', icon: <Car className="w-3.5 h-3.5" /> },
  { id: 'property', name: 'Property & Land', icon: <Home className="w-3.5 h-3.5" /> },
  { id: 'electronics', name: 'TV & Electronics', icon: <Tv className="w-3.5 h-3.5" /> },
  { id: 'appliances', name: 'Home Appliances', icon: <Plug className="w-3.5 h-3.5" /> },
  { id: 'furniture', name: 'Furniture & Home', icon: <Armchair className="w-3.5 h-3.5" /> },
  { id: 'fashion', name: 'Fashion & Kitenge', icon: <Shirt className="w-3.5 h-3.5" /> },
  { id: 'beauty', name: 'Health & Beauty', icon: <Heart className="w-3.5 h-3.5" /> },
  { id: 'babies', name: 'Babies & Kids', icon: <Baby className="w-3.5 h-3.5" /> },
  { id: 'sports', name: 'Sports & Fitness', icon: <Dumbbell className="w-3.5 h-3.5" /> },
  { id: 'agriculture', name: 'Agriculture & Food', icon: <Sprout className="w-3.5 h-3.5" /> },
  { id: 'construction', name: 'Building & Tools', icon: <Hammer className="w-3.5 h-3.5" /> },
  { id: 'jobs', name: 'Jobs & Careers', icon: <Briefcase className="w-3.5 h-3.5" /> },
  { id: 'services', name: 'Services & Repairs', icon: <Wrench className="w-3.5 h-3.5" /> },
];

export const CategoryBar: React.FC<CategoryBarProps> = ({ selectedCategory, onSelectCategory }) => {
  return (
    <div className="bg-white dark:bg-zinc-950 border-b border-zinc-200/80 dark:border-zinc-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-2.5">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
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
                <span className={isSelected ? 'text-[#00B53F]' : 'text-zinc-400 dark:text-zinc-500'}>
                  {cat.icon}
                </span>
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
