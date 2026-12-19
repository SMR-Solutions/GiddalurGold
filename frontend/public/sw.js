// Minimal service worker to enable native PWA installation without caching API responses.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Let the browser/Next.js handle network requests normally so rates and showrooms stay live.
});
