import { saveEdition } from './offline.js'
// Satu pekerjaan bersama per sumber. Kegagalan tidak ikut tersimpan.
export function loadOnce(load) {
  let pending
  return () => {
    pending ??= Promise.resolve().then(load).catch(error => {
      pending = undefined
      throw error
    })
    return pending
  }
}

export async function loadBook(url) {
  const lib = await import('../pdfjs/pdf.min.mjs')
  lib.GlobalWorkerOptions.workerSrc = new URL('../pdfjs/pdf.worker.min.mjs', import.meta.url).href
  const task = lib.getDocument(url)
  try {
    const pdf = await task.promise
    saveEdition(pdf, url).catch(error => console.warn('Edisi offline belum tersimpan.', error))
    return pdf
  } catch (error) {
    await task.destroy().catch(() => {})
    throw error
  }
}
