import React, { useState } from 'react';
import { Bookmark, MapPin, Phone, Package } from 'lucide-react';
import { Listing } from '../types';
import { formatUGX } from '../utils/format';
import { formatLastSeen, formatProductSpent } from '../utils/presence';

interface ProductCardProps {
  listing: Listing;
  isSaved: boolean;
  isOwnListing?: boolean;
  onToggleSave: (id: string, e: React.MouseEvent) => void;
  onSelectListing: (listing: Listing) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  listing,
  isSaved,
  isOwnListing = false,
  onToggleSave,
  onSelectListing,
}) => {
  const [imgError, setImgError] = useState(false);

  const spentText = formatProductSpent(listing.productAge, listing.condition);
  const presence = formatLastSeen(listing.sellerLastSeen, listing.seller.isVerified);

  const locationText =
    listing.distanceKm !== undefined && listing.distanceKm <= 150
      ? listing.distanceKm <= 5
        ? `${listing.district} · Nearby`
        : `${listing.district} · ${listing.distanceKm} km`
      : listing.country && listing.country !== 'Uganda'
      ? `${listing.district}, ${listing.country}`
      : listing.district;

  return (
    <article
      onClick={() => onSelectListing(listing)}
      className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden hover:-translate-y-0.5 hover:shadow-lg hover:shadow-zinc-950/5 dark:hover:shadow-black/30 transition-all duration-200 flex flex-col cursor-pointer group"
    >
      {/* 4:3 Studio Product Photography Container */}
      <div className="relative aspect-[4/3] w-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
        {!imgError && listing.imageUrl ? (
          <img
            src={listing.imageUrl}
            alt={listing.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-zinc-100 to-zinc-200 dark:from-zinc-800 dark:to-zinc-900">
            <Package className="w-7 h-7 text-zinc-400 mb-1.5" />
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 line-clamp-2">
              {listing.title}
            </span>
          </div>
        )}

        {listing.isTopAd && (
          <span className="absolute top-2.5 left-2.5 bg-zinc-950/80 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded-md tracking-tight">
            Featured
          </span>
        )}

        <button
          type="button"
          onClick={(e) => onToggleSave(listing.id, e)}
          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition ${
            isSaved
              ? 'bg-[#00B53F] text-white shadow-xs'
              : 'bg-white/90 dark:bg-zinc-950/80 backdrop-blur-xs text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] hover:bg-white dark:hover:bg-zinc-900'
          }`}
          aria-label="Save listing"
        >
          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-white text-white' : ''}`} />
        </button>
      </div>

      {/* Clean Unboxed Card Body */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 mb-1 truncate">
            <span className="capitalize font-medium">{listing.category}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{spentText}</span>
          </div>

          <h3 className="font-display text-sm sm:text-[15px] font-semibold text-zinc-950 dark:text-zinc-50 line-clamp-2 min-h-[2.4rem] group-hover:text-[#00B53F] transition-colors leading-snug">
            <a
              href={`/?ad=${encodeURIComponent(listing.id)}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSelectListing(listing);
              }}
              className="focus:outline-none"
            >
              {listing.title}
            </a>
          </h3>
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#00B53F] tracking-tight truncate">
              {formatUGX(listing.price)}
            </span>
            {listing.isNegotiable && (
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500 shrink-0">
                Negotiable
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-500 dark:text-zinc-400">
            <span className="truncate">{listing.createdAt || 'Recently'}</span>
            <span className="inline-flex items-center gap-1 shrink-0 font-medium">
              {presence.isOnline && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#00B53F] shrink-0" aria-hidden="true" />
              )}
              <span className={presence.isOnline ? 'text-[#00B53F]' : ''}>{presence.label}</span>
            </span>
          </div>

          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400 min-w-0">
              <MapPin className="w-3 h-3 text-[#00B53F] shrink-0" />
              <span className="truncate">{locationText}</span>
            </div>

            {!isOwnListing && listing.seller.phone && (
              <a
                href={`tel:${listing.seller.phone.replace(/\s+/g, '')}`}
                onClick={(e) => e.stopPropagation()}
                title={`Call ${listing.seller.phone}`}
                aria-label={`Call ${listing.seller.name}`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] dark:hover:text-[#00B53F] px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition shrink-0"
              >
                <Phone className="w-3 h-3 text-[#00B53F]" />
                <span>Call</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
