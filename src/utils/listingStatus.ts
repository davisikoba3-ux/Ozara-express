import { Listing } from '../types';

export const REVIEW_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours

export function isListingLive(listing: Listing, now = Date.now()): boolean {
  if (listing.status === 'suspended') return false;
  if (listing.status === 'pending') {
    return typeof listing.autoApproveAt === 'number' && now >= listing.autoApproveAt;
  }
  return true;
}

export function isListingPendingReview(listing: Listing, now = Date.now()): boolean {
  if (listing.status !== 'pending') return false;
  if (typeof listing.autoApproveAt === 'number' && now >= listing.autoApproveAt) {
    return false;
  }
  return true;
}

export function formatRemainingReviewTime(autoApproveAt?: number, now = Date.now()): string {
  if (typeof autoApproveAt !== 'number') return 'Within 2h';
  const diffMs = autoApproveAt - now;
  if (diffMs <= 0) return 'Going live now';
  const totalMins = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${mins}m`;
}
