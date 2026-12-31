import React from 'react';

interface OzaraLogoProps {
  /** Height Tailwind classes controlling overall mark scale, e.g. "h-6 sm:h-7" */
  className?: string;
  /** Accessible alt text */
  alt?: string;
  /** Kept for backwards compatibility; native SVG adapts automatically to light/dark mode */
  darkSurface?: boolean;
}

/**
 * Crisp native vector Ozara Express brand mark + wordmark faithfully matching
 * the official shopping-bag "O" with speed lines, bold "zara", and emerald "Express".
 * Adapts cleanly to both light and dark modes with zero clipping or white box backing.
 */
export const OzaraLogo: React.FC<OzaraLogoProps> = ({
  className = 'h-7 sm:h-8',
  alt = 'Ozara Express',
}) => {
  return (
    <span
      role="img"
      aria-label={alt}
      className={`inline-flex items-center shrink-0 select-none ${className}`}
    >
      <svg
        viewBox="0 0 296 56"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-auto block"
      >
        {/* Speed lines on the left of the bag */}
        <path d="M5 27.5 L15 26 L15 29.2 Z" className="fill-zinc-950 dark:fill-white" />
        <path d="M1.5 33.8 L14 32 L14 35.6 Z" className="fill-zinc-950 dark:fill-white" />
        <path d="M6.5 40 L15 38.6 L15 41.6 Z" className="fill-zinc-950 dark:fill-white" />

        {/* Double shopping bag handles */}
        <path
          d="M22.5 18 C22.5 8.2 31.8 8.2 31.8 18"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="stroke-zinc-950 dark:stroke-white"
        />
        <path
          d="M26.5 18 C26.5 8.6 35.8 8.6 35.8 18"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="stroke-zinc-950 dark:stroke-white"
        />

        {/* Shopping bag body with crisp hollow circular O cutout */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M18.6 17.5 C17.1 17.5 16.1 18.6 15.8 20.1 L12.9 43.2 C12.6 45.2 14.1 47 16.1 47 H42.4 C44.4 47 45.9 45.2 45.6 43.2 L42.7 20.1 C42.4 18.6 41.4 17.5 39.9 17.5 H18.6 Z M29.25 23.2 A8.95 8.95 0 1 0 29.25 41.1 A8.95 8.95 0 1 0 29.25 23.2 Z"
          className="fill-zinc-950 dark:fill-white"
        />

        {/* Crisp tight-tracked wordmark baseline-aligned to bag bottom */}
        <text
          x="49"
          y="46.5"
          fontFamily="'Plus Jakarta Sans', 'DM Sans', system-ui, -apple-system, sans-serif"
          fontWeight="800"
          fontSize="38"
          letterSpacing="-1.2"
        >
          <tspan className="fill-zinc-950 dark:fill-white">zara</tspan>
          <tspan dx="10" fill="#00B53F">
            Express
          </tspan>
        </text>
      </svg>
    </span>
  );
};

export const OzaraBagMark: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 56 56"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path d="M5 27.5 L15 26 L15 29.2 Z" className="fill-current" />
    <path d="M1.5 33.8 L14 32 L14 35.6 Z" className="fill-current" />
    <path d="M6.5 40 L15 38.6 L15 41.6 Z" className="fill-current" />
    <path
      d="M22.5 18 C22.5 8.2 31.8 8.2 31.8 18"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M26.5 18 C26.5 8.6 35.8 8.6 35.8 18"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M18.6 17.5 C17.1 17.5 16.1 18.6 15.8 20.1 L12.9 43.2 C12.6 45.2 14.1 47 16.1 47 H42.4 C44.4 47 45.9 45.2 45.6 43.2 L42.7 20.1 C42.4 18.6 41.4 17.5 39.9 17.5 H18.6 Z M29.25 23.2 A8.95 8.95 0 1 0 29.25 41.1 A8.95 8.95 0 1 0 29.25 23.2 Z"
      className="fill-current"
    />
  </svg>
);
