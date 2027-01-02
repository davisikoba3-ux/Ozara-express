import React, { useMemo, useState } from 'react';
import {
  Search,
  Store,
  Plus,
  Users,
  Heart,
  Star,
  MapPin,
  BadgeCheck,
  ArrowLeft,
  X,
  Coins,
  Globe,
} from 'lucide-react';
import { Listing, ShopProfile } from '../types';
import { CATEGORY_LIST } from '../data/categories';
import { EXTRA_SHOP_COIN_COST, getShopDisplayUrl, getShopTheme } from '../data/shopThemes';
import { SmartImage } from './SmartImage';

interface ShopsDirectoryViewProps {
  shops: ShopProfile[];
  listings: Listing[];
  isLoading: boolean;
  currentUserUid: string | null;
  myShop: ShopProfile | null;
  myShops?: ShopProfile[];
  onBack: () => void;
  onSelectShop: (shop: ShopProfile) => void;
  onCreateOrEditShop: () => void;
  onCreateNewShop?: () => void;
}

type SortMode = 'popular' | 'rated' | 'newest';

export const ShopsDirectoryView: React.FC<ShopsDirectoryViewProps> = ({
  shops,
  listings,
  isLoading,
  myShop,
  myShops = [],
  onBack,
  onSelectShop,
  onCreateOrEditShop,
  onCreateNewShop,
}) => {
  const ownedShops = myShops.length > 0 ? myShops : myShop ? [myShop] : [];
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortMode>('popular');

  const productCountByOwner = useMemo(() => {
    const map = new Map<string, number>();
    listings.forEach((l) => {
      if (l.ownerId) {
        map.set(l.ownerId, (map.get(l.ownerId) || 0) + 1);
      }
    });
    return map;
  }, [listings]);

  const filteredShops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shops
      .filter((shop) => {
        if (selectedCategory !== 'all' && shop.category !== selectedCategory) {
          return false;
        }
        if (q) {
          const hay = `${shop.name} ${shop.handle} ${shop.city} ${shop.country} ${shop.category} ${shop.bio}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rated') {
          const avgA = a.ratingCount > 0 ? a.ratingSum / a.ratingCount : 0;
          const avgB = b.ratingCount > 0 ? b.ratingSum / b.ratingCount : 0;
          if (avgB !== avgA) return avgB - avgA;
          return b.ratingCount - a.ratingCount;
        }
        if (sortBy === 'newest') {
          return b.createdAt - a.createdAt;
        }
        // popular: followers + likes
        return (b.followersCount + b.likesCount) - (a.followersCount + a.likesCount);
      });
  }, [shops, searchQuery, selectedCategory, sortBy]);

  const categoryChoices = useMemo(() => {
    const base = [{ id: 'all', name: 'All' }, { id: 'general', name: 'General' }];
    return [...base, ...CATEGORY_LIST.slice(0, 10).map((c) => ({ id: c.id, name: c.name }))];
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 space-y-5 animate-fade-in">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#0F6FFF] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {!isLoading && (
          <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            {filteredShops.length} {filteredShops.length === 1 ? 'shop' : 'shops'}
          </span>
        )}
      </div>

      {/* Clean Compact Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="space-y-0.5 min-w-0">
          <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white tracking-tight">
            Trusted Shops
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            First shop is free with your own ozaraexpress.online/yourshop link. Extra shops cost {EXTRA_SHOP_COIN_COST.toLocaleString()} OZC.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
          {ownedShops.length > 0 && onCreateNewShop && (
            <button
              type="button"
              onClick={onCreateNewShop}
              className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition active:scale-[0.98] cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>New Shop ({EXTRA_SHOP_COIN_COST.toLocaleString()} OZC)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCreateOrEditShop}
            className="inline-flex items-center gap-1.5 bg-[#0F6FFF] hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition active:scale-[0.98] cursor-pointer"
          >
            <Store className="w-4 h-4" />
            <span>{ownedShops.length > 1 ? 'My Shops' : myShop ? 'Manage My Shop' : 'Open Free Shop'}</span>
          </button>
        </div>
      </section>

      {/* Your Shops Strip */}
      {ownedShops.length > 0 && (
        <section className="bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-900/60 rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-zinc-900 dark:text-white inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#0F6FFF]" />
              <span>Your Shop{ownedShops.length > 1 ? `s (${ownedShops.length})` : ''}</span>
            </span>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Products also appear on Home
            </span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-0.5 scrollbar-none">
            {ownedShops.map((owned) => {
              const t = getShopTheme(owned.themeColor);
              return (
                <button
                  key={owned.id}
                  type="button"
                  onClick={() => onSelectShop(owned)}
                  className="shrink-0 flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 hover:border-[#0F6FFF] transition text-left cursor-pointer"
                >
                  <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${t.gradientClass} text-white flex items-center justify-center font-bold text-xs overflow-hidden shrink-0`}>
                    {owned.avatarUrl ? (
                      <SmartImage src={owned.avatarUrl} alt={owned.name} containerClassName="relative w-full h-full" className="w-full h-full object-cover" />
                    ) : (
                      owned.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-950 dark:text-white truncate max-w-[140px]">
                      {owned.name}
                    </div>
                    <div className="text-[10px] font-medium text-[#0F6FFF] truncate max-w-[165px]">
                      {getShopDisplayUrl(owned)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search + Sort Toolbar */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-3 sm:p-4 space-y-3 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 flex items-center bg-zinc-100/90 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl focus-within:border-[#0F6FFF] focus-within:ring-2 focus-within:ring-[#0F6FFF]/15 transition">
            <Search className="w-4 h-4 text-[#0F6FFF] ml-3 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search shops by name, @handle, city..."
              className="w-full px-2.5 py-2.5 bg-transparent text-xs sm:text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-1 rounded-xl shrink-0">
            {(
              [
                { id: 'popular', label: 'Popular' },
                { id: 'rated', label: 'Top Rated' },
                { id: 'newest', label: 'Newest' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  sortBy === opt.id
                    ? 'bg-[#0F6FFF] text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none">
          {categoryChoices.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border transition cursor-pointer ${
                  active
                    ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 border-zinc-950 dark:border-white'
                    : 'bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-[#0F6FFF]'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter Tabs rendered above */}

      {/* Shop Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5" aria-busy="true" aria-label="Loading shops">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden"
            >
              <div className="h-20 ozara-shimmer" />
              <div className="px-4 pb-4 space-y-3">
                <div className="-mt-8 flex items-end justify-between">
                  <div className="w-16 h-16 rounded-2xl border-4 border-white dark:border-zinc-900 ozara-shimmer" />
                  <div className="w-14 h-6 rounded-full ozara-shimmer" />
                </div>
                <div className="space-y-2">
                  <div className="h-4 w-2/3 rounded-md ozara-shimmer" />
                  <div className="h-3 w-1/2 rounded-md ozara-shimmer" />
                </div>
                <div className="h-8 w-full rounded-lg ozara-shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredShops.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 p-10 text-center space-y-3 max-w-md mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#0F6FFF] flex items-center justify-center mx-auto">
            <Store className="w-7 h-7" />
          </div>
          <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
            {shops.length === 0 ? 'Be the first shop on Ozara' : 'No matching shops'}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {shops.length === 0
              ? 'Create your shop profile with a custom color, DP, and start collecting followers and reviews.'
              : 'Try searching a different shop name or category.'}
          </p>
          <button
            type="button"
            onClick={shops.length === 0 ? onCreateOrEditShop : () => {
              setSearchQuery('');
              setSelectedCategory('all');
            }}
            className="inline-flex items-center gap-1.5 bg-[#0F6FFF] hover:bg-[#005ae6] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            {shops.length === 0 ? (
              <>
                <Plus className="w-4 h-4" />
                <span>Create Your Shop</span>
              </>
            ) : (
              <span>Reset Search</span>
            )}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredShops.map((shop) => {
            const theme = getShopTheme(shop.themeColor);
            const avgRating =
              shop.ratingCount > 0 ? (shop.ratingSum / shop.ratingCount).toFixed(1) : 'New';
            const productCount = productCountByOwner.get(shop.ownerId) || 0;

            return (
              <article
                key={shop.id}
                onClick={() => onSelectShop(shop)}
                className="group bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden shadow-xs hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col"
              >
                {/* Colored Banner Strip */}
                <div className={`relative h-20 bg-gradient-to-r ${theme.gradientClass} overflow-hidden`}>
                  {shop.bannerUrl && (
                    <SmartImage
                      src={shop.bannerUrl}
                      alt={shop.name}
                      containerClassName="relative w-full h-full overflow-hidden"
                      className="w-full h-full object-cover opacity-90"
                    />
                  )}
                  <span className="absolute top-2.5 right-2.5 bg-zinc-950/55 backdrop-blur-xs text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full capitalize">
                    {shop.category}
                  </span>
                </div>

                {/* Shop Identity */}
                <div className="px-4 pb-4 flex-1 flex flex-col">
                  <div className="flex items-end justify-between gap-2 -mt-8 mb-2.5 relative z-10">
                    <div
                      className={`w-16 h-16 rounded-2xl border-4 border-white dark:border-zinc-900 shadow-sm overflow-hidden shrink-0 bg-gradient-to-br ${theme.gradientClass} text-white flex items-center justify-center font-display font-extrabold text-2xl`}
                    >
                      {shop.avatarUrl ? (
                        <SmartImage
                          src={shop.avatarUrl}
                          alt={shop.name}
                          containerClassName="relative w-full h-full overflow-hidden"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        shop.name.charAt(0).toUpperCase()
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full ${theme.tintBgClass} ${theme.textClass}`}
                    >
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{avgRating}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <h2 className="font-display text-base font-extrabold text-zinc-950 dark:text-white truncate group-hover:text-[#0F6FFF] transition-colors">
                      {shop.name}
                    </h2>
                    {shop.isVerified && (
                      <BadgeCheck className="w-4 h-4 text-[#0F6FFF] shrink-0" />
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                    <span className="truncate font-medium">@{shop.handle}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {shop.city}
                    </span>
                  </div>

                  {shop.bio && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2 mt-2 leading-relaxed">
                      {shop.bio}
                    </p>
                  )}

                  {/* Stats Footer */}
                  <div className="mt-auto pt-3.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mt-3.5">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#0F6FFF]" />
                      <span className="font-mono tabular-nums">{shop.followersCount}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 text-rose-500" />
                      <span className="font-mono tabular-nums">{shop.likesCount}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[#00B53F]">
                      {productCount} {productCount === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
