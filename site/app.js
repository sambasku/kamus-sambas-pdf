import { flip } from './flip.js'
import { loadBook, loadOnce } from './reader/loader.js'
import { createRenderer } from './reader/renderer.js'
import { adjacent, pageRange } from './reader/navigation.js'
import { attachGestures } from './reader/gestures.js'
import { attachSearch, indexPages } from './reader/search.js'

const $ = selector => document.querySelector(selector)
const dialog = $('dialog')
const letters = $('select')
const link = $('#read')
const viewer = $('#viewer')
const book = $('#book')
const input = $('input')
const wide = matchMedia('(min-width: 761px)')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const getBook = loadOnce(() => loadBook(link.href))
const getIndex = loadOnce(async () => indexPages(await getBook()))
let kamus, renderer, controller, total
let current = 1, pages = [1], zoom = false, turning = false
let resizeTimer, prefetchTimer

function cancelWork() {
  clearTimeout(prefetchTimer)
  controller?.abort()
}

function prefetch(direction, spread, width, height, signal) {
  if (zoom || navigator.connection?.saveData || navigator.deviceMemory <= 2) return
  const next = adjacent(pages, direction, total)
  if (!next) return
  const targets = pageRange(kamus, next, spread, total)
  prefetchTimer = setTimeout(async () => {
    try {
      for (const n of targets) {
        await renderer.sheet(n, width / targets.length, height, false, signal)
      }
    } catch (error) {
      if (!signal.aborted) console.warn('Pramuat halaman gagal', error)
    }
  }, 250)
}

async function draw(page, direction = 0, drag) {
  if (!dialog.open) return
  cancelWork()
  controller = new AbortController()
  const { signal } = controller
  const valid = () => !signal.aborted && dialog.open
  try {
    const pdf = await getBook()
    if (!valid()) return
    total = pdf.numPages
    renderer ??= createRenderer(pdf, go)
    const spread = wide.matches
    const targets = pageRange(kamus, page, spread, total)
    const width = viewer.clientWidth - 2 * parseFloat(getComputedStyle(viewer).padding) - 2
    const height = viewer.clientHeight - 24
    const sheets = await Promise.all(targets.map(n =>
      renderer.sheet(n, width / targets.length, height, zoom, signal)))
    if (!valid() || drag?.cancel) return
    if (direction && !reduced.matches && !zoom && book.querySelector('canvas')) {
      await flip(viewer, book, sheets, direction, spread, drag, valid)
      if (!valid() || drag?.cancel) return
    }
    selectPage(page)
    pages = targets
    $('#pages').textContent = pages.join('-') + ' / ' + total
    $('#prev').disabled = pages[0] === 1
    $('#next').disabled = pages.at(-1) === total
    book.replaceChildren(...sheets)
    viewer.scrollTo(0, 0)
    search.refresh()
    prefetch(direction || 1, spread, width, height, signal)
  } catch (error) {
    if (!valid()) return
    cancelWork()
    console.error(error)
    const retry = document.createElement('button')
    retry.textContent = 'Coba lagi'
    retry.onclick = () => go(page)
    book.replaceChildren('Halaman gagal dimuat. Pilih PDF. ', retry)
  }
}

function selectPage(page) {
  current = page
  $('dialog a').href = link.href + '#page=' + page
}

function go(page) {
  return draw(page)
}

async function turn(direction, drag) {
  if (!total || turning) return
  const page = adjacent(pages, direction, total)
  if (!page) return
  turning = true
  try {
    await draw(page, direction, drag)
    if (page === current) letters.value = ''
  } finally {
    turning = false
  }
}

const search = attachSearch({
  input, book, form: $('form'), getIndex, isZoomed: () => zoom,
  navigate(page) {
    letters.value = ''
    if (pages.includes(page) && book.querySelector('canvas')) {
      cancelWork()
      selectPage(page)
      search.refresh()
    } else go(page)
  }
})
const resetGesture = attachGestures(viewer, book, turn, reduced, () => zoom || turning)
$('#prev').onclick = () => turn(-1)
$('#next').onclick = () => turn(1)
$('#zoom').onclick = () => {
  zoom = !zoom
  viewer.classList.toggle('magnified', zoom)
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
dialog.onclose = () => {
  cancelWork()
  clearTimeout(resizeTimer)
  resetGesture()
  search.cancel()
  renderer?.clear()
  book.replaceChildren()
}
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer)
  if (dialog.open) resizeTimer = setTimeout(() => go(current), 150)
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
    go(current)
    if (input.value.trim()) search.search()
  }
}

start().catch(error => console.warn('Gunakan tautan PDF langsung.', error))
