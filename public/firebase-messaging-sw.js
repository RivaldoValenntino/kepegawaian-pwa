/* eslint-disable no-restricted-globals */
/**
 * Dedicated Service Worker for Firebase Cloud Messaging Web Push.
 * Registered under scope '/firebase-cloud-messaging-push-scope' so it never conflicts
 * with Workbox offline caching ('/sw.js').
 */

const ROUTE_ALIAS = {
  DASHBOARD: '/tabs/beranda',
  NOTIFIKASI: '/notifikasi',
  PENGUMUMAN: '/pengumuman',
  CUTI: '/pengajuan-izin',
  IZIN: '/pengajuan-izin',
  '/cuti': '/pengajuan-izin',
  '/izin': '/pengajuan-izin',
  'RIWAYAT-ABSEN': '/riwayat-absen',
  'ABSEN-LEMBUR': '/absen-lembur',
  'BERKAS-PEGAWAI': '/berkas-pegawai',
};

function resolveNotificationTarget(rawRoute) {
  if (!rawRoute || typeof rawRoute !== 'string') return '/notifikasi';
  const trimmed = rawRoute.trim();
  if (!trimmed) return '/notifikasi';
  if (ROUTE_ALIAS[trimmed]) return ROUTE_ALIAS[trimmed];
  const upper = trimmed.toUpperCase();
  if (ROUTE_ALIAS[upper]) return ROUTE_ALIAS[upper];
  if (trimmed.startsWith('/')) return trimmed;
  return '/notifikasi';
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'SITAMPAN', body: event.data.text() } };
  }

  const notif = payload.notification || {};
  const data = payload.data || {};
  const title = notif.title || data.title || 'SITAMPAN Tirta Kahuripan';
  const body = notif.body || data.body || 'Anda memiliki notifikasi kepegawaian baru.';
  const targetRoute = resolveNotificationTarget(data.route || data.navigationId);

  const options = {
    body,
    icon: notif.icon || '/icon-192x192.png',
    badge: '/icon-192x192.png',
    image: notif.image || undefined,
    data: {
      route: targetRoute,
      raw: data,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const route =
    (event.notification && event.notification.data && event.notification.data.route) ||
    '/notifikasi';
  const targetUrl = new URL(route, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          if ('navigate' in client) {
            void client.navigate(targetUrl);
          }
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
