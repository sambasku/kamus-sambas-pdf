import { flip } from './flip.js'
const $ = selector => document.querySelector(selector)
const dialog = $('dialog')
const letters = $('select')
const link = $('#read')
const viewer = $('#viewer')
const book = $('#book')
const input = $('input')
const wide = matchMedia('(min-width: 761px)')
let kamus, pdf, loading, indexing
let current = 1, first = 1, last = 1, zoom = false, generation = 0
let hits = [], selected = -1, queryVersion = 0
const text = []

async function loadBook() {
  const lib = await import('./pdfjs/pdf.min.mjs')
  lib.GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.min.mjs', import.meta.url).href
  pdf = await lib.getDocument(link.href).promise
}

function fail(error) {
  console.error(error)
  book.textContent = 'Halaman gagal dimuat. Pilih PDF.'
}

async function sheet(number, width, height) {
  const page = await pdf.getPage(number)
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
  await page.render({ canvasContext: canvas.getContext('2d'), viewport,
    transform: [ratio, 0, 0, ratio, 0, 0] }).promise
  return div
}

let turning = false
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

async function draw(page, direction = 0, drag) {
  const id = ++generation
  const valid = () => id === generation && dialog.open
  if (!pdf || !valid()) return
  const spread = wide.matches
  const start = kamus.first_page(page, spread)
  const end = spread && start > 1 ? Math.min(start + 1, pdf.numPages) : start
  const pages = start === end ? [start] : [start, end]
  const width = (viewer.clientWidth - 2 * parseFloat(getComputedStyle(viewer).padding) - 2) / pages.length
  const height = viewer.clientHeight - 24
  const sheets = await Promise.all(pages.map(n => sheet(n, width, height)))
  if (!valid() || drag?.cancel) return
  if (direction && !reduced.matches && !zoom && book.querySelector('canvas')) {
    await flip(viewer, book, sheets, direction, spread, drag, valid)
    if (!valid() || drag?.cancel) return
  }
  current = page
  first = start
  last = end
  $('#pages').textContent = pages.join('–') + ' / ' + pdf.numPages
  $('#prev').disabled = first === 1
  $('#next').disabled = last === pdf.numPages
  $('dialog a').href = link.href + '#page=' + current
  book.replaceChildren(...sheets)
  viewer.scrollTo(0, 0)
  highlight()
}

function go(page) {
  draw(page).catch(fail)
}

async function turn(direction, drag) {
  if (!pdf || turning) return
  const page = direction > 0 ? last + 1 : first - 1
  if (page < 1 || page > pdf.numPages) return
  turning = true
  try {
    await draw(page, direction, drag)
    if (page === current) letters.value = ''
  } catch (error) {
    fail(error)
  } finally {
    turning = false
  }
}

const normalize = value => value.toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ')

async function indexPages() {
  for (let n = 3; n < pdf.numPages; n++) {
    const page = await pdf.getPage(n)
    const content = await page.getTextContent()
    for (const item of content.items) {
      // Abaikan kepala dan kaki halaman pada templat kamus.
      if (item.transform && (item.transform[5] < 42 || item.transform[5] > page.view[3] - 42)) continue
      if (item.str?.trim()) text.push({ number: n, item, value: normalize(item.str) })
    }
  }
}

function highlight() {
  book.querySelectorAll('mark').forEach(mark => mark.remove())
  for (const div of book.children) {
    const view = div.viewport
    if (!view) continue
    for (const hit of hits) {
      if (hit.number !== Number(div.dataset.page)) continue
      const { item, offset, length, value } = hit
      const [x, y] = view.convertToViewportPoint(item.transform[4], item.transform[5])
      const h = item.height * view.scale
      const unit = item.width * view.scale / value.length
      const mark = document.createElement('mark')
      Object.assign(mark.style, { left: x + offset * unit + 'px', top: y - h + 'px',
        width: unit * length + 'px', height: h * 1.25 + 'px' })
      div.append(mark)
      if (hit === hits[selected]) {
        mark.className = 'active'
        if (zoom) mark.scrollIntoView({ block: 'center', inline: 'center' })
      }
    }
  }
}

