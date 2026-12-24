// A hymn's Slides tab: the choices, the previews, the queue, and the ways to use them
import { build, draw, el, installed, warm } from './build.js'
import { settings, setting, queue, setQueue, usedMusic, usesMusic } from './store.js'
import { show, known } from './show.js'
import { combobox } from '../dropdown.js'

const COMMON = ['Georgia', 'Times New Roman', 'Garamond', 'Palatino Linotype', 'Book Antiqua', 'Cambria', 'Arial', 'Calibri', 'Helvetica', 'Tahoma', 'Trebuchet MS', 'Verdana']

export function setupSlides() {
  const data = document.querySelector('#deck'); if (!data) return
  const deck = JSON.parse(data.textContent), panel = document.querySelector('#p-slides'), form = panel.querySelector('form'), f = form.elements
  const $ = (q) => panel.querySelector(q), thumbs = $('.thumbs'), msg = $('#deckmsg'), note = $('#decknote'), verses = $('#verses'), uses = ['#present', '#window', '#enqueue', '#pptx'].map($), save = $('#pptx')
  let run = 0, slides = null, ready = false, amen // amen: whether the slides were made with one
  known(deck)
  const tune = () => +(f.tune?.value ?? 0), set = () => deck.settings[tune()]
  const chosen = () => [...verses.querySelectorAll('input:checked')].map((x) => +x.value)
  const entry = () => ({ id: deck.id, title: [deck.number, deck.name].filter(Boolean).join('  '), tune: tune(), verses: chosen().length === set().stanzas.length ? null : chosen(), mode: set().abc ? f.mode.value : null })
  function options() { // for the chosen tune: whether it has music, and its verses
    const m = !!set().abc
    $('input[value=music]').disabled = !m; $('#withmusic').classList.toggle('off', !m); $('#withmusic').title = m ? '' : 'No openly licensed notation was found for this tune'
    f.mode.value = m ? settings().mode : 'words'
    const off = new Set([...verses.querySelectorAll('input:not(:checked)')].map((x) => x.value))
    verses.querySelectorAll('label').forEach((x) => x.remove())
    verses.hidden = set().stanzas.length < 2
    set().stanzas.forEach((_, i) => verses.append(el('label', {}, el('input', { type: 'checkbox', value: String(i), checked: !off.has(String(i)) }), String(i + 1))))
  }
  function fill() { const s = settings(); f.bg.value = s.bg; f.font.value = s.font; for (const k of ['name', 'verse', 'count', 'amen', 'italic']) f[k].checked = s[k] }
  async function refresh() {
    const me = ++run, mode = f.mode.value, s = set(), look = settings()
    f.italic.disabled = mode === 'music' || !s.refrain?.length; f.italic.parentElement.classList.toggle('off', f.italic.disabled)
    slides = null; amen = look.amen; for (const b of uses) b.disabled = true
    const about = [!s.abc && 'Only the words: no openly licensed notation was found for this tune.', mode === 'music' && s.unsure && 'This tune is an unsure match for the book’s. Compare it with the page before using it.', look.font && !installed(look.font) && `“${look.font}” is not on this computer, so another font shows here. The PowerPoint will still ask for it.`]
    const tell = (...x) => { note.textContent = [...about, ...x].filter(Boolean).join(' ') }
    tell()
    if (!chosen().length) { thumbs.replaceChildren(); msg.textContent = 'Choose at least one verse.'; return }
    msg.textContent = mode === 'music' ? 'Engraving…' : ''
    try {
      await document.fonts.ready
      const b = await build(deck, { mode, tune: tune(), verses: chosen(), font: look.font, amen }); if (me !== run) return
      slides = b.slides
      if (b.warnings.length) tell(`Words that did not fit the notes: ${b.warnings.slice(0, 3).join('; ')}${b.warnings.length > 3 ? '…' : ''}`)
      paint(); msg.textContent = `${slides.length} slides`; for (const x of uses) x.disabled = false
    } catch (e) { if (me === run) { console.error(e); thumbs.replaceChildren(); msg.textContent = `Could not make these slides: ${e.message}` } }
  }
  const paint = () => slides && thumbs.replaceChildren(...slides.map((s, i) => { const b = el('button', { type: 'button', onclick: () => start(i, 'here') }, draw(deck, slides, i, settings())); b.setAttribute('aria-label', `Present from slide ${i + 1}${s.label ? `, ${s.label}` : ''}`); return b }))
  const start = (i, how) => { const from = document.activeElement; show(entry(), i, how, () => { fill(); if (settings().amen === amen) paint(); else refresh(); queued(); from?.focus?.() }) }
  function queued() {
    const q = queue(), box = $('#queued'); box.hidden = !q.length
    box.replaceChildren(el('b', { textContent: 'Queue' }), ...q.map((x, i) => el('span', {}, el('a', { href: `/${x.id}/#slides`, textContent: x.title }), el('button', { type: 'button', textContent: '×', title: `Take ${x.title} out of the queue`, onclick: () => setQueue(q.filter((_, j) => j !== i)) }))), el('button', { type: 'button', textContent: 'Clear', onclick: () => setQueue([]) }))
  }
  form.addEventListener('submit', (e) => e.preventDefault())
  form.addEventListener('change', (e) => {
    const n = e.target.name
    if (n === 'bg') { setting({ bg: f.bg.value }); return paint() }
    if (n === 'name' || n === 'verse' || n === 'count' || n === 'italic') { setting({ [n]: e.target.checked }); return paint() }
    if (n === 'font') return
    if (n === 'amen') setting({ amen: f.amen.checked })
    if (n === 'mode') setting({ mode: f.mode.value })
    if (n === 'tune') options()
    refresh()
  })
  // The font: the common ones, and every font on this computer once Chromium is allowed to say
  let local = null, have
  const setFont = (name) => { f.font.value = name; if (name !== settings().font) { setting({ font: name }); refresh() } }
  async function listFonts() { try { const all = [...new Set((await queryLocalFonts()).map((x) => x.family))]; if (!all.length) throw 0; local = all } catch { local = []; msg.textContent = 'The browser did not list the fonts. Any installed font’s name can still be typed.' } box.fill() }
  const box = combobox(f.font, (typed) => {
    have ??= COMMON.map((n) => [n, installed(n)]).sort((a, b) => b[1] - a[1])
    const now = settings().font, t = typed.toLowerCase(), row = (n, here, group) => ({ label: n, group, on: n === now, pick: () => setFont(n), ...(here ? { face: `"${n}"` } : { note: 'not on this computer' }) })
    const match = (r) => r.label.toLowerCase().includes(t), known = [...have.map(([n, here]) => row(n, here, 'Common')), ...(local || []).filter((n) => !COMMON.includes(n)).map((n) => row(n, true, 'On this computer'))]
    if (now && !known.some((r) => r.on)) known.unshift(row(now, installed(now), 'Chosen'))
    const out = known.filter(match).sort((a, b) => (t ? b.label.toLowerCase().startsWith(t) - a.label.toLowerCase().startsWith(t) : 0)).map((r) => (t ? { ...r, group: '' } : r))
    if (t && !known.some((r) => r.label.toLowerCase() === t)) out.push({ label: `Use “${typed}”`, note: installed(typed) ? '' : 'not on this computer', pick: () => setFont(typed) })
    if (!local && window.queryLocalFonts) out[t ? 'push' : 'unshift']({ label: 'Show every font on this computer…', stay: true, pick: listFonts })
    if (!t) out.unshift({ label: 'Standard', on: !now, face: 'var(--serif)', pick: () => setFont('') })
    return out
  }, (cancel) => { const t = f.font.value.trim(); if (!cancel && (!t || installed(t))) setFont(t); else f.font.value = settings().font }) // half a name isn't taken
  if (window.queryLocalFonts) navigator.permissions?.query({ name: 'local-fonts' }).then((x) => { if (x.state === 'granted') f.font.addEventListener('focus', () => { if (!local) listFonts() }, { once: true }) }).catch(() => {})
  $('#present').addEventListener('click', () => start(0, 'here')); $('#window').addEventListener('click', () => start(0, 'window'))
  // Quick Slides, on the Words and Music tabs: every verse from the first (slide 0 is the title), in the site's theme. Of the settings only what each slide shows is used
  for (const b of document.querySelectorAll('.asslides')) {
    b.disabled = false
    const { mode, tune } = b.dataset
    b.addEventListener('click', () => show({ ...entry(), tune: +tune, verses: null, mode }, 1, 'here', () => b.focus(), { mode, font: '', bg: document.documentElement.dataset.theme || 'light' }))
  }
  // For a reader who has lately used slides with music, the ones of the tune on the Music tab are engraved before they are asked for, so that
  // they open at once. Not until the tab has been open a moment, so that nothing is done for hymns only passed by, nor where data is to be saved
  let soon
  const ahead = () => {
    clearTimeout(soon)
    if (!usesMusic() || navigator.connection?.saveData) return
    soon = setTimeout(async () => {
      const b = [...document.querySelectorAll('.asslides[data-mode=music]')].find((x) => x.offsetParent), s = b && deck.settings[+b.dataset.tune]
      if (!s?.abc || document.hidden) return
      const go = () => !!b.offsetParent && !document.hidden // left for another tab, it stops, and goes on when back
      try { for (const font of new Set(['', settings().mode === 'music' ? settings().font : ''])) await warm(s, font, settings().amen, go) } catch (e) { console.warn('slides ahead of time:', e) } // '' is Quick Slides'
    }, 800)
  }
  addEventListener('view', ahead); document.addEventListener('visibilitychange', ahead); ahead()
  $('#enqueue').addEventListener('click', () => { const q = queue(), x = entry(), i = q.findIndex((y) => y.id === x.id); setQueue(i < 0 ? [...q, x] : q.map((y, j) => (j === i ? x : y))); msg.textContent = i < 0 ? 'Added to the queue.' : 'Updated in the queue.' })
  save.addEventListener('click', async () => {
    save.disabled = true; msg.textContent = 'Making the PowerPoint…'
    try { const { powerpoint } = await import('./pptx.js'); await powerpoint(deck, slides, settings(), f.mode.value); if (f.mode.value === 'music') usedMusic(); msg.textContent = 'PowerPoint downloaded.' } catch (e) { console.error(e); msg.textContent = `Could not make the PowerPoint: ${e.message}` }
    save.disabled = false
  })
  addEventListener('themechange', () => { fill(); paint() }); addEventListener('queuechange', queued); addEventListener('storage', (e) => { if (e.key === 'slides.queue') queued() })
  const open = () => { if (!ready && !panel.hidden) { ready = true; refresh() } }
  fill(); options(); queued(); addEventListener('view', open); open()
}
