import React from 'react';
import { Listing } from '../types';
import { CurrencyCode } from '../utils/shipping';
import { ProductCard } from './ProductCard';
import { ShoppingBag } from 'lucide-react';

interface ProductGridProps {
  listings: Listing[];
  savedIds: string[];
  currentUserUid?: string | null;
  isLoading?: boolean;
  currency?: CurrencyCode;
  onToggleSave: (id: string, e: React.MouseEvent) => void;
  onSelectListing: (listing: Listing) => void;
  onResetFilters?: () => void;
  columnsClassName?: string;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  listings,
  savedIds,
  currentUserUid,
  isLoading = false,
  currency = 'UGX',
  onToggleSave,
  onSelectListing,
  onResetFilters,
  columnsClassName = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4',
}) => {
  if (isLoading) {
    return (
      <div className={`grid ${columnsClassName} gap-3.5 sm:gap-5`} aria-busy="true" aria-label="Loading products">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white dark:bg-zinc-900 rounded-2xl p-2.5 sm:p-3 border border-zinc-200/80 dark:border-zinc-800 space-y-2.5"
          >
            <div className="aspect-square w-full rounded-xl ozara-shimmer" />
            <div className="space-y-2 px-0.5">
              <div className="h-3.5 w-4/5 rounded-md ozara-shimmer" />
              <div className="h-3.5 w-3/5 rounded-md ozara-shimmer" />
              <div className="h-5 w-1/2 rounded-md ozara-shimmer mt-1" />
              <div className="h-4 w-2/3 rounded-md ozara-shimmer" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (listings.length === 0) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center my-8 max-w-md mx-auto">
        <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] rounded-xl flex items-center justify-center mx-auto mb-3.5">
          <ShoppingBag className="w-6 h-6" />
        </div>
        <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white mb-1">
          No items found
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
          Try another search, country, or category.
        </p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`grid ${columnsClassName} gap-3.5 sm:gap-5`}>
      {listings.map((listing) => (
        <ProductCard
          key={listing.id}
          listing={listing}
          isSaved={savedIds.includes(listing.id)}
          isOwnListing={Boolean(currentUserUid && listing.ownerId && listing.ownerId === currentUserUid)}
          currency={currency}
          onToggleSave={onToggleSave}
          onSelectListing={onSelectListing}
        />
      ))}
    </div>
  );
};
