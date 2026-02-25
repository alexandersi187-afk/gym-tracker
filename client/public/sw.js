// GymTracker Service Worker — Background Notification Support
// Handles SHOW_NOTIFICATION messages from the main thread and
// displays them even when the app tab is not focused.

const CACHE_NAME = 'gymtracker-v1';

// ─── Install & Activate ───────────────────────────────────────────────────────

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

// ─── Message handler (from main thread) ──────────────────────────────────────

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, ...options } = event.data.payload;
    event.waitUntil(
      self.registration.showNotification(title, {
        ...options,
        icon: options.icon || '/icons/icon-192.png',
        badge: '/icons/icon-72.png',
      })
    );
  }

  if (event.data && event.data.type === 'SCHEDULE_REMINDER') {
    // Store reminder schedule in IndexedDB or just acknowledge
    // Actual scheduling is handled by the main thread via setTimeout/setInterval
    event.source?.postMessage({ type: 'REMINDER_SCHEDULED', ok: true });
  }
});

// ─── Notification click handler ───────────────────────────────────────────────

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const url = event.notification.data?.url || '/';
  const action = event.action;

  if (action === 'snooze_30') {
    // Snooze: re-show after 30 seconds
    event.waitUntil(
      new Promise((resolve) => {
        setTimeout(() => {
          self.registration.showNotification(event.notification.title, {
            body: event.notification.body,
            icon: event.notification.icon,
            tag: event.notification.tag + '-snoozed',
          }).then(resolve);
        }, 30000);
      })
    );
    return;
  }

  if (action === 'snooze_60') {
    event.waitUntil(
      new Promise((resolve) => {
        setTimeout(() => {
          self.registration.showNotification(event.notification.title, {
            body: event.notification.body,
            icon: event.notification.icon,
            tag: event.notification.tag + '-snoozed',
          }).then(resolve);
        }, 60000);
      })
    );
    return;
  }

  // Default: open the app
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(url);
      }
    })
  );
});

// ─── Push event (for future Web Push support) ─────────────────────────────────

self.addEventListener('push', (event) => {
  if (!event.data) return;
  try {
    const data = event.data.json();
    event.waitUntil(
      self.registration.showNotification(data.title || 'GymTracker', {
        body: data.body || '',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-72.png',
        tag: data.tag || 'push',
        data: data.data || {},
      })
    );
  } catch {}
});
