import React, { useState } from 'react';
import { ArrowUpDown, SlidersHorizontal, X, LocateFixed, Shield } from 'lucide-react';
import { FilterState } from '../types';

interface FilterBarProps {
  filters: FilterState;
  detectedCity: string;
  isAdmin: boolean;
  isLocating: boolean;
  onDetectGps: () => void;
  onFilterChange: (updates: Partial<FilterState>) => void;
  onResetFilters: () => void;
  totalCount: number;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  filters,
  detectedCity,
  isAdmin,
  isLocating,
  onDetectGps,
  onFilterChange,
  onResetFilters,
  totalCount,
}) => {
  const [showPriceFilter, setShowPriceFilter] = useState(false);

  const hasActiveFilters =
    filters.searchQuery.trim() !== '' ||
    filters.category !== 'all' ||
    filters.district !== 'All Cities' ||
    filters.condition !== 'all' ||
    filters.minPrice !== '' ||
    filters.maxPrice !== '';

  return (
    <div className="mb-6 space-y-3">
      {/* Clean 2027 Storefront Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-zinc-200/80 dark:border-zinc-800">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400">
          {isAdmin && filters.country === 'All Countries' ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-white">
              <Shield className="w-3.5 h-3.5 text-[#00B53F]" />
              <span>Admin Global Catalog</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <LocateFixed className="w-3.5 h-3.5 text-[#00B53F]" />
              <span>
                Shopping near{' '}
                <strong className="font-semibold text-zinc-900 dark:text-white">
                  {filters.district !== 'All Cities'
                    ? `${filters.district}, `
                    : detectedCity
                    ? `${detectedCity}, `
                    : ''}
                  {filters.country}
                </strong>
              </span>
            </span>
          )}

          <span aria-hidden="true">·</span>

          <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-white">
            {totalCount} {totalCount === 1 ? 'listing' : 'listings'}
          </span>

          <span aria-hidden="true">·</span>

          <button
            type="button"
            onClick={onDetectGps}
            disabled={isLocating}
            className="text-xs font-semibold text-[#00B53F] hover:underline disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLocating ? 'Locating...' : 'Update location'}
          </button>
        </div>

        {/* Interactive Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-0.5 rounded-lg">
            {(['all', 'New', 'Used'] as const).map((cond) => (
              <button
                key={cond}
                type="button"
                onClick={() => onFilterChange({ condition: cond })}
                className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                  filters.condition === cond
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white font-semibold shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {cond === 'all' ? 'All' : cond}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowPriceFilter((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
              showPriceFilter || filters.minPrice || filters.maxPrice
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-[#00B53F] text-[#00B53F] font-semibold'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Price</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap shrink-0 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <select
              value={filters.sortBy}
              onChange={(e) => onFilterChange({ sortBy: e.target.value as FilterState['sortBy'] })}
              aria-label="Sort listings"
              className="bg-transparent text-xs font-medium text-zinc-800 dark:text-zinc-100 focus:outline-none cursor-pointer"
            >
              <option value="nearby" className="dark:bg-zinc-900">Nearby First</option>
              <option value="newest" className="dark:bg-zinc-900">Newest</option>
              <option value="price_low" className="dark:bg-zinc-900">Price: Low to High</option>
              <option value="price_high" className="dark:bg-zinc-900">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Collapsible Min/Max Price Filter */}
      {showPriceFilter && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5 flex flex-wrap items-center gap-3 animate-fade-in">
          <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            Price Range (UGX):
          </span>
          <input
            type="number"
            min={0}
            placeholder="Min price"
            value={filters.minPrice}
            onChange={(e) => onFilterChange({ minPrice: e.target.value })}
            className="w-32 px-3 py-1.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs font-mono tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
          />
          <span className="text-xs text-zinc-400">to</span>
          <input
            type="number"
            min={0}
            placeholder="Max price"
            value={filters.maxPrice}
            onChange={(e) => onFilterChange({ maxPrice: e.target.value })}
            className="w-32 px-3 py-1.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs font-mono tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
          />
        </div>
      )}
    </div>
  );
};
