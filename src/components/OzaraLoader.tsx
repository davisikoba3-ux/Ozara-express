import React, { useId } from 'react';

interface OzaraLoaderProps {
  /** 'splash' = full-screen launch overlay; 'section' = centered orbital wordmark; 'inline' = compact spinner ring */
  variant?: 'splash' | 'section' | 'inline';
  /** Controls visibility fade when used as an overlay splash */
  visible?: boolean;
  /** Size for the inline spinner ring */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Optional short wordmark below the orbital spinner */
  showWordmark?: boolean;
  className?: string;
}

const RING_SIZE_CLASS = {
  xs: 'w-4 h-4',
  sm: 'w-6 h-6',
  md: 'w-9 h-9',
  lg: 'w-11 h-11',
} as const;

/** Compact arc ring used inside small image slots */
export const OzaraSpinnerRing: React.FC<{ size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className = '',
}) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    aria-hidden="true"
    className={`${RING_SIZE_CLASS[size]} ozara-ring-spin shrink-0 ${className}`}
  >
    <circle
      cx="18"
      cy="18"
      r="14"
      stroke="currentColor"
      strokeWidth="3"
      className="text-zinc-200 dark:text-zinc-800"
    />
    <path
      d="M18 4a14 14 0 0 1 14 14"
      stroke="#00B53F"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
);

/** Crisp horizontal Ozara Express wordmark with subtle wave animation option */
export const OzaraWordmark: React.FC<{ className?: string; animated?: boolean }> = ({
  className = 'text-2xl sm:text-3xl',
  animated = false,
}) => {
  if (!animated) {
    return (
      <span
        className={`font-display font-extrabold tracking-[-0.03em] leading-none select-none inline-flex items-baseline gap-1.5 ${className}`}
      >
        <span className="text-zinc-950 dark:text-white">Ozara</span>
        <span className="text-[#00B53F]">Express</span>
      </span>
    );
  }

  const ozaraLetters = 'Ozara'.split('');
  const expressLetters = 'Express'.split('');

  return (
    <span
      className={`font-display font-extrabold tracking-[-0.03em] leading-none select-none inline-flex items-baseline gap-2 ${className}`}
    >
      <span className="inline-flex text-zinc-950 dark:text-white">
        {ozaraLetters.map((ch, i) => (
          <span
            key={`o-${i}`}
            style={{ animationDelay: `${i * 75}ms` }}
            className="inline-block ozara-letter-wave"
          >
            {ch}
          </span>
        ))}
      </span>
      <span className="inline-flex text-[#00B53F]">
        {expressLetters.map((ch, i) => (
          <span
            key={`e-${i}`}
            style={{ animationDelay: `${(ozaraLetters.length + i) * 75}ms` }}
            className="inline-block ozara-letter-wave"
          >
            {ch}
          </span>
        ))}
      </span>
    </span>
  );
};

/**
 * Creative circular spinner built from the actual "OZARA • EXPRESS •" wordmark
 * orbiting around a crisp stationary emerald "O" monogram.
 */
export const OzaraOrbitalSpinner: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({
  size = 'md',
}) => {
  const uid = useId().replace(/:/g, '');
  const pathId = `ozara-orbit-${uid}`;

  const dimClass =
    size === 'sm'
      ? 'w-16 h-16'
      : size === 'lg'
      ? 'w-28 h-28'
      : 'w-22 h-22';

  const centerTextClass =
    size === 'sm'
      ? 'text-lg'
      : size === 'lg'
      ? 'text-3xl'
      : 'text-2xl';

  return (
    <div className={`relative ${dimClass} flex items-center justify-center shrink-0`}>
      {/* Rotating circular wordmark */}
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="w-full h-full ozara-orbit-spin"
      >
        <defs>
          <path
            id={pathId}
            d="M 50,50 m -38,0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0"
          />
        </defs>
        <text
          fontFamily="Plus Jakarta Sans, DM Sans, sans-serif"
          fontSize="10"
          fontWeight="800"
          letterSpacing="2.2"
          textAnchor="middle"
        >
          <textPath href={`#${pathId}`} startOffset="25%" className="fill-zinc-950 dark:fill-white">
            OZARA
          </textPath>
        </text>
        <text
          fontFamily="Plus Jakarta Sans, DM Sans, sans-serif"
          fontSize="10"
          fontWeight="800"
          letterSpacing="2.2"
          textAnchor="middle"
        >
          <textPath href={`#${pathId}`} startOffset="75%" fill="#00B53F">
            EXPRESS
          </textPath>
        </text>
        <circle cx="12" cy="50" r="2.2" fill="#00B53F" />
        <circle cx="88" cy="50" r="2.2" fill="#00B53F" />
      </svg>

      {/* Stationary sleek inner "O" badge with counter-rotating express dot */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="relative w-[48%] h-[48%] rounded-full border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-xs flex items-center justify-center">
          <span className={`font-display font-extrabold leading-none text-[#00B53F] ozara-center-pulse ${centerTextClass}`}>
            O
          </span>
          <span
            aria-hidden="true"
            className="absolute inset-0 ozara-dot-orbit"
          >
            <span className="block w-1.5 h-1.5 rounded-full bg-[#00B53F] mx-auto -mt-[3px]" />
          </span>
        </div>
      </div>
    </div>
  );
};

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
        className={`inline-flex items-center justify-center ${className}`}
      >
        <OzaraSpinnerRing size={size} />
      </span>
    );
  }

  if (variant === 'splash') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading Ozara Express"
        className={`fixed inset-0 z-[900] bg-white dark:bg-[#09090B] flex flex-col items-center justify-center gap-5 transition-opacity duration-300 ${
          visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        } ${className}`}
      >
        <OzaraOrbitalSpinner size="lg" />

        <div className="flex flex-col items-center gap-3">
          <OzaraWordmark className="text-2xl sm:text-3xl" animated={true} />
          <div className="w-32 h-[3px] rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden relative">
            <div className="h-full w-1/2 rounded-full bg-[#00B53F] ozara-bar-sweep" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Loading"
      className={`py-12 px-4 flex flex-col items-center justify-center gap-3 ${className}`}
    >
      <OzaraOrbitalSpinner size={size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md'} />
      {showWordmark && <OzaraWordmark className="text-sm sm:text-base" animated={true} />}
    </div>
  );
};
