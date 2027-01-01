import React, { useId } from 'react';

interface IconProps {
  className?: string;
}

/**
 * Custom duotone hardcover book icon for Shelf Sprout.
 */
export const BooksAppIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '');
  const coverGrad = `books-cover-${uid}`;
  const spineGrad = `books-spine-${uid}`;

  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={coverGrad} x1="7" y1="4" x2="26" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F87171" />
          <stop offset="55%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
        <linearGradient id={spineGrad} x1="5" y1="4" x2="10" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B91C1C" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>
      </defs>
      {/* Back page stack */}
      <rect x="7" y="4.5" width="19" height="22.5" rx="3" fill="#E5E7EB" />
      <rect x="8" y="5.5" width="17.5" height="20.5" rx="2.5" fill="#FFFFFF" />
      {/* Book spine */}
      <path
        d="M5.5 6.8C5.5 5.25 6.75 4 8.3 4H10.5V27.5H8.3C6.75 27.5 5.5 26.25 5.5 24.7V6.8Z"
        fill={`url(#${spineGrad})`}
      />
      {/* Front cover */}
      <path
        d="M9.5 4H23.2C24.75 4 26 5.25 26 6.8V22.2C26 23.75 24.75 25 23.2 25H9.5V4Z"
        fill={`url(#${coverGrad})`}
      />
      {/* Page bottom edge */}
      <path
        d="M9.5 25H24.6V26.2C24.6 26.9 24.0 27.5 23.2 27.5H9.5V25Z"
        fill="#F8FAFC"
      />
      {/* Cover emblem */}
      <rect x="13" y="8.5" width="9.5" height="2.2" rx="1.1" fill="#FFFFFF" fillOpacity="0.92" />
      <rect x="13" y="12.5" width="6.5" height="1.8" rx="0.9" fill="#FECACA" fillOpacity="0.85" />
      {/* Gold bookmark ribbon */}
      <path d="M18.5 25V29.5L20.5 28L22.5 29.5V25H18.5Z" fill="#F59E0B" />
    </svg>
  );
};

/**
 * Custom express courier scooter icon for Ozara Ride.
 */
export const RideAppIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '');
  const bodyGrad = `ride-body-${uid}`;
  const boxGrad = `ride-box-${uid}`;

  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={bodyGrad} x1="8" y1="11" x2="26" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10E55B" />
          <stop offset="100%" stopColor="#009635" />
        </linearGradient>
        <linearGradient id={boxGrad} x1="4" y1="9" x2="12" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#059669" />
          <stop offset="100%" stopColor="#065F46" />
        </linearGradient>
      </defs>
      {/* Rear cargo box */}
      <rect x="4" y="9.5" width="8.5" height="7" rx="2" fill={`url(#${boxGrad})`} />
      <rect x="5.4" y="11" width="5.7" height="1.5" rx="0.75" fill="#A7F3D0" fillOpacity="0.85" />
      {/* Wheels */}
      <circle cx="8.5" cy="23.5" r="4" fill="#18181B" />
      <circle cx="8.5" cy="23.5" r="1.7" fill="#E4E4E7" />
      <circle cx="24" cy="23.5" r="4" fill="#18181B" />
      <circle cx="24" cy="23.5" r="1.7" fill="#E4E4E7" />
      {/* Scooter chassis */}
      <path
        d="M5.5 18.5C5.5 17.4 6.4 16.5 7.5 16.5H13.5L16.2 19.5H19.4L18.4 11.2C18.2 9.8 19.3 8.5 20.7 8.5H23C23.8 8.5 24.4 9.1 24.4 9.9C24.4 10.6 23.8 11.2 23 11.2H21.2L22 15.2L25.4 18.2C26.4 19 26.8 20.4 26.3 21.6L25.8 22.8H21.2C20.8 21.2 19.4 20.1 17.7 20.1H12.4C11.7 21.8 10.2 22.8 8.5 22.8H5.5V18.5Z"
        fill={`url(#${bodyGrad})`}
      />
      {/* Seat */}
      <path d="M12.2 15.2C12.2 14.3 12.9 13.6 13.8 13.6H17.3C18.1 13.6 18.7 14.3 18.6 15.1L18.4 16.5H12.2V15.2Z" fill="#27272A" />
      {/* Headlight beam */}
      <circle cx="24.5" cy="14.2" r="1.7" fill="#FDE047" />
    </svg>
  );
};

/**
 * Custom golden commerce tag + coin emblem for Resell / Dropshipping.
 */
