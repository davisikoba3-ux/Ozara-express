import { useEffect } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export interface UserPresenceRecord {
  id: string;
  userId: string;
  displayName: string;
  isAdmin: boolean;
  isRider: boolean;
  isOnline: boolean;
  lastSeenAt: number;
  updatedAt: number;
}

const HEARTBEAT_MS = 2 * 60 * 1000; // 2 minutes (quota-friendly)
const ONLINE_WINDOW_MS = 5 * 60 * 1000; // Considered online if active within 5 min

export function isPresenceOnline(rec: Partial<UserPresenceRecord> | null | undefined): boolean {
  if (!rec || !rec.isOnline) return false;
  const last = typeof rec.lastSeenAt === 'number' ? rec.lastSeenAt : 0;
  return Date.now() - last < ONLINE_WINDOW_MS;
}

export function formatPresenceTime(lastSeenAt?: number): string {
  if (!lastSeenAt) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - lastSeenAt) / 1000));
  if (diffSec < 60) return 'Active now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(lastSeenAt).toLocaleDateString();
}

interface UseUserPresenceOptions {
  userUid: string | null;
  displayName: string;
  isAdmin: boolean;
  isRider: boolean;
}

export function useUserPresence({
  userUid,
  displayName,
  isAdmin,
  isRider,
}: UseUserPresenceOptions) {
  useEffect(() => {
    if (!userUid) return;

    const cleanName = (displayName || 'Ozara Member').trim().slice(0, 100) || 'Ozara Member';

    const writePresence = (online: boolean) => {
      const now = Date.now();
      setDoc(
        doc(db, 'presence', userUid),
        {
          userId: userUid,
          displayName: cleanName,
          isAdmin: Boolean(isAdmin),
          isRider: Boolean(isRider),
          isOnline: online,
          lastSeenAt: now,
          updatedAt: now,
        },
        { merge: true }
      ).catch(() => {
        // Ignore transient offline/unauth write errors on teardown
      });
    };

    writePresence(true);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        writePresence(true);
      }
    }, HEARTBEAT_MS);

    const handleVisibility = () => {
      writePresence(document.visibilityState === 'visible');
    };

    const handleBeforeUnload = () => {
      writePresence(false);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      writePresence(false);
    };
  }, [userUid, displayName, isAdmin, isRider]);
}
