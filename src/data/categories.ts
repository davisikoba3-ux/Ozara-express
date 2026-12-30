import { CategoryId } from '../types';
import React from 'react';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  description: string;
  imageUrl: string;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    id: 'phones',
    name: 'Phones & Tablets',
    description: 'iPhones, Samsung, iPads & accessories',
    imageUrl: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'laptops',
    name: 'Laptops & Tech',
    description: 'MacBooks, HP, Dell & workstations',
    imageUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'vehicles',
    name: 'Vehicles & Cars',
    description: 'SUVs, family cars & motorbikes',
    imageUrl: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'furniture',
    name: 'Furniture & Home',
    description: 'Sofas, office desks, beds & dining',
    imageUrl: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'property',
    name: 'Property & Land',
    description: 'Titled plots, houses & rentals',
    imageUrl: 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'fashion',
    name: 'Fashion & Kitenge',
    description: 'Kitenge, designer wear & footwear',
    imageUrl: 'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'electronics',
    name: 'TV & Electronics',
    description: 'Smart TVs, soundbars & appliances',
    imageUrl: 'https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'appliances',
    name: 'Home Appliances',
    description: 'Fridges, cookers, washers & solar gear',
    imageUrl: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'beauty',
    name: 'Health & Beauty',
    description: 'Skincare, perfumes, grooming & salons',
    imageUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'babies',
    name: 'Babies & Kids',
    description: 'Strollers, cribs, baby wear & toys',
    imageUrl: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'sports',
    name: 'Sports & Fitness',
    description: 'Bicycles, gym weights, boots & outdoor',
    imageUrl: 'https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'agriculture',
    name: 'Agriculture & Food',
    description: 'Farm produce, livestock, seeds & feeds',
    imageUrl: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'construction',
    name: 'Building & Tools',
    description: 'Solar panels, power tools & hardware',
    imageUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'jobs',
    name: 'Jobs & Careers',
    description: 'Full-time, part-time & remote roles',
    imageUrl: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'services',
    name: 'Services & Repairs',
    description: 'Tech repair, plumbing, delivery & more',
    imageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=300&q=80',
  },
];
