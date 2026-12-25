const dialog = document.querySelector('dialog')
const letters = dialog.querySelector('select')
const link = document.querySelector('#read')
const viewer = document.querySelector('#viewer')

const reader = {
  add_letter(code, count) {
    letters.add(new Option(String.fromCharCode(code) + ' · ' + count + ' entri', code))
  },
  show_page(page) {
    const pdf = document.createElement('iframe')
    pdf.title = 'Kamus Bahasa Sambas'
    pdf.src = link.href + '#page=' + page
    dialog.querySelector('a').href = pdf.src
    viewer.replaceChildren(pdf)
  }
}

// Tautan PDF tetap berfungsi jika modul gagal dimuat.
async function start() {
  const response = await fetch('kamus.wasm')
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), { reader })
  const kamus = instance.exports
  document.querySelector('#total').textContent = kamus.init().toLocaleString('id-ID')
  letters.onchange = () => kamus.read(Number(letters.value))
  dialog.querySelector('button').onclick = () => dialog.close()
  dialog.onclose = () => viewer.replaceChildren()
  link.onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || !navigator.pdfViewerEnabled) return
    event.preventDefault()
    dialog.showModal()
    letters.onchange()
  }
}

start().catch(error => console.warn("Indeks tidak tersedia, gunakan PDF langsung.", error))
