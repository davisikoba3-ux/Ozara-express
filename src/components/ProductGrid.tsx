import React from 'react';
import { Listing } from '../types';
import { ProductCard } from './ProductCard';
import { ShoppingBag } from 'lucide-react';

interface ProductGridProps {
  listings: Listing[];
  savedIds: string[];
  currentUserUid?: string | null;
  onToggleSave: (id: string, e: React.MouseEvent) => void;
  onSelectListing: (listing: Listing) => void;
  onResetFilters?: () => void;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  listings,
  savedIds,
  currentUserUid,
  onToggleSave,
  onSelectListing,
  onResetFilters,
}) => {
  if (listings.length === 0) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center my-8 max-w-md mx-auto">
        <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] rounded-xl flex items-center justify-center mx-auto mb-3.5">
          <ShoppingBag className="w-6 h-6" />
        </div>
        <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white mb-1.5">
          No listings match your filters
        </h3>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mb-5">
          Try adjusting your search keywords, department, or city filter.
        </p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            Reset All Filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
      {listings.map((listing) => (
        <ProductCard
          key={listing.id}
          listing={listing}
          isSaved={savedIds.includes(listing.id)}
          isOwnListing={Boolean(currentUserUid && listing.ownerId && listing.ownerId === currentUserUid)}
          onToggleSave={onToggleSave}
          onSelectListing={onSelectListing}
        />
      ))}
    </div>
  );
};
