// Build-specific app shell. Never cache API responses or personal navigation URLs.
const BUILD_ID = '__BUILD_ID__'
const CACHE_NAME = 'okifit-pwa-' + BUILD_ID
const SHELL = /*__PRECACHE__*/ []
const allowed = new Set(SHELL)
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    if (!SHELL.length) throw new Error('PWA precache was not generated')
    const cache = await caches.open(CACHE_NAME)
    try {
      await cache.addAll(SHELL.map(path => new Request(path, {cache:'reload',credentials:'same-origin'})))
    } catch (error) {
      await caches.delete(CACHE_NAME)
      throw error
    }
  })())
})
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting())
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    const prior = keys.filter(key => key.startsWith('okifit-pwa-') && key !== CACHE_NAME).slice(-1)
    await Promise.all(keys.filter(key => (key.startsWith('oakifit-v') || key.startsWith('okifit-pwa-')) && key !== CACHE_NAME && !prior.includes(key)).map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname === '/api' || url.pathname.startsWith('/api/') || url.pathname === '/healthz') return
  if (request.mode === 'navigate') {
    const path = ['/terms.html','/privacypolicy.html'].includes(url.pathname) ? url.pathname : '/index.html'
    event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(path)).then(response => response || fetch(request)))
    return
  }
  if (allowed.has(url.pathname) && !url.search) {
    event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(url.pathname)).then(response => response || fetch(request)))
  } else if (url.pathname.startsWith('/assets/') && !url.search) {
    event.respondWith(caches.match(request).then(response => response || fetch(request)))
  }
})
