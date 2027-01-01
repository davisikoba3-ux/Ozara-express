import React, { useId } from 'react';

type CoinSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;

interface OzaraCoinProps {
  size?: CoinSize;
  className?: string;
  animated?: boolean;
}

const SIZE_MAP: Record<Exclude<CoinSize, number>, number> = {
  xs: 16,
  sm: 20,
  md: 32,
  lg: 56,
  xl: 84,
};

export const OzaraCoin: React.FC<OzaraCoinProps> = ({
  size = 'md',
  className = '',
  animated = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const px = typeof size === 'number' ? size : SIZE_MAP[size];
  const isDetailed = px >= 28;

  const rimGrad = `ozc_rim_${uid}`;
  const faceGrad = `ozc_face_${uid}`;
  const ringGrad = `ozc_ring_${uid}`;
  const sheenGrad = `ozc_sheen_${uid}`;
  const coreGrad = `ozc_core_${uid}`;
  const clipId = `ozc_clip_${uid}`;

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 100 100"
      fill="none"
      role="img"
      aria-label="Ozara Coin"
      className={`shrink-0 inline-block select-none ${animated ? 'ozara-icon-float' : ''} ${className}`}
      style={{
        filter: isDetailed
          ? 'drop-shadow(0 6px 14px rgba(217, 119, 6, 0.28))'
          : 'drop-shadow(0 1px 2px rgba(180, 83, 9, 0.25))',
      }}
    >
      <defs>
        <linearGradient id={rimGrad} x1="12" y1="6" x2="88" y2="94" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF6B8" />
          <stop offset="32%" stopColor="#F5B301" />
          <stop offset="70%" stopColor="#C97C04" />
          <stop offset="100%" stopColor="#7C4700" />
        </linearGradient>

        <radialGradient id={faceGrad} cx="36%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFF3A1" />
          <stop offset="42%" stopColor="#F7BA1E" />
          <stop offset="82%" stopColor="#D9820B" />
          <stop offset="100%" stopColor="#A35A02" />
        </radialGradient>

        <linearGradient id={ringGrad} x1="20" y1="16" x2="82" y2="84" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1AD962" />
          <stop offset="52%" stopColor="#00B53F" />
          <stop offset="100%" stopColor="#007A2A" />
        </linearGradient>

        <linearGradient id={coreGrad} x1="28" y1="24" x2="72" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE87C" />
          <stop offset="55%" stopColor="#F5AD0E" />
          <stop offset="100%" stopColor="#C87506" />
        </linearGradient>

        <linearGradient id={sheenGrad} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
          <stop offset="42%" stopColor="#FFFFFF" stopOpacity="0.16" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <clipPath id={clipId}>
          <circle cx="50" cy="50" r="44" />
        </clipPath>
      </defs>

      {/* Outer minted coin base */}
      <circle cx="50" cy="50" r="48" fill={`url(#${rimGrad})`} />

      {/* Subtle milled coin edge notches (shown at medium+ sizes) */}
      {isDetailed && (
        <circle
          cx="50"
          cy="50"
          r="45.6"
          stroke="#FFF5B8"
          strokeOpacity="0.55"
          strokeWidth="1.8"
          strokeDasharray="2.4 3.6"
        />
      )}

      {/* Main metallic face */}
      <circle cx="50" cy="50" r="41" fill={`url(#${faceGrad})`} />

      {/* Recessed emerald brand ring */}
      <circle
        cx="50"
        cy="50"
        r="34"
        fill={`url(#${ringGrad})`}
        stroke="#7C4700"
        strokeOpacity="0.28"
        strokeWidth="1.4"
      />

      {/* Inner gold bezel */}
      <circle cx="50" cy="50" r="28" fill={`url(#${coreGrad})`} />

      {/* Bold stamped Ozara "O" crest with dynamic notch */}
      <path
        d="M50 31.5C39.78 31.5 31.5 39.78 31.5 50C31.5 60.22 39.78 68.5 50 68.5C60.22 68.5 68.5 60.22 68.5 50C68.5 39.78 60.22 31.5 50 31.5ZM50 59.5C44.75 59.5 40.5 55.25 40.5 50C40.5 44.75 44.75 40.5 50 40.5C55.25 40.5 59.5 44.75 59.5 50C59.5 55.25 55.25 59.5 50 59.5Z"
        fill="#008F32"
      />
      <path
        d="M50 30C38.95 30 30 38.95 30 50C30 61.05 38.95 70 50 70C61.05 70 70 61.05 70 50C70 38.95 61.05 30 50 30ZM50 60.5C44.2 60.5 39.5 55.8 39.5 50C39.5 44.2 44.2 39.5 50 39.5C55.8 39.5 60.5 44.2 60.5 50C60.5 55.8 55.8 60.5 50 60.5Z"
        fill="#00B53F"
      />

      {/* Crisp inner center diamond spark */}
      <path
        d="M50 43.2L52.3 47.7L56.8 50L52.3 52.3L50 56.8L47.7 52.3L43.2 50L47.7 47.7L50 43.2Z"
        fill="#FFFCE0"
      />

      {/* Top specular highlight arc */}
      {isDetailed && (
        <g clipPath={`url(#${clipId})`}>
          <path d="M4 4 H62 L18 96 H4 Z" fill={`url(#${sheenGrad})`} />
        </g>
      )}
    </svg>
  );
};
