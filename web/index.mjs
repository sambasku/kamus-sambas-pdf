import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function parseIndex(text) {
  const entries = []
  for (const line of text.split('\n')) {
    if (!/^\s*[A-Z]\s+/.test(line)) continue
    const match = line.trim().match(/^([A-Z])\s+.+?\s+(\d+)\s+(\d+)$/)
    const previous = entries.at(-1)
    if (!match || !Number(match[2]) || Number(match[3]) < (previous?.page ?? 3)
        || (previous && match[1] <= previous.letter)) {
      throw Error('Baris indeks PDF tidak valid: ' + line)
    }
    entries.push({ letter: match[1], count: Number(match[2]), page: Number(match[3]) })
  }
  if (!entries.length) throw Error('Indeks PDF kosong')
  return entries
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , input, output] = process.argv
  const entries = parseIndex(readFileSync(input, 'utf8'))
  const rows = entries.map(({letter, count, page}) => `(b'${letter}',${count},${page}),`)
  writeFileSync(output, '&[\n' + rows.join('\n') + '\n]\n')
  const total = entries.reduce((sum, row) => sum + row.count, 0)
  const home = readFileSync('site/index.html', 'utf8')
  const target = /<b id="total">[^<]+/
  if (!target.test(home)) throw Error('Penanda jumlah entri tidak ditemukan')
  writeFileSync('site/index.html', home.replace(target, '<b id="total">' + total.toLocaleString('id-ID')))
}
