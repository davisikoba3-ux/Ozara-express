import { CategoryId } from '../types';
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
  Plug,
  Heart,
  Baby,
  Dumbbell,
  Sprout,
  Hammer,
} from 'lucide-react';
import React from 'react';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  description: string;
  iconName: string;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    id: 'phones',
    name: 'Phones & Tablets',
    description: 'iPhones, Samsung, iPads & accessories',
    iconName: 'Smartphone',
  },
  {
    id: 'laptops',
    name: 'Laptops & Tech',
    description: 'MacBooks, HP, Dell & workstations',
    iconName: 'Laptop',
  },
  {
    id: 'vehicles',
    name: 'Vehicles & Cars',
    description: 'SUVs, family cars & motorbikes',
    iconName: 'Car',
  },
  {
    id: 'furniture',
    name: 'Furniture & Home',
    description: 'Sofas, office desks, beds & dining',
    iconName: 'Armchair',
  },
  {
    id: 'property',
    name: 'Property & Land',
    description: 'Titled plots, houses & rentals',
    iconName: 'Home',
  },
  {
    id: 'fashion',
    name: 'Fashion & Kitenge',
    description: 'Kitenge, designer wear & footwear',
    iconName: 'Shirt',
  },
  {
    id: 'electronics',
    name: 'TV & Electronics',
    description: 'Smart TVs, soundbars & appliances',
    iconName: 'Tv',
  },
  {
    id: 'appliances',
    name: 'Home Appliances',
    description: 'Fridges, cookers, washers & solar gear',
    iconName: 'Plug',
  },
  {
    id: 'beauty',
    name: 'Health & Beauty',
    description: 'Skincare, perfumes, grooming & salons',
    iconName: 'Heart',
  },
  {
    id: 'babies',
    name: 'Babies & Kids',
    description: 'Strollers, cribs, baby wear & toys',
    iconName: 'Baby',
  },
  {
    id: 'sports',
    name: 'Sports & Fitness',
    description: 'Bicycles, gym weights, boots & outdoor',
    iconName: 'Dumbbell',
  },
  {
    id: 'agriculture',
    name: 'Agriculture & Food',
    description: 'Farm produce, livestock, seeds & feeds',
    iconName: 'Sprout',
  },
  {
    id: 'construction',
    name: 'Building & Tools',
    description: 'Solar panels, power tools & hardware',
    iconName: 'Hammer',
  },
  {
    id: 'jobs',
    name: 'Jobs & Careers',
    description: 'Full-time, part-time & remote roles',
    iconName: 'Briefcase',
  },
  {
    id: 'services',
    name: 'Services & Repairs',
    description: 'Tech repair, plumbing, delivery & more',
    iconName: 'Wrench',
  },
];

export function getCategoryIcon(iconName: string): React.ReactNode {
  const props = { className: 'w-5 h-5 text-[#00B53F]' };
  switch (iconName) {
    case 'Smartphone': return React.createElement(Smartphone, props);
    case 'Laptop': return React.createElement(Laptop, props);
    case 'Car': return React.createElement(Car, props);
    case 'Armchair': return React.createElement(Armchair, props);
    case 'Home': return React.createElement(Home, props);
    case 'Shirt': return React.createElement(Shirt, props);
    case 'Tv': return React.createElement(Tv, props);
    case 'Plug': return React.createElement(Plug, props);
    case 'Heart': return React.createElement(Heart, props);
    case 'Baby': return React.createElement(Baby, props);
    case 'Dumbbell': return React.createElement(Dumbbell, props);
    case 'Sprout': return React.createElement(Sprout, props);
    case 'Hammer': return React.createElement(Hammer, props);
    case 'Briefcase': return React.createElement(Briefcase, props);
    case 'Wrench': return React.createElement(Wrench, props);
    default: return React.createElement(Smartphone, props);
  }
}
