import React from 'react';
import { CategoryId } from '../types';

interface CategoryIconProps {
  categoryId: CategoryId;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  categoryId,
  className = 'w-11 h-11',
}) => {
  switch (categoryId) {
    case 'all':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="16" height="16" rx="4" fill="#00B53F" />
          <rect x="26" y="6" width="16" height="16" rx="4" fill="#3B82F6" />
          <rect x="6" y="26" width="16" height="16" rx="4" fill="#F59E0B" />
          <rect x="26" y="26" width="16" height="16" rx="4" fill="#10B981" />
        </svg>
      );

    case 'phones':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="13" y="4" width="22" height="40" rx="4.5" fill="#1E293B" />
          <rect x="15" y="7" width="18" height="33" rx="2.5" fill="#38BDF8" />
          <path d="M15 24C21 19 27 28 33 22V40H15V24Z" fill="#0284C7" opacity="0.55" />
          <rect x="20" y="5.5" width="8" height="1.6" rx="0.8" fill="#475569" />
          <rect x="18" y="13" width="4" height="4" rx="1" fill="#FACC15" />
          <rect x="24" y="13" width="4" height="4" rx="1" fill="#22C55E" />
          <rect x="18" y="19" width="4" height="4" rx="1" fill="#FB7185" />
          <rect x="24" y="19" width="4" height="4" rx="1" fill="#FFFFFF" />
          <circle cx="24" cy="42" r="1.2" fill="#94A3B8" />
        </svg>
      );

    case 'vehicles':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <path
            d="M9 22L13.5 12.5C14.3 10.9 15.9 10 17.7 10H30.3C32.1 10 33.7 10.9 34.5 12.5L39 22H9Z"
            fill="#EF4444"
          />
          <path
            d="M12.5 21L15.6 13.8C16.1 12.8 17 12.2 18.1 12.2H29.9C31 12.2 31.9 12.8 32.4 13.8L35.5 21H12.5Z"
            fill="#BAE6FD"
          />
          <rect x="5" y="21" width="38" height="13" rx="4" fill="#DC2626" />
          <rect x="7" y="24" width="6" height="3.5" rx="1.2" fill="#FEF08A" />
          <rect x="35" y="24" width="6" height="3.5" rx="1.2" fill="#FEF08A" />
          <rect x="17" y="25" width="14" height="4" rx="1" fill="#1E293B" />
          <rect x="9" y="34" width="6" height="5" rx="1.5" fill="#1E293B" />
          <rect x="33" y="34" width="6" height="5" rx="1.5" fill="#1E293B" />
          <circle cx="14" cy="34" r="3.5" fill="#475569" stroke="#CBD5E1" strokeWidth="1.2" />
          <circle cx="34" cy="34" r="3.5" fill="#475569" stroke="#CBD5E1" strokeWidth="1.2" />
        </svg>
      );

    case 'motorcycles':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="33" r="7" fill="#1E293B" />
          <circle cx="12" cy="33" r="3.2" fill="#CBD5E1" />
          <circle cx="36" cy="33" r="7" fill="#1E293B" />
          <circle cx="36" cy="33" r="3.2" fill="#CBD5E1" />
          <path d="M12 33L21 21H29L36 33" stroke="#334155" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19 20H27C29 20 31 18 30 16H24L19 20Z" fill="#00B53F" />
          <path d="M14 23H22L18 28H12L14 23Z" fill="#16A34A" />
          <path d="M29 14H35" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
          <circle cx="34" cy="19" r="2.4" fill="#FACC15" />
        </svg>
      );

    case 'spareparts':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="17" fill="#1E293B" />
          <circle cx="24" cy="24" r="11" fill="#CBD5E1" />
          <circle cx="24" cy="24" r="4.5" fill="#475569" />
          <path d="M24 13V19.5M24 28.5V35M13 24H19.5M28.5 24H35" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M16.2 16.2L20.8 20.8M27.2 27.2L31.8 31.8M31.8 16.2L27.2 20.8M20.8 27.2L16.2 31.8" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="24" r="2" fill="#F59E0B" />
        </svg>
      );

    case 'property':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="10" y="21" width="28" height="20" rx="2" fill="#FEF3C7" />
          <path d="M5 23L24 7L43 23H5Z" fill="#00B53F" />
          <path d="M33 10H38V18L33 14V10Z" fill="#15803D" />
          <rect x="20" y="27" width="8" height="14" rx="1.5" fill="#92400E" />
          <circle cx="26" cy="34" r="1" fill="#FDE68A" />
          <rect x="13" y="27" width="5" height="6" rx="1" fill="#38BDF8" />
          <rect x="30" y="27" width="5" height="6" rx="1" fill="#38BDF8" />
          <rect x="6" y="40" width="36" height="3" rx="1.5" fill="#16A34A" />
        </svg>
      );

    case 'laptops':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="9" y="10" width="30" height="21" rx="2.5" fill="#1E293B" />
          <rect x="11.5" y="12.5" width="25" height="16" rx="1" fill="#6366F1" />
          <path d="M11.5 23L19 18L26 22L36.5 15.5V28.5H11.5V23Z" fill="#38BDF8" opacity="0.65" />
          <path d="M5 32H43L40 37H8L5 32Z" fill="#94A3B8" />
          <rect x="19" y="33.2" width="10" height="1.8" rx="0.9" fill="#475569" />
        </svg>
      );

    case 'electronics':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="10" width="36" height="23" rx="3" fill="#0F172A" />
          <rect x="8.5" y="12.5" width="31" height="18" rx="1.5" fill="#0EA5E9" />
          <circle cx="24" cy="21.5" r="5" fill="#FFFFFF" opacity="0.25" />
          <path d="M22 18.8L28 21.5L22 24.2V18.8Z" fill="#FFFFFF" />
          <path d="M19 33L16 38H32L29 33H19Z" fill="#64748B" />
          <rect x="14" y="37" width="20" height="2.5" rx="1.2" fill="#334155" />
        </svg>
      );

    case 'appliances':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="12" y="5" width="24" height="38" rx="3.5" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.5" />
          <line x1="12" y1="19" x2="36" y2="19" stroke="#94A3B8" strokeWidth="1.5" />
          <rect x="30" y="9" width="2.5" height="7" rx="1.2" fill="#475569" />
          <rect x="30" y="23" width="2.5" height="11" rx="1.2" fill="#475569" />
          <rect x="16" y="10" width="9" height="4" rx="1" fill="#0EA5E9" />
        </svg>
      );

    case 'solar':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="35" cy="12" r="5.5" fill="#FACC15" />
          <path d="M35 4V5.5M35 18.5V20M27 12H28.5M41.5 12H43M29.4 6.4L30.5 7.5M39.5 16.5L40.6 17.6M40.6 6.4L39.5 7.5M30.5 16.5L29.4 17.6" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M6 34L12 20H34L28 34H6Z" fill="#1D4ED8" stroke="#1E3A8A" strokeWidth="1.5" />
          <line x1="9" y1="27" x2="31" y2="27" stroke="#93C5FD" strokeWidth="1.3" />
          <line x1="19" y1="20" x2="13" y2="34" stroke="#93C5FD" strokeWidth="1.3" />
          <line x1="26.5" y1="20" x2="20.5" y2="34" stroke="#93C5FD" strokeWidth="1.3" />
          <rect x="16" y="34" width="4" height="7" fill="#64748B" />
          <rect x="11" y="40" width="14" height="3" rx="1.5" fill="#334155" />
        </svg>
      );

    case 'furniture':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="9" y="13" width="30" height="15" rx="4" fill="#D97706" />
          <rect x="6" y="21" width="7" height="13" rx="3" fill="#B45309" />
          <rect x="35" y="21" width="7" height="13" rx="3" fill="#B45309" />
          <rect x="11" y="25" width="26" height="9" rx="2" fill="#F59E0B" />
          <rect x="11" y="34" width="3.5" height="5" rx="1" fill="#78350F" />
          <rect x="33.5" y="34" width="3.5" height="5" rx="1" fill="#78350F" />
        </svg>
      );

    case 'fashion':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <path
            d="M16 9L20 11C22 12 26 12 28 11L32 9L41 15L37 23L33 21V39H15V21L11 23L7 15L16 9Z"
            fill="#8B5CF6"
          />
          <path d="M19 9.8C20.5 13 27.5 13 29 9.8" stroke="#DDD6FE" strokeWidth="2" strokeLinecap="round" />
          <rect x="20" y="21" width="8" height="3" rx="1.5" fill="#FDE047" />
        </svg>
      );

    case 'beauty':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="11" y="18" width="12" height="22" rx="3" fill="#EC4899" />
          <rect x="13" y="11" width="8" height="7" rx="1.5" fill="#F9A8D4" />
          <rect x="15" y="6" width="4" height="5" rx="1" fill="#1E293B" />
          <rect x="28" y="22" width="10" height="18" rx="2.5" fill="#F43F5E" />
          <path d="M30 22V14L36 11V22H30Z" fill="#FB7185" />
          <rect x="28" y="28" width="10" height="4" fill="#FDE68A" />
        </svg>
      );

    case 'babies':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <path d="M11 22H35C35 29 29 33 23 33C17 33 11 29 11 22Z" fill="#A855F7" />
          <path d="M23 10C16 10 11 15 11 22H23V10Z" fill="#C084FC" />
          <path d="M35 22L39 14H43" stroke="#64748B" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="16" cy="38" r="4" fill="#1E293B" />
          <circle cx="16" cy="38" r="1.5" fill="#E2E8F0" />
          <circle cx="31" cy="38" r="4" fill="#1E293B" />
          <circle cx="31" cy="38" r="1.5" fill="#E2E8F0" />
        </svg>
      );

    case 'sports':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="17" fill="#F97316" />
          <path d="M24 7V41M7 24H41" stroke="#7C2D12" strokeWidth="2" />
          <path d="M12 12C17 17 17 31 12 36M36 12C31 17 31 31 36 36" stroke="#7C2D12" strokeWidth="2" fill="none" />
          <circle cx="24" cy="24" r="17" stroke="#EA580C" strokeWidth="2" />
        </svg>
      );

    case 'agriculture':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <path d="M10 35C10 20 22 10 38 10C38 25 27 35 10 35Z" fill="#16A34A" />
          <path d="M10 35C17 28 24 22 33 15" stroke="#BBF7D0" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="15" cy="35" r="5" fill="#FACC15" />
          <circle cx="25" cy="37" r="4.5" fill="#EF4444" />
        </svg>
      );

    case 'animals':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <ellipse cx="13" cy="18" rx="4" ry="5.5" fill="#F59E0B" />
          <ellipse cx="21" cy="12" rx="4" ry="5.5" fill="#F59E0B" />
          <ellipse cx="29" cy="12" rx="4" ry="5.5" fill="#F59E0B" />
          <ellipse cx="36" cy="18" rx="4" ry="5.5" fill="#F59E0B" />
          <path
            d="M24 22C17 22 12 28 13.5 34.5C14.7 39 19.5 40 24 38.5C28.5 40 33.3 39 34.5 34.5C36 28 31 22 24 22Z"
            fill="#D97706"
          />
        </svg>
      );

    case 'construction':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <path d="M10 26C10 16.5 16.3 10 24 10C31.7 10 38 16.5 38 26H10Z" fill="#EAB308" />
          <rect x="21.5" y="9" width="5" height="14" rx="2" fill="#CA8A04" />
          <rect x="6" y="25" width="36" height="4.5" rx="2" fill="#FACC15" />
          <path d="M15 34L20 39M33 34L28 39" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'books':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="8" y="10" width="14" height="28" rx="2" fill="#2563EB" />
          <rect x="22" y="10" width="14" height="28" rx="2" fill="#3B82F6" />
          <rect x="11" y="14" width="8" height="2" rx="1" fill="#BFDBFE" />
          <rect x="25" y="14" width="8" height="2" rx="1" fill="#BFDBFE" />
          <rect x="14" y="28" width="24" height="9" rx="2" fill="#10B981" />
          <rect x="17" y="31.5" width="16" height="2" rx="1" fill="#ECFDF5" />
        </svg>
      );

    case 'jobs':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <path d="M18 14V11C18 9.9 18.9 9 20 9H28C29.1 9 30 9.9 30 11V14" stroke="#475569" strokeWidth="3" />
          <rect x="7" y="14" width="34" height="24" rx="4" fill="#0284C7" />
          <path d="M7 22C15 26 33 26 41 22V18C41 15.8 39.2 14 37 14H11C8.8 14 7 15.8 7 18V22Z" fill="#0EA5E9" />
          <rect x="21" y="22" width="6" height="5" rx="1.5" fill="#FDE047" />
        </svg>
      );

    case 'services':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <path
            d="M35.5 11.5C32.7 8.7 28.4 8.5 25.3 10.9L29.5 15.1L26.1 18.5L21.9 14.3C19.5 17.4 19.7 21.7 22.5 24.5C25.1 27.1 29.1 27.5 32.1 25.6L38.6 32.1C39.8 33.3 41.7 33.3 42.9 32.1C44.1 30.9 44.1 29 42.9 27.8L36.4 21.3C38.3 18.3 37.9 14.3 35.5 11.5Z"
            fill="#64748B"
          />
          <path d="M10 36L22 24" stroke="#00B53F" strokeWidth="5" strokeLinecap="round" />
          <circle cx="10" cy="36" r="4" fill="#15803D" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
          <rect x="8" y="8" width="32" height="32" rx="8" fill="#00B53F" />
        </svg>
      );
  }
};
