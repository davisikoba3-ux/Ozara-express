import React from 'react';
import { ArrowLeft, Bookmark } from 'lucide-react';
import { Listing } from '../types';
import { CurrencyCode } from '../utils/shipping';
import { ProductGrid } from './ProductGrid';

interface SavedViewProps {
  savedListings: Listing[];
  savedIds: string[];
  currentUserUid?: string | null;
  currency?: CurrencyCode;
  onToggleSave: (id: string, e: React.MouseEvent) => void;
  onSelectListing: (listing: Listing) => void;
  onExplore: () => void;
}

export const SavedView: React.FC<SavedViewProps> = ({
  savedListings,
  savedIds,
  currentUserUid,
  currency = 'UGX',
  onToggleSave,
  onSelectListing,
  onExplore,
}) => {
  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExplore}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
          {savedListings.length} saved
        </span>
      </div>

      <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-200 dark:border-zinc-800">
        <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center shrink-0">
          <Bookmark className="w-4 h-4 fill-rose-500" />
        </div>
        <div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white leading-tight">
            Saved Ads
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Items you bookmarked for later
          </p>
        </div>
      </div>

      {savedListings.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center my-4 shadow-xs max-w-md mx-auto space-y-3">
          <div className="w-14 h-14 bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] rounded-2xl flex items-center justify-center mx-auto">
            <Bookmark className="w-7 h-7" />
          </div>
          <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
            No saved ads yet
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Tap the bookmark icon on any listing to save it here for quick access.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            Explore Marketplace
          </button>
        </div>
      ) : (
        <ProductGrid
          listings={savedListings}
          savedIds={savedIds}
          currentUserUid={currentUserUid}
          currency={currency}
          onToggleSave={onToggleSave}
          onSelectListing={onSelectListing}
        />
      )}
    </div>
  );
};

