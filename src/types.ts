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
  | 'coins'
  | 'dropship'
  | 'rider_signup'
  | 'rider_jobs'
  | 'shops'
  | 'shop_profile'
  | 'shop_create'
  | 'post_request'
  | 'buyer_requests'
  | 'book_ride'
  | 'shelf_sprout'
  | 'support';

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
  avatarUrl?: string;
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

export interface DropshipCampaign {
  id: string;
  agentId: string;
  agentName: string;
  agentPhone?: string;
  listingId: string;
  listingTitle: string;
  listingImage: string;
  category: CategoryId;
  district: string;
  wholesalePrice: number;
  resellPrice: number;
  profitMargin: number;
  clicksCount: number;
  ordersCount: number;
  earnedUgx: number;
  status: 'active' | 'paused';
  createdAt: number;
  updatedAt: number;
}

export type RiderVehicleType = 'Boda Boda' | 'Car' | 'Bicycle' | 'Van';

export type RiderVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface RiderProfile {
  id: string; // userUid
  userId: string;
  fullName: string;
  phoneNumber: string;
  secondaryPhone?: string;
  ninNumber?: string;
  vehicleType: RiderVehicleType;
  plateNumber: string;
  idFrontUrl?: string;
  idBackUrl?: string;
  passportPhotoUrl?: string;
  verificationStatus: RiderVerificationStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: number;
  isAvailable: boolean;
  currentLat?: number;
  currentLng?: number;
  lastGpsAt?: number;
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
  dropshipCampaignId?: string | null;
  dropshipAgentId?: string | null;
  dropshipProfit?: number;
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

export interface CoinWallet {
  userId: string;
  coinsBalance: number;
  totalEarned: number;
  totalReceived: number;
  totalGifted: number;
  sharesCount: number;
  updatedAt: number;
}

export interface CoinTransaction {
  id: string;
  type: 'share_reward' | 'gift';
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  targetType: 'listing' | 'shop' | 'invite' | 'user' | 'social';
  targetId: string;
  targetTitle: string;
  amount: number;
  note?: string;
  claimed: boolean;
  createdAt: number;
}

export type RequestUrgency = 'Needed Today' | 'This Week' | 'Flexible';
export type RequestContactPreference = 'phone_whatsapp' | 'in_app_message';
export type BuyerRequestStatus = 'active' | 'fulfilled' | 'closed';

export interface BuyerRequest {
  id: string;
  title: string;
  category: CategoryId;
  description: string;
  minBudget: number;
  maxBudget: number;
  locationLat: number;
  locationLng: number;
  neighborhood: string;
  urgency: RequestUrgency;
  status: BuyerRequestStatus;
  createdAt: number;
  updatedAt: number;
  buyerId: string;
  buyerName: string;
  contactPreference: RequestContactPreference;
  buyerPhone?: string;
  buyerWhatsapp?: string;
  offersCount: number;
  distanceKm?: number;
}

export interface BuyerRequestOffer {
  id: string;
  requestId: string;
  sellerId: string;
  sellerName: string;
  sellerPhone?: string;
  sellerWhatsapp?: string;
  price: number;
  deliveryFee: number;
  photoUrl?: string;
  note?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface RiderBeacon {
  id: string;
  riderId: string;
  name: string;
  vehicleType: RiderVehicleType;
  plateNumber?: string;
  lat: number;
  lng: number;
  isOnline: boolean;
  updatedAt: number;
}

export type RideStatus =
  | 'searching'
  | 'accepted'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface RideRequest {
  id: string;
  passengerId: string;
  passengerName: string;
  passengerPhone: string;
  vehicleType: RiderVehicleType;
  pickupArea: string;
  pickupLat: number;
  pickupLng: number;
  dropoffArea: string;
  dropoffLat: number;
  dropoffLng: number;
  fareUgx: number;
  distanceKm: number;
  note?: string;
  status: RideStatus;
  driverId?: string | null;
  driverName?: string;
  driverPhone?: string;
  driverPlate?: string;
  driverLat?: number;
  driverLng?: number;
  driverUpdatedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface FcmTokenRecord {
  id: string;
  userId: string;
  token: string;
  platform: 'android' | 'web';
  deviceLabel: string;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export type AppNotificationType = 'order' | 'ride' | 'dropship' | 'rider_kyc' | 'chat' | 'system';

export interface AppNotification {
  id: string;
  userId: string; // recipient UID or 'all'
  title: string;
  body: string;
  type: AppNotificationType;
  read: boolean;
  createdAt: number;
}

export interface HomeBanner {
  id: string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
  linkUrl?: string;
  active: boolean;
  order: number;
  postedBy: string;
  createdAt: number;
  updatedAt: number;
}

export type ShelfBookGenre =
  | 'Novel'
  | 'Romance'
  | 'Thriller'
  | 'Business'
  | 'Self-Help'
  | 'Poetry'
  | 'Education'
  | 'Sci-Fi';

export interface ShelfBook {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  synopsis: string;
  genre: ShelfBookGenre;
  priceUgx: number; // 0 = Free
  coverUrl: string;
  pageCount: number; // 1..4 PDF pages
  readsCount: number;
  salesCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ShelfBookPage {
  id: string;
  authorId: string;
  pageNumber: number; // 1..4
  fileName: string;
  mimeType: string;
  dataUrl: string;
  createdAt: number;
}

export interface ShelfBookMeta {
  pdfUrl?: string;
  pdfName?: string;
  pdfSizeBytes?: number;
  accessMode: 'free' | 'paid';
  paymentPhone?: string;
  paymentInstructions?: string;
}

export interface ShelfCartItem {
  bookId: string;
  title: string;
  authorId: string;
  authorName: string;
  coverUrl: string;
  priceUgx: number;
  approvalStatus?: 'pending' | 'approved' | 'declined';
  paymentRef?: string;
}

export interface ShelfOrder {
  id: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  note?: string;
  items: ShelfCartItem[];
  totalUgx: number;
  status: 'pending' | 'confirmed' | 'delivered';
  createdAt: number;
}
