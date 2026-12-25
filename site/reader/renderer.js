import { PageCache } from './cache.js'

export function createRenderer(pdf, go) {
  const cache = new PageCache((navigator.deviceMemory <= 4 ? 24 : 48) * 1024 ** 2)
  async function sheet(number, width, height, zoom, signal) {
    signal.throwIfAborted()
    const key = [number, width, height, zoom].join(':')
    const cached = cache.get(key)
    if (cached) return cached
    const page = await pdf.getPage(number)
    signal.throwIfAborted()
    const base = page.getViewport({ scale: 1 })
    const scale = Math.min(width / base.width, height / base.height) * (zoom ? 2 : 1)
    const viewport = page.getViewport({ scale })
    const ratio = Math.min(2, 3600 / viewport.height)
    const div = document.createElement('div')
    div.className = 'sheet'
    div.dataset.page = number
    div.viewport = viewport
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width * ratio)
    canvas.height = Math.ceil(viewport.height * ratio)
    canvas.style.width = viewport.width + 'px'
    canvas.style.height = viewport.height + 'px'
    canvas.setAttribute('aria-label', 'Halaman ' + number)
    div.append(canvas)
    for (const annotation of await page.getAnnotations()) {
      if (!annotation.dest) continue
      const [x, y, x2, y2] = viewport.convertToViewportRectangle(annotation.rect)
      const anchor = document.createElement('button')
      anchor.className = 'jump'
      anchor.setAttribute('aria-label', 'Buka bagian kamus')
      Object.assign(anchor.style, {
        left: Math.min(x, x2) + 'px', top: Math.min(y, y2) + 'px',
        width: Math.abs(x2 - x) + 'px', height: Math.abs(y2 - y) + 'px'
      })
      anchor.onclick = async () => {
        const dest = typeof annotation.dest === 'string' ? await pdf.getDestination(annotation.dest) : annotation.dest
        if (dest) go(1 + await pdf.getPageIndex(dest[0]))
      }
      div.append(anchor)
    }
    signal.throwIfAborted()
    const task = page.render({ canvasContext: canvas.getContext('2d'), viewport,
      transform: [ratio, 0, 0, ratio, 0, 0] })
    const cancel = () => task.cancel()
    signal.addEventListener('abort', cancel, { once: true })
    try {
      await task.promise
      signal.throwIfAborted()
      cache.put(key, div, canvas.width * canvas.height * 4)
      return div
    } finally {
      signal.removeEventListener('abort', cancel)
    }
  }

  return { sheet, clear: () => cache.clear() }
}
