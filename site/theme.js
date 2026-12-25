const system = matchMedia('(prefers-color-scheme: dark)')
let choice
try { choice = localStorage.getItem('sambasku-theme') } catch {}

function applyTheme() {
  const dark = choice ? choice === 'dark' : system.matches
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelectorAll('.theme').forEach(button => {
    button.title = dark ? 'Gunakan mode terang' : 'Gunakan mode gelap'
    button.setAttribute('aria-label', button.title)
    button.textContent = dark ? '☀' : '☾'
  })
}
applyTheme()
system.addEventListener('change', applyTheme)
document.addEventListener('DOMContentLoaded', applyTheme)
document.addEventListener('click', event => {
  if (!event.target.closest('.theme')) return
  choice = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  try { localStorage.setItem('sambasku-theme', choice) } catch {}
  applyTheme()
})
