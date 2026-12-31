/* eslint-disable no-undef */
// Firebase Cloud Messaging background service worker for outside-the-app alerts.
importScripts('https://www.gstatic.com/firebasejs/11.1.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.1.0/firebase-messaging-compat.js');

// Public Firebase client identifiers (matching firebase-applet-config.json)
firebase.initializeApp({
  apiKey: 'AIzaSyAQJi1FOlrQhGqr3d_57k8KNf9qQBTATtw',
  authDomain: 'gen-lang-client-0225934871.firebaseapp.com',
  projectId: 'gen-lang-client-0225934871',
  storageBucket: 'gen-lang-client-0225934871.firebasestorage.app',
  messagingSenderId: '979625756336',
  appId: '1:979625756336:web:da4e01692896e4361f1d75',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || payload.data?.title || 'Ozara Express';
  const options = {
    body: payload.notification?.body || payload.data?.body || 'You have a new marketplace alert.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.data?.tag || 'ozara-fcm-alert',
    data: {
      url: payload.data?.url || '/',
    },
  };
  self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
