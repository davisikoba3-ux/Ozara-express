import { Listing } from '../types';

export const REVIEW_WINDOW_MS = 0;

export function isListingLive(listing: Listing, _now = Date.now()): boolean {
  return listing.status !== 'suspended';
}

export function isListingPendingReview(_listing: Listing, _now = Date.now()): boolean {
  return false;
}

export function formatRemainingReviewTime(_autoApproveAt?: number, _now = Date.now()): string {
  return 'Live';
}
