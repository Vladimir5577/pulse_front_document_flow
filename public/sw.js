self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Пустой fetch: Chrome ставит сайт как приложение, а не ярлык.
// respondWith(fetch()) нельзя — буферизует same-origin SSE, подписка Mercure висит, колокольчик не обновляется.
self.addEventListener('fetch', () => {});

function targetUrl(link) {
  try {
    const url = new URL(link || '/', self.location.origin);
    if (url.origin !== self.location.origin) return `${self.location.origin}/`;
    return url.href;
  } catch {
    return `${self.location.origin}/`;
  }
}

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let data = {};
    try {
      data = event.data ? event.data.json() : {};
    } catch {
      data = {};
    }
    const many = Number(data.count) > 1;
    const title = many ? 'Новые уведомления на pulse' : (data.title || 'Новое уведомление');
    const tag = many || data.id == null ? 'many' : String(data.id);
    await self.registration.showNotification(title, {
      body: many ? undefined : (data.body || undefined),
      tag,
      icon: '/logo/icon-192.png',
      data: many
        ? { link: '/notifications', id: null }
        : { link: data.link || null, id: data.id ?? null },
    });
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      client.postMessage({ type: 'notifications-ping' });
    }
    const looking = windows.some((client) => client.focused && client.visibilityState === 'visible');
    if (!looking) return;
    // ponytail: закрываем сразу, но показ уже засчитан — иначе Chrome рисует заглушку и может отключить подписку.
    const shown = await self.registration.getNotifications({ tag });
    shown.forEach((notification) => notification.close());
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const client = windows.find((item) => 'focus' in item);
      if (client) {
        await client.focus();
        client.postMessage({ type: 'notification-click', id: data.id ?? null, link: data.link || null });
        return;
      }
      await self.clients.openWindow(targetUrl(data.link));
    })(),
  );
});
