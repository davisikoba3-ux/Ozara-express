import React from 'react';
import { CategoryId } from '../types';
import { OzaraLogo } from './OzaraLogo';

interface FooterProps {
  isAdmin?: boolean;
  currentCountry?: string;
  onSelectCountry?: (country: string, city?: string) => void;
  onSelectDistrict?: (city: string) => void;
  onSelectCategory?: (category: CategoryId) => void;
  onOpenSupport?: () => void;
  onOpenTerms?: () => void;
  onOpenReferrals?: () => void;
  onOpenDropship?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onOpenTerms,
  onOpenReferrals,
  onOpenDropship,
}) => {
  return (
    <footer className="py-5 pb-20 md:pb-6 px-4 text-center text-xs text-zinc-400 dark:text-zinc-500">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
        <span className="inline-flex items-center gap-1.5">
          <span>© {new Date().getFullYear()}</span>
          <OzaraLogo className="h-4" />
        </span>
        {onOpenReferrals && (
          <>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenReferrals}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 transition cursor-pointer"
            >
              Referrals
            </button>
          </>
        )}
        {onOpenDropship && (
          <>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenDropship}
              className="text-[#00B53F] hover:underline transition cursor-pointer font-medium"
            >
              Earn Money
            </button>
          </>
        )}
        {onOpenTerms && (
          <>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenTerms}
              className="hover:text-zinc-900 dark:hover:text-zinc-200 transition cursor-pointer"
            >
              Terms
            </button>
          </>
        )}
      </div>
    </footer>
  );
};
