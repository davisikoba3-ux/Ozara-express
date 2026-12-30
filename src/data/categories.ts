import { CategoryId } from '../types';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  description: string;
  tintBg: string;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    id: 'phones',
    name: 'Phones & Tablets',
    description: 'iPhones, Samsung, iPads & accessories',
    tintBg: 'bg-sky-50 dark:bg-sky-950/50',
  },
  {
    id: 'vehicles',
    name: 'Vehicles',
    description: 'SUVs, sedans, vans & trucks',
    tintBg: 'bg-rose-50 dark:bg-rose-950/50',
  },
  {
    id: 'property',
    name: 'Property',
    description: 'Houses, apartments, land & plots',
    tintBg: 'bg-emerald-50 dark:bg-emerald-950/50',
  },
  {
    id: 'electronics',
    name: 'Electronics',
    description: 'Smart TVs, audio & cameras',
    tintBg: 'bg-cyan-50 dark:bg-cyan-950/50',
  },
  {
    id: 'laptops',
    name: 'Laptops & Tech',
    description: 'MacBooks, HP, Dell & workstations',
    tintBg: 'bg-indigo-50 dark:bg-indigo-950/50',
  },
  {
    id: 'appliances',
    name: 'Home Appliances',
    description: 'Fridges, cookers, washers & microwaves',
    tintBg: 'bg-slate-100 dark:bg-slate-800/70',
  },
  {
    id: 'furniture',
    name: 'Home & Furniture',
    description: 'Sofas, beds, desks & dining sets',
    tintBg: 'bg-amber-50 dark:bg-amber-950/50',
  },
  {
    id: 'fashion',
    name: 'Fashion',
    description: 'Kitenge, clothing, shoes & bags',
    tintBg: 'bg-violet-50 dark:bg-violet-950/50',
  },
  {
    id: 'beauty',
    name: 'Health & Beauty',
    description: 'Skincare, perfumes, hair & grooming',
    tintBg: 'bg-pink-50 dark:bg-pink-950/50',
  },
  {
    id: 'motorcycles',
    name: 'Motorcycles',
    description: 'Boda bikes, scooters & helmets',
    tintBg: 'bg-emerald-50 dark:bg-emerald-950/50',
  },
  {
    id: 'spareparts',
    name: 'Vehicle Parts',
    description: 'Tyres, batteries, engines & spares',
    tintBg: 'bg-zinc-100 dark:bg-zinc-800/70',
  },
  {
    id: 'solar',
    name: 'Solar & Power',
    description: 'Solar panels, inverters & batteries',
    tintBg: 'bg-yellow-50 dark:bg-yellow-950/50',
  },
  {
    id: 'babies',
    name: 'Babies & Kids',
    description: 'Strollers, cribs, toys & kids wear',
    tintBg: 'bg-purple-50 dark:bg-purple-950/50',
  },
  {
    id: 'sports',
    name: 'Sports & Fitness',
    description: 'Bicycles, gym gear & outdoor kits',
    tintBg: 'bg-orange-50 dark:bg-orange-950/50',
  },
  {
    id: 'agriculture',
    name: 'Agriculture & Food',
    description: 'Produce, seeds, farm tools & feeds',
    tintBg: 'bg-lime-50 dark:bg-lime-950/50',
  },
  {
    id: 'animals',
    name: 'Animals & Pets',
    description: 'Pets, poultry, livestock & accessories',
    tintBg: 'bg-amber-50 dark:bg-amber-950/50',
  },
  {
    id: 'construction',
    name: 'Building & Tools',
    description: 'Hardware, cement, drills & generators',
    tintBg: 'bg-yellow-50 dark:bg-yellow-950/50',
  },
  {
    id: 'books',
    name: 'Books & Learning',
    description: 'Textbooks, stationery & courses',
    tintBg: 'bg-blue-50 dark:bg-blue-950/50',
  },
  {
    id: 'jobs',
    name: 'Jobs',
    description: 'Full-time, part-time & remote roles',
    tintBg: 'bg-sky-50 dark:bg-sky-950/50',
  },
  {
    id: 'services',
    name: 'Services',
    description: 'Repairs, plumbing, delivery & cleaning',
    tintBg: 'bg-slate-100 dark:bg-slate-800/70',
  },
];
