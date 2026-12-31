import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  MapPin,
  CheckCircle,
  Phone,
  MessageSquare,
  ShieldAlert,
  Bookmark,
  Eye,
  Calendar,
  Star,
  Video,
  Flag,
  Share2,
  Clock,
  Award,
  ChevronLeft,
  ChevronRight,
  Package,
  Bike,
  Lock,
  Store,
  BadgeCheck,
  Gift,
  Plus,
  Sparkles,
  X,
  Check,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Listing, ShopProfile, UserProfilePrefs } from '../types';
import { getShopTheme } from '../data/shopThemes';
import { SmartImage } from './SmartImage';
import { formatUGX } from '../utils/format';
import { formatLastSeen, formatProductSpent } from '../utils/presence';
import { ProductCard } from './ProductCard';
import { CheckoutDeliveryModal } from './CheckoutDeliveryModal';

interface ProductDetailViewProps {
  listing: Listing;
  similarListings: Listing[];
  savedIds: string[];
  currentUserUid?: string | null;
  profilePrefs?: UserProfilePrefs;
  onBack: () => void;
  onOpenAccount?: () => void;
  onOpenAuth?: () => void;
  onOpenSell?: () => void;
  onShowToast?: (msg: string) => void;
  onSelectListing: (listing: Listing) => void;
  onToggleSave: (id: string, e: React.MouseEvent) => void;
  onStartChat: (listing: Listing) => void;
  onStartCall: (listing: Listing) => void;
  onReportListing: (listing: Listing) => void;
  onShareListing: (listing: Listing) => void;
  onOpenShop?: (shop: ShopProfile) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  listing,
  similarListings,
  savedIds,
  currentUserUid,
  profilePrefs,
  onBack,
  onOpenAccount,
  onOpenAuth,
  onOpenSell,
  onShowToast,
  onSelectListing,
  onToggleSave,
  onStartChat,
  onStartCall,
  onReportListing,
  onShareListing,
  onOpenShop,
}) => {
  const images = [listing.imageUrl, ...(listing.additionalImages || [])].filter(Boolean);
  const [activeIdx, setActiveIdx] = useState(0);
  const [showPhone, setShowPhone] = useState(false);
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [sellerShop, setSellerShop] = useState<ShopProfile | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [giftAmount, setGiftAmount] = useState('5000');

  useEffect(() => {
    setActiveIdx(0);
    setShowPhone(false);
  }, [listing.id]);

  useEffect(() => {
    if (!listing.ownerId) {
      setSellerShop(null);
      return;
    }
    let active = true;
    getDoc(doc(db, 'shops', listing.ownerId))
      .then((snap) => {
        if (!active) return;
        if (snap.exists()) {
          const data = snap.data();
          setSellerShop({
            id: snap.id,
            ownerId: data.ownerId || snap.id,
            name: data.name || 'Shop',
            handle: data.handle || 'shop',
            bio: data.bio || '',
            category: data.category || 'general',
            city: data.city || 'Kampala',
            country: data.country || 'Uganda',
            phone: data.phone,
            whatsapp: data.whatsapp,
            avatarUrl: data.avatarUrl,
            bannerUrl: data.bannerUrl,
            themeColor: data.themeColor || 'blue',
            isVerified: Boolean(data.isVerified),
            followersCount: Number(data.followersCount) || 0,
            likesCount: Number(data.likesCount) || 0,
            ratingSum: Number(data.ratingSum) || 0,
            ratingCount: Number(data.ratingCount) || 0,
            createdAt: Number(data.createdAt) || 0,
            updatedAt: Number(data.updatedAt) || 0,
          });
        } else {
          setSellerShop(null);
        }
      })
      .catch(() => {
        if (active) setSellerShop(null);
      });
    return () => {
      active = false;
    };
  }, [listing.ownerId]);

  const isSaved = savedIds.includes(listing.id);
  const isOwnListing = Boolean(currentUserUid && listing.ownerId && listing.ownerId === currentUserUid);
  const activeImage = images[activeIdx] || listing.imageUrl;
  const presence = formatLastSeen(listing.sellerLastSeen, listing.seller.isVerified);
  const spentLabel = formatProductSpent(listing.productAge, listing.condition);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 animate-fade-in">
      {/* Top Breadcrumb / Action Bar */}
      <div className="flex items-center justify-between gap-3 mb-6 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] dark:hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to catalog</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onShareListing(listing)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#00B53F] transition cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>

          <button
            type="button"
            onClick={(e) => onToggleSave(listing.id, e)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
              isSaved
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-[#00B53F] text-[#00B53F] font-semibold'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-[#00B53F]'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#00B53F]' : ''}`} />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => onReportListing(listing)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-amber-600 hover:border-amber-400 transition cursor-pointer"
            title="Report this listing"
          >
            <Flag className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Report</span>
          </button>
        </div>
      </div>

      {/* Main 12-Col Contiguous PDP Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Studio Gallery + Specifications + Safety */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-3 sm:p-4">
            <div className="relative aspect-[4/3] rounded-xl bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <SmartImage
                src={activeImage}
                alt={listing.title}
                loading="eager"
                containerClassName="relative w-full h-full overflow-hidden"
                className="w-full h-full object-cover"
                fallback={
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                    <Package className="w-10 h-10 text-zinc-400 mb-2" />
                    <span className="text-sm font-medium text-zinc-500">{listing.title}</span>
                  </div>
                }
              />

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveIdx((prev) => (prev - 1 + images.length) % images.length);
                    }}
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-zinc-950/65 hover:bg-zinc-950/85 text-white flex items-center justify-center transition cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveIdx((prev) => (prev + 1) % images.length);
                    }}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-zinc-950/65 hover:bg-zinc-950/85 text-white flex items-center justify-center transition cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <span className="font-mono tabular-nums absolute bottom-3 right-3 bg-zinc-950/75 text-white text-xs font-medium px-2.5 py-0.5 rounded-lg">
                    {activeIdx + 1} / {images.length}
                  </span>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pt-3">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActiveIdx(idx);
                    }}
                    className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                      activeIdx === idx
                        ? 'border-[#00B53F]'
                        : 'border-zinc-200 dark:border-zinc-800 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SmartImage
                      src={img}
                      alt={`${listing.title} photo ${idx + 1}`}
                      containerClassName="relative w-full h-full overflow-hidden"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details & Specifications */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 space-y-5">
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
              Specifications & Description
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-5 border-b border-zinc-100 dark:border-zinc-800">
              <div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                  Condition
                </span>
                <span className="text-sm font-semibold text-zinc-950 dark:text-white mt-0.5 block">
                  {listing.condition}
                </span>
              </div>

              <div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                  Time Used / Spent
                </span>
                <span className="text-sm font-semibold text-zinc-950 dark:text-white mt-0.5 block">
                  {spentLabel}
                </span>
              </div>

              <div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                  Posted Date
                </span>
                <span className="text-sm font-semibold text-zinc-950 dark:text-white mt-0.5 block">
                  {listing.createdAt}
                </span>
              </div>

              <div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                  Pricing
                </span>
                <span className="text-sm font-semibold text-[#00B53F] mt-0.5 block">
                  {listing.isNegotiable ? 'Negotiable' : 'Fixed Price'}
                </span>
              </div>
            </div>

            <p className="text-sm sm:text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
              {listing.description}
            </p>
          </div>

          {/* Safe Trading Notice */}
          <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/60 rounded-2xl p-4 sm:p-5 text-xs sm:text-sm text-amber-950 dark:text-amber-200 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">
                Safe Trading Guidelines in {listing.country || 'Your Area'}
              </span>
              <p className="text-xs text-amber-800 dark:text-amber-300/90 leading-relaxed">
                Meet sellers in public locations near {listing.district} and inspect the item carefully before completing payment.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Sticky Contiguous Purchase & Contact Module */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="capitalize font-medium text-[#00B53F]">{listing.category}</span>
              <span aria-hidden="true">·</span>
              <span>{listing.condition}</span>
              {listing.isTopAd && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">Featured</span>
                </>
              )}
            </div>

            <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white leading-snug">
              {listing.title}
            </h1>

            <div className="flex flex-wrap items-baseline gap-3 py-1">
              <span className="font-mono tabular-nums text-3xl sm:text-4xl font-black text-[#00B53F] tracking-tight">
                {formatUGX(listing.price)}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] border border-emerald-200 dark:border-emerald-800/80">
                {listing.isNegotiable ? 'Negotiable Price' : 'Fixed Price'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400 pt-4 border-t border-zinc-100 dark:border-zinc-800">
              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
                <MapPin className="w-3.5 h-3.5 text-[#00B53F]" />
                {listing.district}, {listing.country || 'Uganda'}
                {typeof listing.distanceKm === 'number' && (
                  <span className="text-[#00B53F] font-semibold">
                    · {listing.distanceKm < 15 ? 'Nearby' : `${listing.distanceKm} km`}
                  </span>
                )}
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Eye className="w-3.5 h-3.5" />
                {listing.views} views
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {listing.createdAt}
              </span>
            </div>

            {/* NatBuy Inspired Seller & Store Module */}
            <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-3.5">
              {/* Header: Avatar with Red '+' badge + Store name + stats + VISIT STORE pill */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <div className="w-14 h-14 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 font-display font-bold flex items-center justify-center text-xl overflow-hidden border-2 border-zinc-200 dark:border-zinc-700">
                      {sellerShop?.avatarUrl ? (
                        <img src={sellerShop.avatarUrl} alt={sellerShop.name} className="w-full h-full object-cover" />
                      ) : (
                        (sellerShop?.name || listing.seller.name).charAt(0).toUpperCase()
                      )}
                    </div>
                    <span
                      className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#EF4444] text-white flex items-center justify-center font-bold text-xs ring-2 ring-white dark:ring-zinc-900"
                      title="Follow seller"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </div>

                  <div className="min-w-0">
                    <h2 className="font-display text-base font-extrabold text-zinc-950 dark:text-white uppercase tracking-tight truncate">
                      {sellerShop?.name || listing.seller.name}
                    </h2>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>{sellerShop ? `${sellerShop.likesCount} Likes` : `${listing.views} Views`}</span>
                        <span aria-hidden="true">·</span>
                        <span>Joined 2026</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300">Package: SILVER</span>
                      </div>
                      <div className="flex items-center gap-1 text-[#00B53F] font-semibold">
                        <CheckCircle className="w-3.5 h-3.5 fill-[#00B53F] text-white" />
                        <span>Verified Seller</span>
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (sellerShop && onOpenShop) {
                      onOpenShop(sellerShop);
                    } else {
                      onShowToast?.(`Viewing ${listing.seller.name}'s products`);
                    }
                  }}
                  className="bg-zinc-700 hover:bg-zinc-800 text-white px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition active:scale-[0.98] cursor-pointer"
                >
                  VISIT STORE
                </button>
              </div>

              {/* Sub-strip: Latest Seller Reviews + See all */}
              <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between text-xs">
                <span className="text-zinc-700 dark:text-zinc-300 font-medium truncate">
                  Latest Seller Reviews ({sellerShop?.ratingCount ? `${sellerShop.ratingCount} reviews` : 'No reviews yet'})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (sellerShop && onOpenShop) {
                      onOpenShop(sellerShop);
                    } else {
                      onShowToast?.('Seller rating 5.0 ★ (Verified)');
                    }
                  }}
                  className="text-xs font-semibold text-[#0F6FFF] hover:underline shrink-0 ml-2 cursor-pointer"
                >
                  See all →
                </button>
              </div>

              {/* Action row: Gift Seller 🎁 and Follow Seller buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowGiftModal(true)}
                  className="bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:border-pink-300 shadow-xs hover:shadow-sm py-2.5 px-3 rounded-xl text-xs font-bold text-zinc-900 dark:text-white flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
                >
                  <span>Gift Seller!</span>
                  <span>🎁</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsFollowing((v) => {
                      const next = !v;
                      onShowToast?.(next ? `Following ${listing.seller.name}` : `Unfollowed`);
                      return next;
                    });
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 ${
                    isFollowing
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-[#00B53F] text-[#00B53F]'
                      : 'bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white hover:border-[#00B53F]'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Following</span>
                    </>
                  ) : (
                    <span>Follow Seller</span>
                  )}
                </button>
              </div>

              {/* Full-width GET SELLER CATALOGUE button */}
              <button
                type="button"
                onClick={() => {
                  if (sellerShop && onOpenShop) {
                    onOpenShop(sellerShop);
                  } else {
                    onShowToast?.(`Catalog for ${listing.seller.name}`);
                  }
                }}
                className="w-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-900 dark:hover:bg-zinc-100 font-extrabold text-xs sm:text-sm py-3.5 rounded-xl uppercase tracking-wider shadow-sm transition active:scale-[0.99] cursor-pointer"
              >
                GET SELLER CATALOGUE
              </button>

              {/* Promo Banner: Have a product like this? Sell it Now! */}
              <div
                onClick={() => onOpenSell?.()}
                className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-amber-50/60 dark:from-zinc-950 dark:to-zinc-900 border border-emerald-200/60 dark:border-zinc-800 flex items-center justify-between gap-3 cursor-pointer hover:shadow-xs transition group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#00B53F] text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                    <Sparkles className="w-5 h-5 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      Have a product or service like this?
                    </p>
                    <p className="font-display text-sm font-extrabold text-zinc-950 dark:text-white group-hover:text-[#00B53F] transition-colors">
                      Sell it Now! →
                    </p>
                  </div>
                </div>
              </div>

              {/* Contact / Owner Guard */}
              {isOwnListing ? (
                <div className="bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 text-center space-y-2">
                  <p className="text-xs font-semibold text-zinc-950 dark:text-white">
                    You listed this item
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Buyers can message or call you from this page. Self-contact is disabled.
                  </p>
                  {onOpenAccount && (
                    <button
                      type="button"
                      onClick={onOpenAccount}
                      className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
                    >
                      Manage My Listings
                    </button>
                  )}
                </div>
              ) : !currentUserUid ? (
                <div className="bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3 text-center">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center mx-auto">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-zinc-950 dark:text-white">
                      Sign in to contact seller
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Call, message, save ads, or order delivery.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-3 px-4 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer"
                  >
                    Sign in / Create Account
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Pick & Call Owner Phone Numbers */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-500 dark:text-zinc-400">
                        Direct seller phone
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(listing.seller.phone);
                          setShowPhone(true);
                          setTimeout(() => setShowPhone(false), 2000);
                        }}
                        className="font-semibold text-[#00B53F] hover:underline cursor-pointer"
                      >
                        {showPhone ? 'Copied!' : 'Copy number'}
                      </button>
                    </div>

                    <a
                      href={`tel:${listing.seller.phone.replace(/\s+/g, '')}`}
                      className="w-full bg-zinc-950 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-100 text-white dark:text-zinc-950 py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-between transition"
                    >
                      <span className="flex items-center gap-2 font-mono tabular-nums">
                        <Phone className="w-4 h-4 text-[#00B53F] shrink-0" />
                        <span>{listing.seller.phone}</span>
                      </span>
                      <span className="text-xs font-semibold text-[#00B53F]">Call Now</span>
                    </a>

                    {listing.seller.whatsapp &&
                      listing.seller.whatsapp.replace(/\s+/g, '') !==
                        listing.seller.phone.replace(/\s+/g, '') && (
                        <a
                          href={`tel:${listing.seller.whatsapp.replace(/\s+/g, '')}`}
                          className="w-full bg-zinc-50 dark:bg-zinc-950 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-2.5 px-4 rounded-xl font-medium text-xs flex items-center justify-between transition"
                        >
                          <span className="flex items-center gap-2 font-mono tabular-nums">
                            <Phone className="w-3.5 h-3.5 text-[#00B53F] shrink-0" />
                            <span>Alt / WhatsApp: {listing.seller.whatsapp}</span>
                          </span>
                          <span className="text-xs font-semibold text-[#00B53F]">Call</span>
                        </a>
                      )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onStartChat(listing)}
                      className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-3 px-3 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Message Seller</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartCall(listing)}
                      className="bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white py-3 px-3 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Video className="w-4 h-4 text-[#00B53F]" />
                      <span>Online Call</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowDeliveryModal(true)}
                    className="w-full py-3 px-4 rounded-xl border border-[#00B53F] bg-emerald-50/60 dark:bg-emerald-950/30 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-zinc-950 dark:text-white font-semibold text-xs sm:text-sm flex items-center justify-between gap-2 transition cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Bike className="w-4 h-4 text-[#00B53F] shrink-0" />
                      <span>Request Ozara Rider Delivery</span>
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#00B53F]">
                      From UGX 5,000
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onReportListing(listing)}
                    className="w-full pt-2 text-xs text-zinc-500 dark:text-zinc-400 hover:text-amber-600 dark:hover:text-amber-400 flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Report a problem with this listing</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Similar Ads Section */}
      {similarListings.length > 0 && (
        <section className="mt-12 pt-8 border-t border-zinc-200 dark:border-zinc-800">
          <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white mb-5">
            Similar Listings Nearby
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {similarListings.map((item) => (
              <ProductCard
                key={item.id}
                listing={item}
                isSaved={savedIds.includes(item.id)}
                isOwnListing={Boolean(currentUserUid && item.ownerId && item.ownerId === currentUserUid)}
                onToggleSave={onToggleSave}
                onSelectListing={onSelectListing}
              />
            ))}
          </div>
        </section>
      )}

      {showDeliveryModal && (
        <CheckoutDeliveryModal
          listing={listing}
          userUid={currentUserUid || null}
          profilePrefs={
            profilePrefs || {
              displayName: '',
              phone: '',
              country: listing.country || 'Uganda',
              district: listing.district || 'Kampala',
              experience: '',
            }
          }
          onClose={() => setShowDeliveryModal(false)}
          onOpenAuth={() => {
            setShowDeliveryModal(false);
            onOpenAuth?.();
          }}
          onShowToast={(msg) => onShowToast?.(msg)}
        />
      )}

      {/* NatBuy Inspired Gift Seller Modal */}
      {showGiftModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowGiftModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-3xl max-w-sm w-full p-6 space-y-4 border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">🎁</span>
                <div>
                  <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                    Gift {listing.seller.name}
                  </h3>
                  <p className="text-xs text-zinc-500">Show appreciation to this seller</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGiftModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Select gift amount (UGX)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['2000', '5000', '10000'].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setGiftAmount(amt)}
                    className={`py-2 px-2 rounded-xl text-xs font-mono font-bold border transition cursor-pointer ${
                      giftAmount === amt
                        ? 'border-[#00B53F] bg-emerald-50 dark:bg-emerald-950/50 text-[#00B53F]'
                        : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
                    }`}
                  >
                    UGX {Number(amt).toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowGiftModal(false);
                onShowToast?.(`Gift of UGX ${Number(giftAmount).toLocaleString()} sent to ${listing.seller.name}! 🎉`);
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:opacity-95 text-white font-bold text-xs shadow-md shadow-rose-500/25 transition cursor-pointer"
            >
              Send Gift 🎁
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
