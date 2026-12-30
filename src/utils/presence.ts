import { Condition } from '../types';

export interface PresenceDisplay {
  label: string;
  isOnline: boolean;
}

export function formatLastSeen(
  lastSeenMs?: number,
  isVerified = true
): PresenceDisplay {
  if (typeof lastSeenMs === 'number' && lastSeenMs > 0) {
    const diffMs = Math.max(0, Date.now() - lastSeenMs);
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 10) {
      return { label: 'Online now', isOnline: true };
    }
    if (diffMins < 60) {
      return { label: `Last seen ${diffMins}m ago`, isOnline: false };
    }
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) {
      return { label: `Last seen ${diffHours}h ago`, isOnline: false };
    }
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) {
      return { label: 'Last seen yesterday', isOnline: false };
    }
    if (diffDays < 30) {
      return { label: `Last seen ${diffDays}d ago`, isOnline: false };
    }
    const dateLabel = new Date(lastSeenMs).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    return { label: `Last seen ${dateLabel}`, isOnline: false };
  }

  return {
    label: isVerified ? 'Active today' : 'Recently active',
    isOnline: false,
  };
}

export function createPostedDateLabel(date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatProductSpent(
  productAge?: string,
  condition?: Condition
): string {
  const raw = (productAge || '').trim();
  if (!raw || raw.toLowerCase() === 'brand new' || raw.toLowerCase() === 'brand new (unused)') {
    return condition === 'Used' ? 'Used · Time unknown' : 'Brand New (Unused)';
  }
  if (raw.toLowerCase().includes('used')) {
    return raw;
  }
  return `${raw} used`;
}
