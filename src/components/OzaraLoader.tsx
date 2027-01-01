import React from 'react';
import { OzaraLogo } from './OzaraLogo';

interface OzaraLoaderProps {
  variant?: 'splash' | 'section' | 'inline';
  visible?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const DOT_SIZE_CLASS = {
  xs: 'w-2 h-2',
  sm: 'w-2.5 h-2.5',
  md: 'w-3 h-3',
  lg: 'w-3.5 h-3.5',
} as const;

/** Subtle non-spinning status pulse used for compact inline indicators */
export const OzaraSpinnerRing: React.FC<{ size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'sm',
  className = '',
}) => (
  <span
    aria-hidden="true"
    className={`inline-block rounded-full bg-[#00B53F] animate-pulse shrink-0 ${DOT_SIZE_CLASS[size]} ${className}`}
  />
);

/** Crisp horizontal Ozara Express wordmark */
export const OzaraWordmark: React.FC<{ className?: string; animated?: boolean }> = ({
  className = 'text-2xl sm:text-3xl',
}) => (
  <span
    className={`font-display font-extrabold tracking-[-0.03em] leading-none select-none inline-flex items-baseline gap-1.5 ${className}`}
  >
    <span className="text-zinc-950 dark:text-white">Ozara</span>
    <span className="text-[#00B53F]">Express</span>
  </span>
);

/**
 * Clean skeleton shimmer placeholder (zero spinning wheels).
 */
export const OzaraLoader: React.FC<OzaraLoaderProps> = ({
  variant = 'section',
  visible = true,
  size = 'md',
  showWordmark = false,
  className = '',
}) => {
  if (variant === 'inline') {
    return (
      <span
        role="status"
        aria-label="Loading"
        className={`inline-flex items-center gap-1.5 ${className}`}
      >
        <OzaraSpinnerRing size={size} />
      </span>
    );
  }

  if (variant === 'splash') {
    if (!visible) return null;
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading Ozara Express"
        className={`fixed inset-0 z-[900] bg-white dark:bg-[#09090B] flex flex-col items-center justify-center gap-4 transition-opacity duration-200 ${className}`}
      >
        <OzaraLogo className="h-9 sm:h-11" />
        <div className="w-36 h-1 rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden">
          <div className="h-full w-full ozara-shimmer rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Loading"
      className={`p-5 sm:p-6 space-y-3 ${className}`}
    >
      {showWordmark && (
        <div className="flex items-center justify-between">
          <OzaraLogo className="h-5" />
          <div className="h-3 w-20 rounded-md ozara-shimmer" />
        </div>
      )}
      <div className="space-y-2.5">
        <div className="h-4 w-3/5 rounded-lg ozara-shimmer" />
        <div className="h-4 w-full rounded-lg ozara-shimmer" />
        <div className="h-4 w-4/5 rounded-lg ozara-shimmer" />
      </div>
    </div>
  );
};
