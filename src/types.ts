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
  | 'dropship'
  | 'rider_signup'
  | 'rider_jobs'
  | 'shops'
  | 'shop_profile'
  | 'shop_create';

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

export type RiderVehicleType = 'Boda Boda' | 'Car' | 'Bicycle' | 'Van';

export interface RiderProfile {
  id: string; // userUid
  userId: string;
  fullName: string;
  phoneNumber: string;
  vehicleType: RiderVehicleType;
  plateNumber: string;
  isAvailable: boolean;
  currentLat?: number;
  currentLng?: number;
  completedDeliveries: number;
  totalEarned: number; // in UGX
  createdAt: number;
  updatedAt: number;
}

export type DeliveryStatus =
  | 'waiting_for_rider'
  | 'accepted'
  | 'picked_up'
  | 'delivered'
  | 'cancelled';

export interface DeliveryOrder {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  listingImage: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  sellerName: string;
  sellerPhone: string;
  sellerOwnerId?: string | null;
  deliveryOption: 'ozara_rider';
  pickupArea: string;
  pickupLat: number;
  pickupLng: number;
  dropoffArea: string;
  dropoffLat: number;
  dropoffLng: number;
  deliveryFee: number; // in UGX (5,000 UGX base)
  distanceKm: number;
  totalAmount: number;
  deliveryStatus: DeliveryStatus;
  riderId?: string | null;
  riderName?: string;
  riderPhone?: string;
  riderLat?: number;
  riderLng?: number;
  riderUpdatedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type ShopThemeColor = 'emerald' | 'blue' | 'violet' | 'amber' | 'coral' | 'slate';

export interface ShopProfile {
  id: string; // ownerId
  ownerId: string;
  name: string;
  handle: string;
  bio: string;
  category: CategoryId | 'general';
  city: string;
  country: string;
  phone?: string;
  whatsapp?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  themeColor: ShopThemeColor;
  isVerified: boolean;
  followersCount: number;
  likesCount: number;
  ratingSum: number;
  ratingCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ShopReview {
  id: string; // reviewerId
  reviewerId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: number;
  updatedAt: number;
}
