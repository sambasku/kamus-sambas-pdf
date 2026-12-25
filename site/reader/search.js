export const normalize = value => value.toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ')

export async function indexPages(pdf) {
  const text = []
  for (let n = 3; n < pdf.numPages; n++) {
    const page = await pdf.getPage(n)
    const content = await page.getTextContent()
    for (const item of content.items) {
      // Abaikan kepala dan kaki halaman pada templat kamus.
      if (item.transform && (item.transform[5] < 42 || item.transform[5] > page.view[3] - 42)) continue
      if (item.str?.trim()) text.push({ number: n, item, value: normalize(item.str) })
    }
  }
  return text
}

export function matches(text, query) {
  const hits = []
  if (!query) return hits
  for (const row of text) {
    let offset = row.value.indexOf(query)
    while (offset !== -1) {
      hits.push({ row, offset, length: query.length })
      offset = row.value.indexOf(query, offset + query.length)
    }
  }
  return hits
}

function highlight(book, hits, selected, zoom) {
  book.querySelectorAll('mark').forEach(mark => mark.remove())
  if (!hits.length) return
  for (const div of book.children) {
    const view = div.viewport
    if (!view) continue
    for (const hit of hits) {
      if (hit.row.number !== Number(div.dataset.page)) continue
      const { row: { item, value }, offset, length } = hit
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

export function attachSearch({ input, book, form, getIndex, navigate, isZoomed }) {
  const up = form.querySelector('#up')
  const down = form.querySelector('#down')
  const output = form.querySelector('output')
  let hits = [], selected = -1, version = 0
  const refresh = () => highlight(book, hits, selected, isZoomed())

  function choose(delta) {
    if (!hits.length) return
    selected = (selected + delta + hits.length) % hits.length
    output.textContent = (selected + 1) + '/' + hits.length
    navigate(hits[selected].row.number)
  }

  async function search() {
    const request = ++version
    const query = normalize(input.value.trim())
    hits = []
    selected = -1
    up.disabled = down.disabled = true
    output.textContent = query ? 'Mencari…' : ''
    refresh()
    if (!query) return
    try {
      const rows = await getIndex()
      if (request !== version) return
      hits = matches(rows, query)
      if (!hits.length) {
        output.textContent = 'Tidak ditemukan'
        return
      }
      up.disabled = down.disabled = false
      choose(1)
    } catch (error) {
      if (request !== version) return
      console.error(error)
      output.textContent = 'Coba lagi'
    }
  }

  input.oninput = search
  form.onsubmit = event => {
    event.preventDefault()
    if (hits.length) choose(1)
    else search()
  }
  up.onclick = () => choose(-1)
  return { refresh, cancel: () => { version++ }, search }
}
