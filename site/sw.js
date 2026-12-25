// Jaringan selalu diutamakan. Gunakan salinan lokal hanya jika koneksi gagal.
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  event.respondWith(fetch(request).catch(async error => {
    const metadata = await caches.open('sambasku-edition')
    const current = await metadata.match(new URL('offline.json', self.location.href))
    if (!current) throw error
    const cache = await caches.open(await current.text())
    if (url.pathname.endsWith('/index.html')) url.pathname = url.pathname.slice(0, -10)
    const response = await cache.match(url, {ignoreSearch:true})
    if (!response) throw error
    return response
  }))
})
