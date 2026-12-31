import React from 'react';
import { Bookmark, MapPin } from 'lucide-react';
import { Listing } from '../types';
import { formatUGX } from '../utils/format';
import { SmartImage } from './SmartImage';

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
  onToggleSave,
  onSelectListing,
}) => {
  return (
    <article
      onClick={() => onSelectListing(listing)}
      className="bg-white dark:bg-zinc-900 rounded-2xl p-2.5 sm:p-3 border border-zinc-200/80 dark:border-zinc-800 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col cursor-pointer group"
    >
      {/* Clean Rounded Photo with Shimmer Loader & Location Overlay */}
      <div className="relative aspect-square w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
        <SmartImage
          src={listing.imageUrl}
          alt={listing.title}
          containerClassName="relative w-full h-full overflow-hidden"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />

        {/* Vibrant Location Tag on Photo */}
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 bg-[#0F6FFF]/90 backdrop-blur-xs text-white text-[11px] font-semibold px-2 py-0.5 rounded-full max-w-[75%] shadow-xs">
          <MapPin className="w-3 h-3 text-white shrink-0" />
          <span className="truncate">{listing.district}</span>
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

      {/* Body: Title + Bold Money Display */}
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

        <div className="flex items-baseline justify-between gap-1 pt-0.5">
          <span className="font-mono tabular-nums text-base sm:text-lg font-black text-[#00B53F] tracking-tight">
            {formatUGX(listing.price)}
          </span>
          {listing.isNegotiable && (
            <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">
              Neg.
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
