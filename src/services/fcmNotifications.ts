import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { doc, setDoc } from 'firebase/firestore';
import { app, db, handleFirestoreError, OperationType } from '../firebase';

export type FcmEnableResult =
  | {
      ok: true;
      platform: 'android' | 'web';
      token: string | null;
      message: string;
    }
  | {
      ok: false;
      platform: 'android' | 'web';
      reason: 'denied' | 'unsupported' | 'missing_vapid' | 'error';
      message: string;
    };

function makeTokenDocId(userId: string, token: string): string {
  // Deterministic safe document ID <= 128 chars matching ^[a-zA-Z0-9_-]+$
  let hash = 2166136261;
  for (let i = 0; i < token.length; i++) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  return `fcm_${safeUid}_${(hash >>> 0).toString(36)}`;
}

function getDeviceLabel(): string {
  if (Capacitor.isNativePlatform()) {
    return 'Ozara Android App';
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/Android/i.test(ua)) return 'Android Browser';
  if (/iPhone|iPad/i.test(ua)) return 'iOS Browser';
  return 'Web Browser';
}

export async function saveFcmTokenToFirestore(
  userId: string,
  token: string,
  platform: 'android' | 'web'
): Promise<void> {
  const tokenId = makeTokenDocId(userId, token);
  const now = Date.now();
  try {
    await setDoc(
      doc(db, 'fcm_tokens', tokenId),
      {
        userId,
        token: token.slice(0, 512),
        platform,
        deviceLabel: getDeviceLabel().slice(0, 100),
        enabled: true,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `fcm_tokens/${tokenId}`);
  }
}

export function isNativeAndroidApk(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

/**
 * Registers real outside-the-app FCM push notifications on:
 *  - Native Android APK via @capacitor/push-notifications + high-importance channel
 *  - Web browsers via Firebase Cloud Messaging + /firebase-messaging-sw.js
 */
export async function enableFcmPushNotifications(
  userId: string,
  onForegroundAlert?: (title: string, body: string) => void
): Promise<FcmEnableResult> {
  // 1. Native Android APK path (real Google Play Services FCM)
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await PushNotifications.requestPermissions();
      if (perm.receive !== 'granted') {
        return {
          ok: false,
          platform: 'android',
          reason: 'denied',
          message: 'Please allow notifications in your phone Settings for Ozara Express.',
        };
      }

      // High-importance channel ensures outside heads-up notifications with sound & vibration
      await PushNotifications.createChannel({
        id: 'ozara_alerts',
        name: 'Ozara Express Alerts',
        description: 'Orders, rides, buyer requests, chats, and rider approvals',
        importance: 5,
        visibility: 1,
        sound: 'default',
        vibration: true,
        lights: true,
      }).catch(() => {});

      const tokenPromise = new Promise<string | null>((resolve) => {
        let settled = false;
        const finish = (val: string | null) => {
          if (!settled) {
            settled = true;
            resolve(val);
          }
        };

        PushNotifications.addListener('registration', async (reg) => {
          if (reg.value) {
            await saveFcmTokenToFirestore(userId, reg.value, 'android').catch(() => {});
            finish(reg.value);
          } else {
            finish(null);
          }
        });

        PushNotifications.addListener('registrationError', () => {
          finish(null);
        });

        setTimeout(() => finish(null), 10000);
      });

      PushNotifications.addListener('pushNotificationReceived', (notif) => {
        onForegroundAlert?.(
          notif.title || 'Ozara Express',
          notif.body || 'You have a new update.'
        );
      });

      await PushNotifications.register();
      const token = await tokenPromise;

      if (!token) {
        return {
          ok: false,
          platform: 'android',
          reason: 'error',
          message: 'Could not turn on phone alerts right now. Please try again shortly.',
        };
      }

      return {
        ok: true,
        platform: 'android',
        token,
        message: 'Phone alerts are now turned on!',
      };
    } catch {
      return {
        ok: false,
        platform: 'android',
        reason: 'error',
        message: 'Could not turn on phone alerts right now. Please try again.',
      };
    }
  }

  // 2. Web / Browser background push path (Firebase Messaging + Service Worker)
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return {
      ok: false,
      platform: 'web',
      reason: 'unsupported',
      message: 'Alerts are not supported on this browser. Try opening Ozara Express in Chrome.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      platform: 'web',
      reason: 'denied',
      message: 'Please allow notifications in your browser settings to get alerts.',
    };
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    return {
      ok: false,
      platform: 'web',
      reason: 'unsupported',
      message: 'Phone alerts are not available in this view. Try opening in Chrome.',
    };
  }

  const vapidKey = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim();
  if (!vapidKey) {
    return {
      ok: false,
      platform: 'web',
      reason: 'missing_vapid',
      message: 'Notifications are allowed! You will see new updates inside Ozara Express right away.',
    };
  }

  try {
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      return {
        ok: false,
        platform: 'web',
        reason: 'error',
        message: 'Could not turn on alerts right now. Please try again in a moment.',
      };
    }

    await saveFcmTokenToFirestore(userId, token, 'web');

    onMessage(messaging, (payload) => {
      onForegroundAlert?.(
        payload.notification?.title || 'Ozara Express',
        payload.notification?.body || 'You have a new update.'
      );
    });

    return {
      ok: true,
      platform: 'web',
      token,
      message: 'Phone alerts are now turned on for this device!',
    };
  } catch {
    return {
      ok: false,
      platform: 'web',
      reason: 'error',
      message: 'Could not turn on alerts right now. Please try again.',
    };
  }
}
