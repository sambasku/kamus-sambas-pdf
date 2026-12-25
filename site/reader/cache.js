// Hanya halaman selesai yang masuk LRU. DOM dapat tetap memiliki halaman aktif.
export class PageCache {
  #pages = new Map()
  #limit
  #bytes = 0

  constructor(limit) {
    this.#limit = limit
  }

  get bytes() { return this.#bytes }

  get(key) {
    const entry = this.#pages.get(key)
    if (!entry) return
    this.#pages.delete(key)
    this.#pages.set(key, entry)
    return entry.value
  }

  put(key, value, bytes) {
    if (bytes > this.#limit) return
    this.#delete(key)
    while (this.#bytes + bytes > this.#limit) {
      this.#delete(this.#pages.keys().next().value)
    }
    this.#pages.set(key, { value, bytes })
    this.#bytes += bytes
  }

  #delete(key) {
    if (this.#pages.has(key)) {
      this.#bytes -= this.#pages.get(key).bytes
      this.#pages.delete(key)
    }
  }

  clear() {
    this.#pages.clear()
    this.#bytes = 0
  }
}
