const cacheName = 'mahora-shell-v14';
const shell = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'model.js',
  'periods.js',
  'merge.js',
  'dates.js',
  'language.js',
  'screen.js',
  'vazirmatn.woff2',
  'vazirmatn-license.txt',
  'icons.js',
  'views.js',
  'vault.js',
  'summary.js',
  'recovery.js',
  'reminders.js',
  'patterns.js',
  'comparison.js',
  'dawn.jpg',
  'mark.svg',
  'icon-192.png',
  'icon-512.png',
  'manifest.webmanifest',
];
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: 'window' });
      const existing = tabs.find((tab) => tab.url.startsWith(self.registration.scope));
      if (existing) return existing.focus();
      return self.clients.openWindow('./');
    })(),
  );
});
self.addEventListener('install', (event) =>
  event.waitUntil(caches.open(cacheName).then((c) => c.addAll(shell))),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith('mahora-shell-') && name !== cacheName) await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  if (event.request.method === 'GET' && new URL(event.request.url).origin === self.location.origin)
    event.respondWith(
      caches
        .open(cacheName)
        .then(
          async (c) => (await c.match(event.request, { ignoreSearch: true })) || fetch(event.request),
        ),
    );
});