function choose(delta) {
  if (!hits.length) return
  selected = (selected + delta + hits.length) % hits.length
  $('output').textContent = (selected + 1) + '/' + hits.length
  const page = hits[selected].number
  letters.value = ''
  go(page)
}

async function search() {
  const version = ++queryVersion
  const query = normalize(input.value.trim())
  hits = []
  selected = -1
  $('#up').disabled = $('#down').disabled = true
  $('output').textContent = query ? 'Mencari…' : ''
  highlight()
  if (!query) return
  await loading
  await (indexing ??= indexPages())
  if (version !== queryVersion) return
  for (const row of text) {
    let offset = row.value.indexOf(query)
    while (offset !== -1) {
      hits.push({ ...row, offset, length: query.length })
      offset = row.value.indexOf(query, offset + query.length)
    }
  }
  if (!hits.length) {
    $('output').textContent = 'Tidak ditemukan'
    return
  }
  $('#up').disabled = $('#down').disabled = false
  choose(1)
}

input.oninput = () => search().catch(fail)
$('form').onsubmit = event => { event.preventDefault(); choose(1) }
$('#up').onclick = () => choose(-1)
$('#prev').onclick = () => turn(-1)
$('#next').onclick = () => turn(1)
$('#zoom').onclick = () => {
  zoom = !zoom
  viewer.classList.toggle("magnified", zoom)
  $('#zoom').textContent = zoom ? '−' : '＋'
  $('#zoom').setAttribute('aria-pressed', zoom)
  go(current)
}
dialog.onkeydown = event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
    event.preventDefault()
    input.select()
  }
  if (event.target.matches('input,select')) return
  if (event.key === 'ArrowLeft') turn(-1)
  if (event.key === 'ArrowRight') turn(1)
}
let gesture
viewer.onpointerdown = e => {
  if (zoom || turning || !e.isPrimary || e.button !== 0 || e.target.closest('button')) return
  gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, held: true, progress: 0 }
  viewer.setPointerCapture(e.pointerId)
}
viewer.onpointermove = e => {
  if (gesture?.id !== e.pointerId) return
  const dx = gesture.x - e.clientX
  if (!gesture.direction) {
    if (Math.abs(dx) < Math.max(9, Math.abs(gesture.y - e.clientY))) return
    gesture.direction = Math.sign(dx)
    if (!reduced.matches) turn(gesture.direction, gesture)
  }
  const distance = Math.min(viewer.clientWidth, book.offsetWidth) * .8
  gesture.progress = Math.max(0, Math.min(1, dx * gesture.direction / distance))
}
viewer.onlostpointercapture = viewer.onpointercancel = viewer.onpointerup = e => {
  if (gesture?.id !== e.pointerId) return
  gesture.held = false
  gesture.cancel = e.type !== 'pointerup' || gesture.progress < .14
  if (reduced.matches && !gesture.cancel) turn(gesture.direction)
  gesture = null
}
dialog.onclose = () => {
  generation++
  gesture = null
}
let resize
window.addEventListener('resize', () => {
  clearTimeout(resize)
  resize = setTimeout(() => go(current), 150)
})

async function start() {
  const response = await fetch('kamus.wasm')
  const reader = {
    add_letter(code, count) {
      letters.add(new Option(String.fromCharCode(code) + ' · ' + count + ' entri', code))
    },
    show_page: go
  }
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), { reader })
  kamus = instance.exports
  $('#total').textContent = kamus.init().toLocaleString('id-ID')
  letters.onchange = () => kamus.read(Number(letters.value))
  $('nav button').onclick = () => dialog.close()
  link.onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    dialog.showModal()
    loading ??= loadBook()
    loading.then(() => go(current)).catch(fail)
  }
}

start().catch(error => console.warn('Gunakan tautan PDF langsung.', error))