export const ResellAppIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '');
  const tagGrad = `resell-tag-${uid}`;
  const badgeGrad = `resell-badge-${uid}`;

  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={tagGrad} x1="4" y1="4" x2="25" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCD34D" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={badgeGrad} x1="17" y1="17" x2="29" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>
      {/* Commerce tag body */}
      <path
        d="M5.5 7.5C5.5 5.84 6.84 4.5 8.5 4.5H14.8C15.65 4.5 16.46 4.84 17.06 5.44L26.2 14.58C27.37 15.75 27.37 17.65 26.2 18.82L18.82 26.2C17.65 27.37 15.75 27.37 14.58 26.2L5.44 17.06C4.84 16.46 4.5 15.65 4.5 14.8V8.5C4.5 7.95 4.95 7.5 5.5 7.5Z"
        fill={`url(#${tagGrad})`}
      />
      {/* Tag punch hole */}
      <circle cx="9.6" cy="9.6" r="2" fill="#FFFBEB" />
      {/* Inner growth bar motif */}
      <path
        d="M11.5 17.5L14.5 14.5L16.5 16.5L20 13"
        stroke="#78350F"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Floating earnings coin badge */}
      <circle cx="22.8" cy="22.8" r="6.2" fill={`url(#${badgeGrad})`} stroke="#FFFFFF" strokeWidth="1.6" />
      <path
        d="M22.8 19.6V26M20.9 21.3C20.9 20.6 21.7 20.1 22.8 20.1C23.9 20.1 24.6 20.6 24.6 21.3C24.6 22.1 23.8 22.4 22.8 22.6C21.8 22.8 21 23.2 21 24C21 24.8 21.8 25.3 22.8 25.3C23.9 25.3 24.7 24.8 24.7 24"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * Custom architectural storefront icon for Verified Shops.
 */
export const ShopsAppIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '');
  const roofGrad = `shops-roof-${uid}`;
  const wallGrad = `shops-wall-${uid}`;

  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={roofGrad} x1="4" y1="5" x2="28" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={wallGrad} x1="6" y1="13" x2="26" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>
      {/* Shop base building */}
      <rect x="6" y="13" width="20" height="14" rx="2.5" fill={`url(#${wallGrad})`} stroke="#CBD5E1" strokeWidth="1" />
      {/* Door & display window */}
      <rect x="9" y="17.5" width="7" height="5.5" rx="1.2" fill="#93C5FD" stroke="#2563EB" strokeWidth="1" />
      <path d="M18.5 27V18.6C18.5 17.8 19.1 17.2 19.9 17.2H22.1C22.9 17.2 23.5 17.8 23.5 18.6V27H18.5Z" fill="#1E40AF" />
      {/* Awning canopy */}
      <path
        d="M4.6 11.2L6.8 5.8C7.1 5.0 7.9 4.5 8.8 4.5H23.2C24.1 4.5 24.9 5.0 25.2 5.8L27.4 11.2C27.8 12.2 27.1 13.5 26 13.8C24.8 14.1 23.6 13.4 23.3 12.3C22.9 13.4 21.8 14 20.6 14C19.4 14 18.3 13.4 17.9 12.3C17.5 13.4 16.5 14 15.3 14C14.1 14 13.1 13.4 12.7 12.3C12.3 13.4 11.2 14 10 14C8.8 14 7.7 13.4 7.3 12.3C7 13.4 5.9 14.1 4.8 13.8C3.9 13.5 4.2 12.2 4.6 11.2Z"
        fill={`url(#${roofGrad})`}
      />
      {/* Crisp awning stripes */}
      <path d="M11 4.5L10.2 12.5" stroke="#DBEAFE" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16 4.5V12.5" stroke="#DBEAFE" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M21 4.5L21.8 12.5" stroke="#DBEAFE" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};

/**
 * Custom sculpted crimson notification bell for Alerts, Messages & Calls.
 */
export const BellAlertIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '');
  const bellGrad = `bell-main-${uid}`;

  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={bellGrad} x1="8" y1="5" x2="24" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="45%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>
      </defs>
      {/* Top crown */}
      <circle cx="16" cy="5.2" r="2" fill="#DC2626" />
      {/* Clapper */}
      <path d="M13 24.5C13.4 26.2 14.6 27.3 16 27.3C17.4 27.3 18.6 26.2 19 24.5H13Z" fill="#F59E0B" />
      {/* Bell dome */}
      <path
        d="M16 6.2C11.4 6.2 8.5 9.4 8.5 14.3V18.6L6.4 22.1C5.9 22.9 6.5 24 7.5 24H24.5C25.5 24 26.1 22.9 25.6 22.1L23.5 18.6V14.3C23.5 9.4 20.6 6.2 16 6.2Z"
        fill={`url(#${bellGrad})`}
      />
      {/* Specular shine */}
      <path
        d="M11.6 10.6C11.2 11.7 11 13.1 11 14.6V17.4"
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * Custom sculpted emerald messenger bubble icon.
 */
export const MessengerAppIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '');
  const chatGrad = `msg-bubble-${uid}`;

  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={chatGrad} x1="5" y1="5" x2="27" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10E55B" />
          <stop offset="100%" stopColor="#009B35" />
        </linearGradient>
      </defs>
      <path
        d="M6.8 6.5H25.2C26.75 6.5 28 7.75 28 9.3V20.2C28 21.75 26.75 23 25.2 23H13.5L8.2 27.2C7.4 27.8 6.2 27.2 6.2 26.2V23H6.8C5.25 23 4 21.75 4 20.2V9.3C4 7.75 5.25 6.5 6.8 6.5Z"
        fill={`url(#${chatGrad})`}
      />
      <rect x="9.5" y="12.2" width="13" height="2.2" rx="1.1" fill="#FFFFFF" />
      <rect x="9.5" y="16.2" width="8.5" height="2.2" rx="1.1" fill="#D1FAE5" />
    </svg>
  );
};
