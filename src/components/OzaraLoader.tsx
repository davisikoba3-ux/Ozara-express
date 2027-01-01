import React from 'react';
import { OzaraLogo } from './OzaraLogo';

interface OzaraLoaderProps {
  variant?: 'splash' | 'section' | 'inline';
  visible?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const SPINNER_PX = {
  xs: 15,
  sm: 19,
  md: 26,
  lg: 36,
} as const;

const IOS_BLADE_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

/** Classic 12-blade iPhone-style Activity Indicator rendered in Ozara green */
export const OzaraSpinnerRing: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg';
  color?: string;
  className?: string;
}> = ({ size = 'sm', color = '#00B53F', className = '' }) => {
  const px = SPINNER_PX[size];
  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`}
    >
      {IOS_BLADE_INDICES.map((i) => (
        <rect
          key={i}
          x="10.9"
          y="1.5"
          width="2.2"
          height="6.2"
          rx="1.1"
          fill={color}
          transform={`rotate(${i * 30} 12 12)`}
          className="ozara-ios-blade"
          style={{
            animationDelay: `${((i - 12) / 12).toFixed(3)}s`,
          }}
        />
      ))}
    </svg>
  );
};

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
 * Ozara Express loader featuring the classic green iPhone-style 12-blade spinner.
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
        <OzaraSpinnerRing size="lg" />
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Loading"
      className={`p-5 sm:p-6 flex flex-col items-center justify-center gap-3 ${className}`}
    >
      {showWordmark && <OzaraLogo className="h-5" />}
      <OzaraSpinnerRing size={size} />
    </div>
  );
};
