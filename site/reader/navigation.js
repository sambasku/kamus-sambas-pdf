export function pageRange(kamus, number, spread, total) {
  const start = kamus.first_page(number, spread)
  const end = kamus.last_page(number, spread, total)
  return start === end ? [start] : [start, end]
}

export function adjacent(pages, direction, total) {
  const page = direction > 0 ? pages.at(-1) + 1 : pages[0] - 1
  if (page >= 1 && page <= total) return page
}
