import React from 'react';
import { Bookmark, Plane, Zap } from 'lucide-react';
import { Listing } from '../types';
import { CurrencyCode, formatPrice, getShippingInfo } from '../utils/shipping';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  listing: Listing;
  isSaved: boolean;
  isOwnListing?: boolean;
  currency?: CurrencyCode;
  onToggleSave: (id: string, e: React.MouseEvent) => void;
  onSelectListing: (listing: Listing) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  listing,
  isSaved,
  currency = 'UGX',
  onToggleSave,
  onSelectListing,
}) => {
  const shipping = getShippingInfo(listing.country, listing.category);

  return (
    <article
      onClick={() => onSelectListing(listing)}
      className="bg-white dark:bg-zinc-900 rounded-2xl p-2.5 sm:p-3 border border-zinc-200/80 dark:border-zinc-800 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col cursor-pointer group"
    >
      {/* Clean Rounded Photo with Shimmer Loader & Origin Flag Overlay */}
      <div className="relative aspect-square w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
        <SmartImage
          src={listing.imageUrl}
          alt={listing.title}
          containerClassName="relative w-full h-full overflow-hidden"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />

        {/* Seller Country Origin Badge on Photo */}
        <span
          className={`absolute top-2 left-2 inline-flex items-center gap-1 backdrop-blur-xs text-white text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full max-w-[74%] shadow-xs ${
            shipping.isLocal ? 'bg-zinc-950/75' : 'bg-[#0F6FFF]/95'
          }`}
          title={
            shipping.isLocal
              ? `${shipping.originLabel} · ${listing.district}`
              : `${shipping.originLabel} · ${shipping.badgeLabel}`
          }
        >
          <span className="leading-none shrink-0" aria-hidden="true">
            {shipping.flag}
          </span>
          <span className="truncate">
            {shipping.isLocal && listing.district
              ? `${shipping.countryLabel} · ${listing.district}`
              : shipping.countryLabel}
          </span>
        </span>

        <button
          type="button"
          onClick={(e) => onToggleSave(listing.id, e)}
          className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer ${
            isSaved
              ? 'bg-[#00B53F] text-white'
              : 'bg-white/90 dark:bg-zinc-950/75 backdrop-blur-xs text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F]'
          }`}
          aria-label="Save"
        >
          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-white text-white' : ''}`} />
        </button>
      </div>

      {/* Body: Title + Bold Money Display + Delivery Badge */}
      <div className="pt-2.5 px-0.5 flex flex-col justify-between flex-1 gap-1.5">
        <h3 className="font-display text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200 line-clamp-2 leading-snug group-hover:text-[#00B53F] transition-colors">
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

        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-baseline justify-between gap-1">
            <span className="font-mono tabular-nums text-sm sm:text-lg font-black text-[#00B53F] tracking-tight truncate">
              {formatPrice(listing.price, currency)}
            </span>
            {listing.isNegotiable && (
              <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded shrink-0">
                Neg.
              </span>
            )}
          </div>

          {shipping.isLocal ? (
            <div
              className="inline-flex items-center gap-1 max-w-full px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-900/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold"
              title="Ozara Ride (Same-Day Local Delivery)"
            >
              <Zap className="w-2.5 h-2.5 shrink-0 fill-current" />
              <span className="truncate">Ozara Ride · Same-Day</span>
            </div>
          ) : (
            <div
              className="inline-flex items-center gap-1 max-w-full px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-900/70 text-blue-700 dark:text-blue-300 text-[10px] font-bold"
              title={`${shipping.badgeLabel} (${shipping.etaLabel})`}
            >
              <Plane className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">Global + Ride · {shipping.etaShort}</span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
