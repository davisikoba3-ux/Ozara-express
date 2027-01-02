import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Heart,
  MapPin,
  Pencil,
  Phone,
  MessageCircle,
  Share2,
  Star,
  Store,
  Trash2,
  UserCheck,
  UserPlus,
  Package,
  Plus,
  Camera,
  Coins,
  Globe,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  writeBatch,
} from '../firebase';
import { db } from '../firebase';
import { Listing, ShopProfile, ShopReview } from '../types';
import {
  EXTRA_SHOP_COIN_COST,
  getShopDisplayUrl,
  getShopPublicUrl,
  getShopTheme,
} from '../data/shopThemes';
import { SmartImage } from './SmartImage';
import { ProductGrid } from './ProductGrid';
import { GiftCoinsModal } from './GiftCoinsModal';

interface ShopProfileViewProps {
  shop: ShopProfile;
  shopListings: Listing[];
  savedIds: string[];
  currentUserUid: string | null;
  currentUserName: string;
  coinsBalance?: number;
  onBack: () => void;
  onEditShop: () => void;
  onCreateNewShop?: () => void;
  onOpenAuth: () => void;
  onToggleSave: (id: string, e: React.MouseEvent) => void;
  onSelectListing: (listing: Listing) => void;
  onShopUpdated: (updated: ShopProfile) => void;
  onShowToast: (msg: string) => void;
  onOpenSell?: () => void;
  onAwardShareCoins?: (params: {
    targetType: 'listing' | 'shop' | 'invite';
    targetId: string;
    targetTitle: string;
    amount?: number;
  }) => Promise<boolean>;
  onGiftCoins?: (params: {
    recipientId: string;
    recipientName: string;
    targetType: 'listing' | 'shop' | 'user';
    targetId: string;
    targetTitle: string;
    amount: number;
    note?: string;
  }) => Promise<boolean>;
  onOpenCoinsDashboard?: () => void;
}

type ProfileTab = 'products' | 'reviews';

