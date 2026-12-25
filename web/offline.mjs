import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const digest = data => createHash('sha256').update(data).digest('hex')
const assets = readdirSync('site', { recursive: true, withFileTypes: true })
  .filter(file => file.isFile() && /\.(?:html|js|mjs|css|ttf|wasm|png|jpg|svg)$/.test(file.name))
  .map(file => (file.parentPath + '/' + file.name).slice('site/'.length))
  .filter(path => path !== 'sw.js')
  .sort()
const pdf = digest(readFileSync('site/Kamus-Bahasa-Sambas.pdf'))
const hashes = assets.map(path => digest(readFileSync('site/' + path)))
const version = digest(JSON.stringify([pdf, assets, hashes]))
writeFileSync('site/offline.json', JSON.stringify({ version, pdf, assets }, null, 2) + '\n')
