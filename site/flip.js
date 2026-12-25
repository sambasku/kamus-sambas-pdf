// Modelkan satu lembar dari punggung sampai tepi luar. Saat mundur,
// jalankan geometri yang sama dari akhir ke awal.
export async function flip(viewer, book, sheets, direction, spread, drag, valid) {
  const before = Array.from(book.querySelectorAll('canvas'))
  const after = sheets.map(div => div.querySelector('canvas'))
  const [from, to] = direction > 0 ? [before, after] : [after, before]
  const front = from.at(-1)
  const back = to[0]
  const stage = document.createElement('canvas')
  stage.className = 'turn'
  stage.setAttribute('aria-hidden', 'true')
  const ratio = Math.min(devicePixelRatio, 2)
  stage.width = viewer.clientWidth * ratio
  stage.height = viewer.clientHeight * ratio
  const ctx = stage.getContext('2d')
  ctx.translate(stage.width / 2, stage.height / 2)
  ctx.scale(ratio, ratio)
  const dimensions = canvas => [parseFloat(canvas.style.width), parseFloat(canvas.style.height)]
  const [fw, fh] = dimensions(front)
  const [tw, th] = dimensions(back)
  viewer.append(stage)
  book.style.visibility = 'hidden'

  function paint(t) {
    ctx.clearRect(-stage.width, -stage.height, stage.width * 2, stage.height * 2)
    const w = fw + (tw - fw) * t
    const h = fh + (th - fh) * t
    const lift = Math.sin(t * Math.PI)
    const spine = spread ? (from.length === 1 ? -w * (1 - t) / 2 : 0) : -w / 2
    const angle = t * Math.PI * (spread ? 1 : .5)
    const side = Math.cos(angle) >= 0 ? 1 : -1
    ctx.save()
    ctx.translate(spine, 0)
    ctx.shadowColor = '#38260e55'
    ctx.shadowBlur = 12
    ctx.shadowOffsetY = 6
    if (spread && from.length === 2) ctx.drawImage(from[0], -w, -h/2, w, h)
    ctx.globalAlpha = spread && from.length === 1 ? Math.min(1, t * 5) : 1
    ctx.drawImage(to.at(-1), 0, -h/2, w, h)
    ctx.globalAlpha = 1
    ctx.shadowColor = 'transparent'

    // Bayangan bergerak bersama tepi lembar di atas halaman yang diam.
    if (side > 0 || from.length === 2) {
      const edge = w * Math.cos(angle)
      const shade = ctx.createLinearGradient(edge, 0, edge + side * w * .32, 0)
      shade.addColorStop(0, 'rgba(38,24,8,' + .32 * lift + ')')
      shade.addColorStop(1, 'transparent')
      ctx.fillStyle = shade
      ctx.fillRect(0, -h/2, side * w, h)
    }

    // Integrasikan kemiringan tiap pita kertas. Tepi bebas tertinggal
    // saat diangkat dan melentur kembali saat menyentuh halaman berikutnya.
    const strips = 96
    let x = 0, z = 0
    for (let i = 0; i < strips; i++) {
      const u = (i + .5) / strips
      const local = angle + (spread ? .82 : .46) * lift * (.5 - u)
      const dx = Math.cos(local) * w / strips
      z += Math.sin(local) * w / strips
      const height = h * (1 + .10 * z / w)
      const src = dx > 0 ? front : back
      const sx = dx > 0 ? i : strips - i - 1
      // Tepatkan sambungan pada piksel fisik agar bayangan tidak bertumpuk.
      const origin = stage.width / 2 + spine * ratio
      const a = Math.round(origin + x * ratio)
      const b = Math.round(origin + (x + dx) * ratio)
      const left = (Math.min(a, b) - origin) / ratio
      const width = Math.abs(b - a) / ratio
      const top = -height / 2 - lift * u * 4
      ctx.drawImage(src, sx * src.width / strips, 0, src.width / strips, src.height,
        left, top, width, height)
      ctx.fillStyle = 'rgba(46,30,12,' + (.24 * Math.sin(local) ** 2 + .1 * lift * (1-u)) + ')'
      ctx.fillRect(left, top, width, height)
      x += dx
    }
    ctx.restore()
  }

  let progress = 0
  try {
    while (drag?.held && valid()) {
      progress = drag.progress
      paint(direction > 0 ? progress : 1 - progress)
      await new Promise(requestAnimationFrame)
    }
    const target = drag?.cancel ? 0 : 1
    const duration = Math.max(130, 640 * Math.abs(target - progress))
    const start = performance.now()
    while (valid()) {
      const now = await new Promise(requestAnimationFrame)
      const t = Math.min(1, Math.max(0, (now - start) / duration))
      const p = progress + (target - progress) * t * t * (3 - 2 * t)
      paint(direction > 0 ? p : 1 - p)
      if (t === 1) break
    }
  } finally {
    stage.remove()
    book.style.visibility = ''
  }
}
