import React, { useMemo } from 'react';
import { Globe, Zap } from 'lucide-react';
import { Listing } from '../types';
import {
  CurrencyCode,
  getCountryDisplayName,
  getCountryFlag,
  isLocalUganda,
  normalizeCountryKey,
} from '../utils/shipping';

export const CORE_GLOBAL_ORIGINS = ['China', 'UAE', 'USA', 'Kenya', 'UK'];

interface CountryCurrencyBarProps {
  listings: Listing[];
  selectedOrigin: string;
  currency: CurrencyCode;
  onSelectOrigin: (origin: string) => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
}

export const CountryCurrencyBar: React.FC<CountryCurrencyBarProps> = ({
  listings,
  selectedOrigin,
  currency,
  onSelectOrigin,
  onChangeCurrency,
}) => {
  const { totalCount, localCount, countries } = useMemo(() => {
    const counts = new Map<string, { key: string; label: string; flag: string; count: number }>();
    let local = 0;

    listings.forEach((item) => {
      const key = normalizeCountryKey(item.country);
      if (key === 'uganda') {
        local += 1;
        return;
      }
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, {
          key,
          label: getCountryDisplayName(item.country),
          flag: getCountryFlag(item.country),
          count: 1,
        });
      }
    });

    // Keep popular global hubs visible so buyers can immediately browse/filter them
    CORE_GLOBAL_ORIGINS.forEach((name) => {
      const key = normalizeCountryKey(name);
      if (!counts.has(key)) {
        counts.set(key, {
          key,
          label: getCountryDisplayName(name),
          flag: getCountryFlag(name),
          count: 0,
        });
      }
    });

    const sorted = Array.from(counts.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return CORE_GLOBAL_ORIGINS.findIndex((c) => normalizeCountryKey(c) === a.key) -
        CORE_GLOBAL_ORIGINS.findIndex((c) => normalizeCountryKey(c) === b.key);
    });

    return {
      totalCount: listings.length,
      localCount: local,
      countries: sorted,
    };
  }, [listings]);

  const activeIsLocal =
    selectedOrigin === 'local' || isLocalUganda(selectedOrigin === 'all' ? '__all__' : selectedOrigin);

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-2 sm:p-2.5 flex items-center justify-between gap-2 shadow-xs">
      {/* Scrollable Origin Filter Bar */}
      <div
        role="tablist"
        aria-label="Filter products by country"
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-none min-w-0 flex-1 py-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedOrigin === 'all'}
          onClick={() => onSelectOrigin('all')}
          className={`h-8 px-3 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition cursor-pointer ${
            selectedOrigin === 'all'
              ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-xs'
              : 'bg-zinc-50 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-zinc-700/80 hover:border-zinc-400'
          }`}
        >
          <Globe className="w-3.5 h-3.5 shrink-0" />
          <span>All Countries</span>
          <span
            className={`font-mono tabular-nums text-[10px] ${
              selectedOrigin === 'all'
                ? 'text-zinc-300 dark:text-zinc-600'
                : 'text-zinc-400 dark:text-zinc-500'
            }`}
          >
            {totalCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeIsLocal}
          onClick={() => onSelectOrigin('local')}
          className={`h-8 px-3 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition cursor-pointer ${
            activeIsLocal
              ? 'bg-[#00B53F] text-white border-[#00B53F] shadow-xs'
              : 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-900/70 hover:border-[#00B53F]'
          }`}
        >
          <Zap className="w-3.5 h-3.5 shrink-0 fill-current" />
          <span>Local (Uganda - Ozara Ride)</span>
          <span
            className={`font-mono tabular-nums text-[10px] ${
              activeIsLocal ? 'text-emerald-100' : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {localCount}
          </span>
        </button>

        {countries.map((country) => {
          const isSelected = selectedOrigin === country.key;
          return (
            <button
              key={country.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectOrigin(country.key)}
              className={`h-8 px-3 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition cursor-pointer ${
                isSelected
                  ? 'bg-[#0F6FFF] text-white border-[#0F6FFF] shadow-xs'
                  : 'bg-blue-50/50 dark:bg-blue-950/25 text-blue-900 dark:text-blue-200 border-blue-200/70 dark:border-blue-900/60 hover:border-[#0F6FFF]'
              }`}
            >
              <span className="text-sm leading-none" aria-hidden="true">
                {country.flag}
              </span>
              <span>{country.label}</span>
              {country.count > 0 && (
                <span
                  className={`font-mono tabular-nums text-[10px] ${
                    isSelected ? 'text-blue-100' : 'text-blue-600 dark:text-blue-400'
                  }`}
                >
                  {country.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* UGX / USD Currency Toggle */}
      <div
        role="group"
        aria-label="Currency toggle"
        className="shrink-0 flex items-center p-0.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700/80"
      >
        {(['UGX', 'USD'] as CurrencyCode[]).map((code) => {
          const active = currency === code;
          return (
            <button
              key={code}
              type="button"
              onClick={() => onChangeCurrency(code)}
              aria-pressed={active}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-mono font-bold tracking-tight transition cursor-pointer ${
                active
                  ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {code}
            </button>
          );
        })}
      </div>
    </div>
  );
};
