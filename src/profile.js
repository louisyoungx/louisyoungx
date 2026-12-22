function changeTheme(update) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden) {
    update();
  } else if (document.startViewTransition) {
    // A second click can supersede the first capture before it is ready.
    document.startViewTransition(update).ready.catch((error) => {
      if (error.name !== "AbortError") console.warn(error);
    });
  } else {
    root.classList.add("theme-fade");
    update();
    setTimeout(() => root.classList.remove("theme-fade"), 400);
  }
}
const root = document.documentElement
const system = window.matchMedia('(prefers-color-scheme: dark)')
const content = document.querySelector('#content')
const buttons = document.querySelectorAll('[data-mode]')
let mode = root.dataset.theme || 'auto'

function syncTheme() {
  const dark = mode === 'dark' || (mode === 'auto' && system.matches)
  root.dataset.theme = dark ? 'dark' : 'light'
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode))
  }
}

for (const button of buttons) {
  button.onclick = () => {
    mode = button.dataset.mode
    const dark = mode === 'dark' || (mode === 'auto' && system.matches)
    if (dark === (root.dataset.theme === 'dark')) syncTheme()
    else changeTheme(syncTheme)
    try { localStorage.setItem('profile-theme', mode) } catch {}
  }
}
system.addEventListener('change', () => {
  if (mode === 'auto') changeTheme(syncTheme)
})
syncTheme()

async function loadProfile() {
  const response = await fetch('./README.md', { cache: 'no-cache' })
  if (!response.ok) throw Error('Could not load README')
  const markdown = await response.text()
  if (!markdown.startsWith('# ')) throw Error('Expected a profile README')
  // Keep one animation timeline here. GitHub still needs the two fixed palettes.
  const template = document.createElement('template')
  template.innerHTML = marked.parse(markdown, { gfm: true })
  const lake = template.content.querySelector('picture img[src="./art/west-lake-day.svg"]')
  if (lake) {
    lake.closest('picture').querySelector('source')?.remove()
    lake.src = './art/west-lake.svg'
  }
  content.replaceChildren(template.content)
  syncTheme()
}
loadProfile().catch(() => content.classList.add('unavailable'))

const views = document.querySelector('#views')
if (['rocke.top', 'www.rocke.top'].includes(location.hostname)) {
  views.onload = () => { views.hidden = false }
  views.src = 'https://visitor-badge.laobi.icu/badge?page_id=rocke.top.home&left_text=Page%20views'
}

async function loadActivity() {
  const section = document.querySelector('#activity')
  try {
    const response = await fetch('https://github-contributions-api.jogruber.de/v4/louisyoungx?y=last', {
      signal: AbortSignal.timeout(10000), referrerPolicy: 'no-referrer'
    })
    if (!response.ok) throw Error()
    const { contributions } = await response.json()
    const days = contributions.slice(-365)
    const valid = days.length === 365 && days.every(({count, date, level}, i) =>
      Number.isInteger(count) && count >= 0 && [0,1,2,3,4].includes(level) &&
      Number.isFinite(Date.parse(date)) && (!i || Date.parse(date) - Date.parse(days[i-1].date) === 86400000))
    if (!valid || Math.abs(Date.now() - Date.parse(days.at(-1).date)) > 3 * 86400000) throw Error()
    const graph = document.querySelector('#graph')
    const months = document.querySelector('#months')
    const offset = new Date(days[0].date).getUTCDay()
    const weeks = Math.ceil((offset + days.length) / 7)
    section.style.setProperty('--weeks', weeks)
    graph.replaceChildren()
    months.replaceChildren()
    for (let i = 0; i < offset; i++) graph.append(document.createElement('div'))
    let total = 0
    days.forEach(({ count, date, level }, i) => {
      const week = Math.floor((offset + i) / 7)
      if (date.endsWith('-01') && week <= weeks - 4) {
        const label = document.createElement('span')
        label.style.gridColumn = String(week + 1)
        label.textContent = new Date(date).toLocaleString('en-US', {month:'short', timeZone:'UTC'})
        months.append(label)
      }
      const square = document.createElement('span')
      if (level) square.style.background = 'var(--l' + level + ')'
      square.title = date + ' · ' + count + (count === 1 ? ' contribution' : ' contributions')
      graph.append(square)
      total += count
    })
    document.querySelector('#total').textContent = total.toLocaleString('en-US') + ' contributions in the last year'
    const day = document.querySelector('#day')
    graph.onpointerover = e => { day.textContent = e.target.title }
    graph.onpointerleave = () => { day.textContent = '' }
    section.hidden = false
  } catch {
    section.hidden = true
  }
}
loadActivity()
setInterval(loadActivity, 3600000)
