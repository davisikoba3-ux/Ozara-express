import React from 'react';
import { Bookmark } from 'lucide-react';
import { Listing } from '../types';
import { ProductGrid } from './ProductGrid';

interface SavedViewProps {
  savedListings: Listing[];
  savedIds: string[];
  currentUserUid?: string | null;
  onToggleSave: (id: string, e: React.MouseEvent) => void;
  onSelectListing: (listing: Listing) => void;
  onExplore: () => void;
}

export const SavedView: React.FC<SavedViewProps> = ({
  savedListings,
  savedIds,
  currentUserUid,
  onToggleSave,
  onSelectListing,
  onExplore,
}) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white flex items-center gap-2">
            <Bookmark className="w-6 h-6 text-[#00B53F] fill-[#00B53F]" />
            <span>Saved Ads ({savedListings.length})</span>
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Quick access to items you have bookmarked across Uganda</p>
        </div>
      </div>

      {savedListings.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-12 text-center my-6 shadow-xs max-w-md mx-auto">
          <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Bookmark className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">No saved ads yet</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">
            Tap the bookmark icon on any phone, car, or property listing to save it here for later.
          </p>
          <button
            onClick={onExplore}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-lg text-xs font-bold transition shadow-sm"
          >
            Explore Marketplace
          </button>
        </div>
      ) : (
        <ProductGrid
          listings={savedListings}
          savedIds={savedIds}
          currentUserUid={currentUserUid}
          onToggleSave={onToggleSave}
          onSelectListing={onSelectListing}
        />
      )}
    </div>
  );
};
