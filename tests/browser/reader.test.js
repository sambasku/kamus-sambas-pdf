import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { once } from 'node:events'

const mime = {
  '.html': 'text/html', '.css': 'text/css', '.wasm': 'application/wasm',
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.pdf': 'application/pdf'
}
let browser, url
const site = new URL('../../site/', import.meta.url)
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  try {
    const file = new URL(path === '/' ? 'index.html' : '.' + path, site)
    if (!file.href.startsWith(site.href)) throw Error()
    const body = await readFile(file)
    res.writeHead(200, {'Content-Type': mime[extname(file.pathname)] || 'application/octet-stream', 'X-Online': 'yes'})
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
})

before(async () => {
  browser = await chromium.launch({channel:'chrome'})
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = 'http://127.0.0.1:' + server.address().port
})
after(async () => {
  await browser?.close()
  server.close()
})

async function open(t, width = 1280) {
  const page = await browser.newPage({ viewport: {width, height:850}, reducedMotion:'reduce' })
  t.after(() => page.close())
  page.setDefaultTimeout(8000)
  await page.goto(url)
  await page.waitForSelector('option[value="65"]', {state:'attached'})
  assert.equal(await page.evaluate(() =>
    performance.getEntriesByType('resource').some(r => /pdfjs|\.pdf$/i.test(r.name))), false)
  return page
}

test('setelah PDF gagal, buka kembali atau coba lagi tanpa memuat ulang situs', async t => {
  const page = await open(t)
  let attempts = 0
  await page.route('**/*.pdf', route => ++attempts < 3 ? route.abort() : route.continue())
  await page.click('#read')
  await page.waitForSelector('#book button')
  await page.click('nav button')
  await page.click('#read')
  await page.click('#book button')
  await page.waitForSelector('[data-page="1"] canvas')
  assert.equal(attempts, 3)
})

for (const width of [375, 1280]) {
  test('navigasi, cache, tema, pencarian dan zoom pada lebar ' + width, async t => {
    const page = await open(t, width)
    await page.click('#read')
    await page.waitForSelector('#book canvas')
    await page.click('#next')
    await page.waitForSelector('[data-page="2"]')
    assert.equal(await page.locator('#book canvas').count(), width === 375 ? 1 : 2)
    const original = await page.locator('#book canvas').first().elementHandle()
    await page.click('#prev')
    await page.waitForSelector('[data-page="1"]')
    await page.click('#next')
    await page.waitForSelector('[data-page="2"]')
    assert.ok(await original.evaluate(canvas => canvas.isConnected))
    await page.click('nav .theme')
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
    await page.fill('input', 'abang')
    await page.waitForSelector('mark.active')
    const height = await page.locator('#book canvas').first().evaluate(c => c.height)
    await page.click('#zoom')
    await page.waitForFunction(h => document.querySelector('#book canvas').height > h, height)
    await page.fill('input', 'xyzzyxyzzy')
    await page.waitForSelector('text=Tidak ditemukan')
  })
}

test('tarikan pendek dibatalkan tanpa mengganti halaman', async t => {
  const page = await open(t)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.click('#read')
  await page.waitForSelector('#book canvas')
  await page.mouse.move(800, 400)
  await page.mouse.down()
  await page.mouse.move(782, 400)
  await page.waitForSelector('.turn')
  await page.mouse.up()
  await page.waitForSelector('.turn', {state:'detached'})
  assert.equal(await page.locator('.sheet').getAttribute('data-page'), '1')
})

test('edisi tersimpan bisa dibaca offline tanpa mengunduh PDF dua kali', async t => {
  const page = await open(t)
  let downloads = 0
  page.on('request', req => { if (req.url().endsWith('.pdf')) downloads++ })
  await page.click('#read')
  await page.waitForSelector('canvas')
  await page.waitForFunction(async () => {
    const metadata = await caches.open('sambasku-edition')
    return !!(await metadata.match('offline.json')) && !!navigator.serviceWorker.controller
  })
  assert.equal(downloads, 1)
  await page.context().setOffline(true)
  const offline = await page.reload()
  assert.equal(offline.fromServiceWorker(), true)
  await page.waitForSelector('option[value="65"]', {state:'attached'})
  await page.click('#read')
  await page.waitForSelector('canvas')
  await page.fill('input', 'abang')
  await page.waitForSelector('mark.active')
  await page.context().setOffline(false)
  // Ubah salinan HTML lokal. Saat jaringan kembali, HTML server harus menang.
  await page.evaluate(async () => {
    const metadata = await caches.open('sambasku-edition')
    const name = await (await metadata.match('offline.json')).text()
    const cache = await caches.open(name)
    await cache.put('./', new Response('edisi lama'))
  })
  const online = await page.goto(url)
  assert.equal(online.headers()['x-online'], 'yes')
  await page.waitForSelector('#read')
})

test('navigasi cepat mempertahankan tujuan terbaru dan cache tetap terbatas', async t => {
  const page = await open(t)
  await page.click('#read')
  await page.waitForSelector('canvas')
  const cover = await page.locator('#book canvas').elementHandle()
  await page.evaluate(() => {
    const select = document.querySelector('select')
    for (const option of [...select.options].reverse()) {
      if (!option.value || option.value === '0') continue
      select.value = option.value
      select.dispatchEvent(new Event('change'))
    }
  })
  await page.waitForSelector('[data-page="3"]')
  for (let n = 4; n <= 20; n += 2) {
    await page.click('#next')
    await page.waitForSelector('[data-page="' + n + '"]')
  }
  await page.selectOption('select', '0')
  await page.waitForSelector('[data-page="1"]')
  assert.equal(await cover.evaluate(c => c.isConnected), false)
})
