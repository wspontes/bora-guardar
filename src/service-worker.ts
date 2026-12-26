/**
 * Service Worker for Bora Guardar PWA
 * 
 * This SW provides:
 * 1. Offline cache for the app shell
 * 2. Push notification support (if needed later)
 * 3. Background sync for deposits (if needed)
 */

const CACHE_NAME = 'bora-guardar-v1'
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/src/main.tsx',
  '/src/index.css',
]

// Install event - pre-cache essential files
self.addEventListener('install', (event: Event) => {
  const installPromise = caches.open(CACHE_NAME).then((cache) => {
    return cache.addAll(PRECACHE_URLS)
  })

  event.waitUntil(installPromise)
})

// Activate event - clean up old caches
self.addEventListener('activate', (event: Event) => {
  const cleanUpPromise = caches.keys().then((cacheNames) => {
    return Promise.all(
      cacheNames.map((cacheName) => {
        if (cacheName !== CACHE_NAME && cacheName.startsWith('bora-guardar')) {
          return caches.delete(cacheName)
        }
      })
    )
  })

  event.waitUntil(cleanUpPromise)

// Take control of all pages immediately
  self.clients.claim()
})

// Fetch event - serve from cache, fall back to network
self.addEventListener('fetch', (event: FetchEvent) => {
  // Skip cross-origin requests (Supabase, etc.)
  if (!event.request.url.startsWith(self.location.origin)) {
    return
  }

  const fetchPromise = caches.match(event.request).then((cachedResponse) => {
    if (cachedResponse) {
      return cachedResponse
    }

    // Try network, and put a copy in cache
    return fetch(event.request).then((networkResponse) => {
      // Don't cache if not a valid response
      if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
        return networkResponse
      }

      // Clone the response - a response can only be consumed once
      const responseToClone = networkResponse.clone()

      caches.open(CACHE_NAME).then((cache) => {
        cache.put(event.request, responseToClone)
      })

      return networkResponse
    })
  })

  event.respondWith(fetchPromise)
})