import { CategoryId } from '../types';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  description: string;
  img: string;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    id: 'phones',
    name: 'Phones & Tablets',
    description: 'iPhones, Samsung, iPads & accessories',
    img: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'laptops',
    name: 'Laptops & Tech',
    description: 'MacBooks, HP, Dell & workstations',
    img: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'vehicles',
    name: 'Vehicles & Cars',
    description: 'SUVs, family cars & motorbikes',
    img: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'furniture',
    name: 'Furniture & Home',
    description: 'Sofas, office desks, beds & dining',
    img: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'property',
    name: 'Property & Land',
    description: 'Titled plots, houses & rentals',
    img: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'fashion',
    name: 'Fashion & Kitenge',
    description: 'Kitenge, designer wear & footwear',
    img: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'electronics',
    name: 'TV & Electronics',
    description: 'Smart TVs, soundbars & appliances',
    img: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'appliances',
    name: 'Home Appliances',
    description: 'Fridges, cookers, washers & solar gear',
    img: 'https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'beauty',
    name: 'Health & Beauty',
    description: 'Skincare, perfumes, grooming & salons',
    img: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'babies',
    name: 'Babies & Kids',
    description: 'Strollers, cribs, baby wear & toys',
    img: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'sports',
    name: 'Sports & Fitness',
    description: 'Bicycles, gym weights, boots & outdoor',
    img: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'agriculture',
    name: 'Agriculture & Food',
    description: 'Farm produce, livestock, seeds & feeds',
    img: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'construction',
    name: 'Building & Tools',
    description: 'Solar panels, power tools & hardware',
    img: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'jobs',
    name: 'Jobs & Careers',
    description: 'Full-time, part-time & remote roles',
    img: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'services',
    name: 'Services & Repairs',
    description: 'Tech repair, plumbing, delivery & more',
    img: 'https://images.unsplash.com/photo-1581578731548-c6464c695295?auto=format&fit=crop&w=400&q=80',
  },
];
