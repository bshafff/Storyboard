self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.delete('ugc-ai-v2')));
self.addEventListener('fetch', () => {});
