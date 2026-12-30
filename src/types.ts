export type CategoryId =
  | 'all'
  | 'phones'
  | 'laptops'
  | 'vehicles'
  | 'motorcycles'
  | 'spareparts'
  | 'furniture'
  | 'property'
  | 'fashion'
  | 'electronics'
  | 'appliances'
  | 'solar'
  | 'beauty'
  | 'babies'
  | 'sports'
  | 'agriculture'
  | 'animals'
  | 'construction'
  | 'books'
  | 'jobs'
  | 'services';

export type District = string;

export type Condition = 'New' | 'Used';

export type PageView =
  | 'home'
  | 'categories'
  | 'saved'
  | 'account'
  | 'product'
  | 'chats'
  | 'sell'
  | 'call'
  | 'report'
  | 'auth'
  | 'admin'
  | 'terms'
  | 'referrals'
  | 'dropship';

export interface Listing {
  id: string;
  title: string;
  category: CategoryId;
  price: number; // in UGX
  district: string; // City / District
  country: string;
  latitude?: number;
  longitude?: number;
  distanceKm?: number;
  condition: Condition;
  imageUrl: string;
  additionalImages?: string[];
  description: string;
  isTopAd?: boolean;
  isNegotiable?: boolean;
  productAge?: string;
  status?: 'active' | 'pending' | 'suspended';
  autoApproveAt?: number;
  createdAt: string;
  sellerLastSeen?: number;
  seller: {
    name: string;
    phone: string;
    whatsapp?: string;
    joinedDate: string;
    isVerified: boolean;
    rating: number;
    responseRate: string;
    experience?: string;
  };
  views: number;
  ownerId?: string | null;
}

export interface FilterState {
  searchQuery: string;
  category: CategoryId;
  country: string; // 'All Countries' (Admin only) or country name e.g. 'Uganda'
  district: District; // 'All Cities' or specific city/district
  condition: 'all' | 'New' | 'Used';
  minPrice: string;
  maxPrice: string;
  sortBy: 'nearby' | 'newest' | 'price_low' | 'price_high';
}

export interface UserProfilePrefs {
  displayName: string;
  phone: string;
  whatsapp?: string;
  country: string;
  district: District;
  experience: string;
}

export interface AdminUser {
  id: string;
  email: string;
  role: 'super_admin' | 'moderator';
  addedBy: string;
  createdAt: number;
}

export interface AdReport {
  id: string;
  listingId: string;
  listingTitle: string;
  reason: string;
  details: string;
  reporterId: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: number;
}

export interface SuspendedSeller {
  id: string;
  sellerName: string;
  sellerPhone?: string;
  ownerId?: string | null;
  reason: string;
  suspendedBy: string;
  createdAt: number;
}

export interface DropshippingApplication {
  id: string; // userUid
  userEmail: string;
  userName: string;
  ninNumber: string;
  idImageUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
}

