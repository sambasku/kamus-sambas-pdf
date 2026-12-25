// Simpan satu edisi lengkap sesudah unduhan pembaca selesai.
// PDF diambil dari PDF.js agar tidak ada permintaan PDF kedua.
export async function saveEdition(pdf, url) {
  if (!navigator.onLine || !navigator.serviceWorker || !window.caches || navigator.connection?.saveData) return
  await pdf.getDownloadInfo()
  const manifest = await fetch('offline.json', {cache: 'no-cache'})
  if (!manifest.ok) return
  const { version, assets, pdf: expected } = await manifest.json()
  const prefix = 'sambasku-reader-'
  const name = prefix + version
  const registration = await navigator.serviceWorker.register('sw.js')
  await navigator.serviceWorker.ready
  const metadata = await caches.open('sambasku-edition')
  const key = new URL('offline.json', location.href)
  const current = await metadata.match(key)
  if (await current?.text() === name && await caches.has(name)) return

  const data = await pdf.getData()
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  const actual = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
  if (actual !== expected || !registration.active) return
  const cache = await caches.open(name)
  await cache.addAll(assets.map(path =>
    new Request(path === 'index.html' ? './' : path, { cache: 'no-cache' })))
  await cache.put(url, new Response(data, {headers: {'Content-Type': 'application/pdf'}}))
  // Pembaca offline memakai edisi sebelumnya sampai semua berkas siap.
  await metadata.put(key, new Response(name))
  for (const other of await caches.keys()) {
    if (other.startsWith(prefix) && other !== name) await caches.delete(other)
  }
}
