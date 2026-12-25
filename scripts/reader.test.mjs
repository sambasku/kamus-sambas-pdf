import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadOnce } from '../site/reader/loader.js'
import { PageCache } from '../site/reader/cache.js'
import { adjacent, pageRange } from '../site/reader/navigation.js'
import { normalize, matches, indexPages } from '../site/reader/search.js'
import { parseIndex } from '../web/index.mjs'

test('indeks menerima huruf satu entri dan halaman bersama, menolak data rusak', () => {
  assert.deepEqual(parseIndex('Indeks huruf\n A Abang - Ayon 208 3\n B Buku 1 3'), [
    {letter:'A', count:208, page:3}, {letter:'B', count:1, page:3}
  ])
  for (const bad of ['', 'A Abang 0 3', 'A Abang 1 3\nA Ayon 3 4', 'A Abang 1 4\nB Buku 2 3']) {
    assert.throws(() => parseIndex(bad))
  }
})

test('WASM menampilkan sampul, pasangan halaman, dan halaman terakhir tanpa melewati batas', async () => {
  const bytes = readFileSync(new URL('../site/kamus.wasm', import.meta.url))
  let selected
  const letters = new Map()
  const reader = {
    add_letter: (code, count) => letters.set(code, count),
    show_page: page => { selected = page }
  }
  const {instance: {exports: wasm}} = await WebAssembly.instantiate(bytes, {reader})
  assert.equal(wasm.init(), [...letters.values()].reduce((a,b) => a+b))
  wasm.read(letters.keys().next().value)
  assert.equal(selected, 3)
  wasm.read(0)
  assert.equal(selected, 1)
  assert.deepEqual(pageRange(wasm, 1, true, 93), [1])
  assert.deepEqual(pageRange(wasm, 3, true, 93), [2,3])
  assert.deepEqual(pageRange(wasm, 3, false, 93), [3])
  assert.deepEqual(pageRange(wasm, 92, true, 92), [92])
  assert.equal(adjacent([1], -1, 93), undefined)
  assert.equal(adjacent([92,93], 1, 93), undefined)
  assert.equal(adjacent([2,3], 1, 93), 4)
})

test('permintaan bersamaan dibagi, kegagalan dapat dicoba ulang', async () => {
  let calls = 0
  const get = loadOnce(async () => {
    if (++calls === 1) throw Error('offline')
    return 'ok'
  })
  const first = get()
  assert.equal(first, get())
  await assert.rejects(first, /offline/)
  assert.equal(await get(), 'ok')
  assert.equal(await get(), 'ok')
  assert.equal(calls, 2)
})

test('LRU menghitung byte, memperbarui urutan, dan mengabaikan halaman terlalu besar', () => {
  const cache = new PageCache(10)
  cache.put('a', 1, 4)
  cache.put('b', 2, 6)
  assert.equal(cache.get('a'), 1)
  cache.put('c', 3, 5)
  assert.equal(cache.get('b'), undefined)
  assert.equal(cache.bytes, 9)
  cache.put('c', 4, 3)
  cache.put('big', 5, 11)
  assert.equal(cache.bytes, 7)
  assert.equal(cache.get('big'), undefined)
  cache.clear()
  assert.equal(cache.bytes, 0)
})

test('indeks gagal di tengah jalan tidak menggandakan hasil saat diulang', async () => {
  let fail = true
  const pdf = {
    numPages: 5,
    async getPage(n) {
      if (fail && n === 4) throw Error('putus')
      return { view: [0,0,600,800], getTextContent: () => ({items: [
        {str:'judul',transform:[1,0,0,1,0,780]}, {str:'Abé’k abE‘k'}
      ]}) }
    }
  }
  const get = loadOnce(() => indexPages(pdf))
  await assert.rejects(get(), /putus/)
  fail = false
  const rows = await get()
  assert.deepEqual(rows.map(r => r.number), [3,4])
  assert.equal(matches(rows, normalize("ABE'K")).length, 4)
  assert.equal(matches(rows, '').length, 0)
})
