self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open('ugc-ai-v2').then((cache) => cache.addAll(['/', '/index.html', '/manifest.json']))
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || e.request.url.includes('/api/')) return;
  e.respondWith(caches.match(e.request).then((res) => res || fetch(e.request)));
});
