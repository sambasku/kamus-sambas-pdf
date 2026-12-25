import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const data = JSON.parse(readFileSync(process.argv[2] || 'out/data.json', 'utf8'))
const index = readFileSync(process.argv[3], 'utf8')
const site = 'https://kamus.sambasku.com/'
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const route = letter => 'huruf/' + letter.toLowerCase() + '/'
const urls = ['', 'Kamus-Bahasa-Sambas.pdf']
const letters = current => '<div class="letters" role="navigation" aria-label="Indeks huruf">' +
  data.groups.map(({letter}) => {
    if (!/^[A-Z]$/.test(letter)) throw Error('Huruf tidak valid')
    return `<a href="/${route(letter)}"${letter === current ? ' aria-current="page"' : ''}>${letter}</a>`
  }).join('') + '</div>'

function entry({lemma, ipa, senses, examples}) {
  const pronunciation = ipa.length ? ' <small>/' + escape(ipa.join(', ')) + '/</small>' : ''
  const meanings = senses.map(({def, trans}) =>
    '<dd>' + escape([def, ...trans].filter(Boolean).join(' · ')) + '</dd>').join('')
  const usage = examples.map(([a,b]) => '<dd><i>' + escape(a) + '</i>' + (b ? ' — ' + escape(b) : '') + '</dd>').join('')
  return `<div><dt>${escape(lemma)}${pronunciation}</dt>${meanings}${usage}</div>`
}

const counts = new Map([...index.matchAll(/^\s*([A-Z])\s+.+?\s+(\d+)\s+\d+\s*$/gm)].map(m => [m[1], Number(m[2])]))
if (counts.size !== data.groups.length || data.groups.some(g => counts.get(g.letter) !== g.entries.length)) {
  throw Error('Indeks HTML dan PDF tidak cocok. Gunakan dataset edisi yang sama.')
}
for (const {letter, entries} of data.groups) {
  const path = route(letter)
  urls.push(path)
  mkdirSync('site/' + path, {recursive:true})
  const title = 'Kamus Bahasa Sambas Huruf ' + letter
  const range = entries.length > 1 ? 'dari ' + entries[0].lemma + ' sampai ' + entries.at(-1).lemma : entries[0].lemma
  const description = escape('Arti kata bahasa Sambas dalam bahasa Indonesia untuk huruf ' + letter + ', ' + range + '.')
  writeFileSync('site/' + path + 'index.html', `<!doctype html>
<html lang="id"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | SambasKu</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${site + path}">
<link rel="icon" href="/favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<script src="/theme.js"></script>
<link rel="stylesheet" href="/style.css">
</head><body class="letter">
<header><a href="/">← Kamus Bahasa Sambas</a><button class="theme" aria-label="Ganti tema">☾</button></header>
<h1>${title}</h1>
<p>${entries.length} entri · Sambas–Indonesia</p>
${letters(letter)}
<dl>${entries.map(entry).join('\n')}</dl>
<footer><a href="/Kamus-Bahasa-Sambas.pdf">Baca PDF</a><a href="https://github.com/sambasku/database/releases/tag/v${Number(data.version)}">Data SambasKu v${Number(data.version)}</a><a rel="license" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></footer>
</body></html>\n`)
}
const home = readFileSync('site/index.html','utf8')
  .replace(/<!-- letters -->[\s\S]*?<!-- \/letters -->/, '<!-- letters -->' + letters() + '<!-- /letters -->')
  .replace(/<b id="total">[^<]+/, '<b id="total">' + data.entryCount.toLocaleString('id-ID'))
writeFileSync('site/index.html', home)
writeFileSync('site/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(path => '<url><loc>' + site + path + '</loc></url>').join('\n')}
</urlset>\n`)
