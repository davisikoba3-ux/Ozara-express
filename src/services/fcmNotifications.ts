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
    return `Ozara Android APK (${Capacitor.getPlatform()})`;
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
          message: 'Notification permission denied. Enable it in Android Settings → Apps → Ozara Express.',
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
          message: 'Could not get Android FCM token. Make sure google-services.json is placed in android/app/.',
        };
      }

      return {
        ok: true,
        platform: 'android',
        token,
        message: 'Outside Android push notifications (FCM) enabled!',
      };
    } catch {
      return {
        ok: false,
        platform: 'android',
        reason: 'error',
        message: 'Failed to register Android FCM push notifications.',
      };
    }
  }

  // 2. Web / Browser background push path (Firebase Messaging + Service Worker)
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return {
      ok: false,
      platform: 'web',
      reason: 'unsupported',
      message: 'This browser does not support push notifications. Install the Android APK for native FCM alerts.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      platform: 'web',
      reason: 'denied',
      message: 'Notifications blocked by browser. Allow notifications in site settings.',
    };
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    return {
      ok: false,
      platform: 'web',
      reason: 'unsupported',
      message: 'Background FCM is not supported in this browser view. Use Chrome or the Android APK.',
    };
  }

  const vapidKey = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim();
  if (!vapidKey) {
    return {
      ok: false,
      platform: 'web',
      reason: 'missing_vapid',
      message:
        'Browser notification permission granted. Add VITE_FIREBASE_VAPID_KEY from Firebase Console for background Web FCM, or build the Android APK with google-services.json.',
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
        message: 'No FCM token returned. Verify your VITE_FIREBASE_VAPID_KEY in Firebase Console.',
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
      message: 'Real outside FCM notifications enabled on this device!',
    };
  } catch {
    return {
      ok: false,
      platform: 'web',
      reason: 'error',
      message: 'Could not complete FCM setup. Check your VAPID key and HTTPS connection.',
    };
  }
}