export const ShopProfileView: React.FC<ShopProfileViewProps> = ({
  shop,
  shopListings,
  savedIds,
  currentUserUid,
  currentUserName,
  coinsBalance = 0,
  onBack,
  onEditShop,
  onCreateNewShop,
  onOpenAuth,
  onToggleSave,
  onSelectListing,
  onShopUpdated,
  onShowToast,
  onOpenSell,
  onAwardShareCoins,
  onGiftCoins,
  onOpenCoinsDashboard,
}) => {
  const [copiedShopLink, setCopiedShopLink] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>('products');
  const [isFollowing, setIsFollowing] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [busyFollow, setBusyFollow] = useState(false);
  const [busyLike, setBusyLike] = useState(false);
  const [showGiftModal, setShowGiftModal] = useState(false);

  const [reviews, setReviews] = useState<ShopReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [ratingInput, setRatingInput] = useState<number>(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const theme = getShopTheme(shop.themeColor);
  const isOwner = Boolean(currentUserUid && currentUserUid === shop.ownerId);

  const avgRating = useMemo(() => {
    if (shop.ratingCount <= 0) return 0;
    return shop.ratingSum / shop.ratingCount;
  }, [shop.ratingSum, shop.ratingCount]);

  const myExistingReview = useMemo(() => {
    if (!currentUserUid) return null;
    return reviews.find((r) => r.reviewerId === currentUserUid) || null;
  }, [reviews, currentUserUid]);

  // Check if current signed-in user follows / likes this shop
  useEffect(() => {
    if (!currentUserUid) {
      setIsFollowing(false);
      setIsLiked(false);
      return;
    }
    let active = true;
    Promise.all([
      getDoc(doc(db, 'shops', shop.id, 'followers', currentUserUid)).catch(() => null),
      getDoc(doc(db, 'shops', shop.id, 'likes', currentUserUid)).catch(() => null),
    ]).then(([fSnap, lSnap]) => {
      if (!active) return;
      setIsFollowing(Boolean(fSnap?.exists()));
      setIsLiked(Boolean(lSnap?.exists()));
    });
    return () => {
      active = false;
    };
  }, [shop.id, currentUserUid]);

  // Load shop reviews
  useEffect(() => {
    let active = true;
    setLoadingReviews(true);
    const q = query(
      collection(db, 'shops', shop.id, 'reviews'),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    getDocs(q)
      .then((snap) => {
        if (!active) return;
        const list: ShopReview[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            reviewerId: data.reviewerId || d.id,
            reviewerName: data.reviewerName || 'Customer',
            rating: Number(data.rating) || 5,
            comment: String(data.comment || ''),
            createdAt: Number(data.createdAt) || Date.now(),
            updatedAt: Number(data.updatedAt) || Date.now(),
          });
        });
        setReviews(list);
        const mine = currentUserUid ? list.find((r) => r.reviewerId === currentUserUid) : null;
        if (mine) {
          setRatingInput(mine.rating);
          setCommentInput(mine.comment);
        }
      })
      .catch(() => {
        if (active) setReviews([]);
      })
      .finally(() => {
        if (active) setLoadingReviews(false);
      });
    return () => {
      active = false;
    };
  }, [shop.id, currentUserUid]);

  const handleToggleFollow = async () => {
    if (!currentUserUid) {
      onShowToast('Sign in to follow this shop');
      onOpenAuth();
      return;
    }
    if (busyFollow) return;
    setBusyFollow(true);
    const now = Date.now();
    const shopRef = doc(db, 'shops', shop.id);
    const followRef = doc(db, 'shops', shop.id, 'followers', currentUserUid);
    const nextFollowing = !isFollowing;
    const nextCount = Math.max(0, shop.followersCount + (nextFollowing ? 1 : -1));

    try {
      const batch = writeBatch(db);
      if (nextFollowing) {
        batch.set(followRef, { userId: currentUserUid, createdAt: now });
      } else {
        batch.delete(followRef);
      }
      batch.update(shopRef, { followersCount: nextCount, updatedAt: now });
      await batch.commit();

      setIsFollowing(nextFollowing);
      onShopUpdated({ ...shop, followersCount: nextCount, updatedAt: now });
      onShowToast(nextFollowing ? `Following ${shop.name}` : `Unfollowed ${shop.name}`);
    } catch {
      onShowToast('Could not update follow status. Please try again.');
    } finally {
      setBusyFollow(false);
    }
  };

  const handleToggleLike = async () => {
    if (!currentUserUid) {
      onShowToast('Sign in to like this shop');
      onOpenAuth();
      return;
    }
    if (busyLike) return;
    setBusyLike(true);
    const now = Date.now();
    const shopRef = doc(db, 'shops', shop.id);
    const likeRef = doc(db, 'shops', shop.id, 'likes', currentUserUid);
    const nextLiked = !isLiked;
    const nextCount = Math.max(0, shop.likesCount + (nextLiked ? 1 : -1));

    try {
      const batch = writeBatch(db);
      if (nextLiked) {
        batch.set(likeRef, { userId: currentUserUid, createdAt: now });
      } else {
        batch.delete(likeRef);
      }
      batch.update(shopRef, { likesCount: nextCount, updatedAt: now });
      await batch.commit();

      setIsLiked(nextLiked);
      onShopUpdated({ ...shop, likesCount: nextCount, updatedAt: now });
      onShowToast(nextLiked ? `Liked ${shop.name}` : `Removed like`);
    } catch {
      onShowToast('Could not update like. Please try again.');
    } finally {
      setBusyLike(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserUid) {
      onShowToast('Sign in to leave a review');
      onOpenAuth();
      return;
    }
    if (isOwner) {
      onShowToast('You cannot review your own shop');
      return;
    }
    setSubmittingReview(true);
    const now = Date.now();
    const cleanComment = commentInput.trim().slice(0, 500);
    const shopRef = doc(db, 'shops', shop.id);
    const reviewRef = doc(db, 'shops', shop.id, 'reviews', currentUserUid);
    const reviewerName = (currentUserName || 'Customer').slice(0, 100);

    try {
      const batch = writeBatch(db);
      const isEdit = Boolean(myExistingReview);
      const nextRatingCount = isEdit ? shop.ratingCount : shop.ratingCount + 1;
      const nextRatingSum = isEdit
        ? Math.max(0, shop.ratingSum - (myExistingReview?.rating || 0) + ratingInput)
        : shop.ratingSum + ratingInput;

      const reviewData = {
        reviewerId: currentUserUid,
        reviewerName,
        rating: ratingInput,
        comment: cleanComment,
        createdAt: myExistingReview?.createdAt || now,
        updatedAt: now,
      };
      batch.set(reviewRef, reviewData);
      batch.update(shopRef, {
        ratingSum: nextRatingSum,
        ratingCount: nextRatingCount,
        updatedAt: now,
      });
      await batch.commit();

      const updatedReview: ShopReview = { id: currentUserUid, ...reviewData };
      setReviews((prev) => [updatedReview, ...prev.filter((r) => r.reviewerId !== currentUserUid)]);
      onShopUpdated({
        ...shop,
        ratingSum: nextRatingSum,
        ratingCount: nextRatingCount,
        updatedAt: now,
      });
      onShowToast(isEdit ? 'Review updated' : 'Thank you for your review!');
    } catch {
      onShowToast('Could not post review. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async () => {
    if (!currentUserUid || !myExistingReview) return;
    const now = Date.now();
    const shopRef = doc(db, 'shops', shop.id);
    const reviewRef = doc(db, 'shops', shop.id, 'reviews', currentUserUid);
    const nextRatingCount = Math.max(0, shop.ratingCount - 1);
    const nextRatingSum = Math.max(0, shop.ratingSum - myExistingReview.rating);

    try {
      const batch = writeBatch(db);
      batch.delete(reviewRef);
      batch.update(shopRef, {
        ratingSum: nextRatingSum,
        ratingCount: nextRatingCount,
        updatedAt: now,
      });
      await batch.commit();

      setReviews((prev) => prev.filter((r) => r.reviewerId !== currentUserUid));
      setCommentInput('');
      setRatingInput(5);
      onShopUpdated({
        ...shop,
        ratingSum: nextRatingSum,
        ratingCount: nextRatingCount,
        updatedAt: now,
      });
      onShowToast('Review deleted');
    } catch {
      onShowToast('Could not delete review.');
    }
  };

  const shopWebsiteUrl = useMemo(() => getShopPublicUrl(shop), [shop]);
  const shopDisplayUrl = useMemo(() => getShopDisplayUrl(shop), [shop]);
  const shopShareText = `Visit ${shop.name} on Ozara Express: ${shopWebsiteUrl}`;
  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(shopShareText)}`;

  const copyTextSafe = async (value: string): Promise<boolean> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch {
      // fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  };

  const handleCopyShopLink = async () => {
    const ok = await copyTextSafe(shopWebsiteUrl);
    if (ok) {
      setCopiedShopLink(true);
      setTimeout(() => setCopiedShopLink(false), 2000);
      const awarded = await onAwardShareCoins?.({
        targetType: 'shop',
        targetId: shop.id,
        targetTitle: shop.name,
        amount: 10,
      });
      if (!awarded) {
        onShowToast('Shop website link copied!');
      }
    } else {
      onShowToast('Could not copy link automatically.');
    }
  };

  const handleTikTokShare = async () => {
    await copyTextSafe(shopShareText);
    const awarded = await onAwardShareCoins?.({
      targetType: 'shop',
      targetId: shop.id,
      targetTitle: shop.name,
      amount: 10,
    });
    if (!awarded) {
      onShowToast('Link copied! Paste it in your TikTok bio or video caption.');
    }
  };

  const handleShare = async () => {
    const text = `Check out ${shop.name} (@${shop.handle}) on Ozara Express`;
    if (navigator.share) {
      try {
        await navigator.share({ title: shop.name, text, url: shopWebsiteUrl });
        await onAwardShareCoins?.({
          targetType: 'shop',
          targetId: shop.id,
          targetTitle: shop.name,
          amount: 10,
        });
      } catch {
        // cancelled
      }
    } else {
      await handleCopyShopLink();
    }
  };

  const formatDate = (ts: number) => {
    try {
      return new Date(ts).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 space-y-5 animate-fade-in">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#0F6FFF] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Shops</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#0F6FFF] transition cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={onEditShop}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl ${theme.buttonClass} ${theme.buttonHoverClass} text-white text-xs font-bold transition cursor-pointer`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Shop</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Shop Profile Card */}
      <section className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden shadow-sm">
        {/* Banner */}
        <div className={`relative h-32 sm:h-44 bg-gradient-to-r ${theme.gradientClass} overflow-hidden`}>
          {shop.bannerUrl && (
            <SmartImage
              src={shop.bannerUrl}
              alt={`${shop.name} banner`}
              loading="eager"
              containerClassName="relative w-full h-full overflow-hidden"
              className="w-full h-full object-cover"
            />
          )}
          <span className="absolute top-3.5 left-4 inline-flex items-center gap-1 bg-zinc-950/55 backdrop-blur-xs text-white text-[11px] font-bold px-3 py-1 rounded-full capitalize">
            <Store className="w-3.5 h-3.5" />
            <span>{shop.category}</span>
          </span>
        </div>

        {/* Profile Info */}
        <div className="px-4 sm:px-6 pb-5 sm:pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 relative z-10">
            <div className="flex items-end gap-3.5 sm:gap-4 min-w-0">
              <div className="relative shrink-0">
                <div
                  onClick={() => {
                    if (isOwner) onEditShop();
                  }}
                  className={`w-24 h-24 sm:w-28 sm:h-28 rounded-3xl border-4 border-white dark:border-zinc-900 shadow-lg overflow-hidden shrink-0 bg-gradient-to-br ${theme.gradientClass} text-white flex items-center justify-center font-display font-extrabold text-4xl ${
                    isOwner ? 'cursor-pointer hover:opacity-95 transition' : ''
                  }`}
                  title={isOwner ? 'Tap to change store DP' : shop.name}
                >
                  {shop.avatarUrl ? (
                    <SmartImage
                      src={shop.avatarUrl}
                      alt={shop.name}
                      loading="eager"
                      containerClassName="relative w-full h-full overflow-hidden"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    shop.name.charAt(0).toUpperCase()
                  )}
                </div>
                {isOwner && (
                  <button
                    type="button"
                    onClick={onEditShop}
                    aria-label="Change store DP"
                    className={`absolute -bottom-1 -right-1 w-8 h-8 rounded-xl ${theme.buttonClass} text-white border-2 border-white dark:border-zinc-900 flex items-center justify-center shadow-sm hover:scale-105 transition cursor-pointer`}
                    title="Change store DP"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="min-w-0 pb-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold text-zinc-950 dark:text-white truncate">
                    {shop.name}
                  </h1>
                  {shop.isVerified && (
                    <BadgeCheck className="w-5 h-5 text-[#0F6FFF] shrink-0" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                  <span className={`font-bold ${theme.textClass}`}>@{shop.handle}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {shop.city}, {shop.country}
                  </span>
                </div>
              </div>
            </div>

            {/* Follow + Like Action Buttons (or Owner controls) */}
            {isOwner ? (
              <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                {onOpenSell && (
                  <button
                    type="button"
                    onClick={onOpenSell}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold bg-[#00B53F] hover:bg-[#009b35] text-white shadow-sm transition active:scale-[0.97] cursor-pointer"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Add Product</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onEditShop}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border border-zinc-200 dark:border-zinc-700 hover:border-[#0F6FFF] text-zinc-700 dark:text-zinc-200 transition cursor-pointer bg-white dark:bg-zinc-900"
                >
                  <Pencil className="w-4 h-4" />
                  <span>Edit Store</span>
                </button>
                {onCreateNewShop && (
                  <button
                    type="button"
                    onClick={onCreateNewShop}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold bg-amber-500 hover:bg-amber-600 text-white transition cursor-pointer"
                    title={`Open another shop for ${EXTRA_SHOP_COIN_COST.toLocaleString()} OZC`}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>+ New Shop ({EXTRA_SHOP_COIN_COST.toLocaleString()} OZC)</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleToggleFollow}
                  disabled={busyFollow}
                  className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition active:scale-[0.97] disabled:opacity-60 cursor-pointer ${
                    isFollowing
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-300 dark:border-zinc-700'
                      : `${theme.buttonClass} ${theme.buttonHoverClass} text-white shadow-sm`
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <UserCheck className="w-4 h-4" />
                      <span>Following</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Follow</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleToggleLike}
                  disabled={busyLike}
                  aria-label={isLiked ? 'Unlike shop' : 'Like shop'}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition active:scale-[0.97] disabled:opacity-60 cursor-pointer ${
                    isLiked
                      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-rose-300'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                  <span className="font-mono tabular-nums">{shop.likesCount}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowGiftModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:border-amber-400 transition active:scale-[0.97] cursor-pointer whitespace-nowrap"
                >
                  <Coins className="w-4 h-4 text-amber-500" />
                  <span>Gift Coins</span>
                </button>
              </div>
            )}
          </div>

          {shop.bio && (
            <p className="mt-4 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed max-w-2xl">
              {shop.bio}
            </p>
          )}

          {/* Direct Website Link & WhatsApp / TikTok Share Bar */}
          <div className="mt-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4 text-[#0F6FFF]" />
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  Shop Website Link
                </div>
                <div className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                  {shopDisplayUrl}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyShopLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-[#0F6FFF] transition cursor-pointer"
              >
                {copiedShopLink ? <Check className="w-3.5 h-3.5 text-[#00B53F]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedShopLink ? 'Copied' : 'Copy Link'}</span>
              </button>

              <a
                href={whatsappShareHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  onAwardShareCoins?.({
                    targetType: 'shop',
                    targetId: shop.id,
                    targetTitle: shop.name,
                    amount: 10,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1fb958] text-white text-xs font-bold transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>

              <a
                href="https://www.tiktok.com/"
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleTikTokShare}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 text-white text-xs font-bold transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>TikTok</span>
              </a>
            </div>
          </div>

          {/* Direct Contact Chips (Gated for guests) */}
          {(shop.phone || shop.whatsapp) && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {currentUserUid ? (
                <>
                  {shop.phone && (
                    <a
                      href={`tel:${shop.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold hover:opacity-90 transition"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#00B53F]" />
                      <span>Call Shop</span>
                    </a>
                  )}
                  {(shop.whatsapp || shop.phone) && (
                    <a
                      href={`https://wa.me/${(shop.whatsapp || shop.phone || '').replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-bold hover:bg-zinc-200 dark:hover:bg-zinc-700 transition cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Sign in to contact shop</span>
                </button>
              )}
            </div>
          )}

          {/* 4-Column Shop Metrics */}
          <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800 grid grid-cols-4 gap-2 text-center">
            <div>
              <div className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-zinc-950 dark:text-white">
                {shop.followersCount}
              </div>
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Followers
              </div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-rose-500">
                {shop.likesCount}
              </div>
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Likes
              </div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-amber-500 inline-flex items-center justify-center gap-1">
                <span>{shop.ratingCount > 0 ? avgRating.toFixed(1) : '–'}</span>
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              </div>
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {shop.ratingCount} {shop.ratingCount === 1 ? 'Review' : 'Reviews'}
              </div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-[#00B53F]">
                {shopListings.length}
              </div>
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Products
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Segmented Underline Tabs */}
      <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 px-1">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`pb-3 text-sm font-bold border-b-2 transition inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'products'
                ? `${theme.borderClass} text-zinc-950 dark:text-white`
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Products ({shopListings.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`pb-3 text-sm font-bold border-b-2 transition inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'reviews'
                ? `${theme.borderClass} text-zinc-950 dark:text-white`
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Star className="w-4 h-4" />
            <span>Reviews ({shop.ratingCount})</span>
          </button>
        </div>

        {isOwner && onOpenSell && (
          <button
            type="button"
            onClick={onOpenSell}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 mb-2 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold transition shadow-2xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Upload Product</span>
          </button>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === 'products' ? (
        shopListings.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 p-10 text-center space-y-3">
            <Package className="w-10 h-10 text-emerald-500 mx-auto" />
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              {isOwner ? 'Your store catalogue is empty' : 'No products listed yet'}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
              {isOwner
                ? 'Upload products to your store so buyers visiting your store can browse, order, and message you directly!'
                : 'Follow this shop to check back when new items drop.'}
            </p>
            {isOwner && onOpenSell && (
              <button
                type="button"
                onClick={onOpenSell}
                className="bg-[#00B53F] hover:bg-[#009b35] text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs inline-flex items-center gap-1.5 cursor-pointer mt-2"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Upload First Product</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {isOwner && onOpenSell && (
              <div className="flex sm:hidden justify-end px-1">
                <button
                  type="button"
                  onClick={onOpenSell}
                  className="bg-[#00B53F] hover:bg-[#009b35] text-white font-bold text-xs px-4 py-2 rounded-xl shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Upload Product</span>
                </button>
              </div>
            )}
            <ProductGrid
              listings={shopListings}
              savedIds={savedIds}
              currentUserUid={currentUserUid}
              onToggleSave={onToggleSave}
              onSelectListing={onSelectListing}
            />
          </div>
        )
      ) : (
        <div className="space-y-4">
          {/* Write / Edit Review Box */}
          {!isOwner && (
            <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-3 shadow-xs">
              {currentUserUid ? (
                <form onSubmit={handleSubmitReview} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                      {myExistingReview ? 'Update Your Review' : 'Write a Review'}
                    </h2>
                    {myExistingReview && (
                      <button
                        type="button"
                        onClick={handleDeleteReview}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-500 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>

                  {/* Interactive 1-5 Star Selector */}
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingInput(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-1 transition hover:scale-110 cursor-pointer"
                      >
                        <Star
                          className={`w-7 h-7 ${
                            star <= ratingInput
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-zinc-300 dark:text-zinc-600'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 font-mono text-xs font-bold text-zinc-600 dark:text-zinc-300">
                      {ratingInput} / 5
                    </span>
                  </div>

                  <textarea
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    maxLength={500}
                    rows={3}
                    placeholder="Share your experience with this shop..."
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs sm:text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6FFF]/20 focus:border-[#0F6FFF] transition resize-none"
                  />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className={`${theme.buttonClass} ${theme.buttonHoverClass} text-white px-5 py-2.5 rounded-xl text-xs font-bold transition disabled:opacity-60 cursor-pointer`}
                    >
                      {submittingReview
                        ? 'Posting...'
                        : myExistingReview
                        ? 'Update Review'
                        : 'Post Review'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                      Have you bought from {shop.name}?
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Sign in to rate and review this shop.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className={`${theme.buttonClass} ${theme.buttonHoverClass} text-white px-4 py-2.5 rounded-xl text-xs font-bold shrink-0 transition cursor-pointer`}
                  >
                    Sign in to Review
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Reviews List */}
          {loadingReviews ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl ozara-shimmer shrink-0" />
                    <div className="space-y-1.5 flex-1 max-w-[180px]">
                      <div className="h-3.5 w-3/4 rounded ozara-shimmer" />
                      <div className="h-3 w-1/2 rounded ozara-shimmer" />
                    </div>
                  </div>
                  <div className="h-3.5 w-full rounded ozara-shimmer" />
                </div>
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 p-10 text-center space-y-2">
              <Star className="w-8 h-8 text-amber-400 mx-auto" />
              <p className="text-sm font-bold text-zinc-900 dark:text-white">No reviews yet</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Be the first buyer to share feedback about {shop.name}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-2 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl ${theme.tintBgClass} ${theme.textClass} font-display font-extrabold text-sm flex items-center justify-center shrink-0`}
                      >
                        {rev.reviewerName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                          {rev.reviewerName}
                        </div>
                        <div className="text-[11px] text-zinc-400">{formatDate(rev.updatedAt)}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= rev.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-zinc-300 dark:text-zinc-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {rev.comment && (
                    <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {rev.comment}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <GiftCoinsModal
        isOpen={showGiftModal}
        recipientName={shop.name}
        recipientId={shop.ownerId}
        targetType="shop"
        targetId={shop.id}
        targetTitle={shop.name}
        coinsBalance={coinsBalance}
        currentUserUid={currentUserUid}
        onClose={() => setShowGiftModal(false)}
        onOpenAuth={onOpenAuth}
        onOpenCoinsDashboard={() => onOpenCoinsDashboard?.()}
        onGiftCoins={async (params) => {
          if (!onGiftCoins) return false;
          return onGiftCoins(params);
        }}
      />
    </div>
  );
};
