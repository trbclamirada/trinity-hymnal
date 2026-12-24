// The Music tab's scores: playing them, by part and at any tempo; another key, engraved again here; and guitar chords, with a capo.
// The chords are worked out from the notes sounding, since the sources have none, and drawn above each system.
import { Player, voiceNames, chordsOf, suggestedCapo, symbol, moved, keyName, MIN_BPM, MAX_BPM } from 'pulpweaver4-music-player'
import { pageOptions } from './engraving.js'

const NS = 'http://www.w3.org/2000/svg', STRIP = 24 // the room above a system for its chords
const NAMES = { S: 'Soprano', A: 'Alto', T: 'Tenor', B: 'Bass' }
let ctx
const audio = () => (ctx ??= new AudioContext())
const all = []

/** What chordsOf needs to know of the metre, in quarters; `heads` place the first downbeat. */
function beats(abc, heads) {
  const m = /^M:\s*(C\|?|(\d+)\/(\d+))/m.exec(abc || ''); if (!m) return {}
  const [n, d] = m[2] ? [+m[2], +m[3]] : [4, 4], barLength = (4 * n) / d, second = heads.filter((h) => h.bar === 1).map((h) => h.onset)
  const pickup = second.length ? Math.min(...second) : 0
  return { barLength, beat: d === 8 && n % 3 === 0 ? 1.5 : d === 2 ? 2 : 1, offset: pickup < barLength ? pickup : 0 }
}
const headsIn = (el) => [...el.querySelectorAll('.note[data-onset]')].map((x) => ({
  onset: +x.dataset.onset, duration: +x.dataset.duration, pitch: +x.dataset.pitch, voice: +x.dataset.voice, bar: +x.dataset.note.split('.')[1], x: +x.getAttribute('x'),
}))

function setup(fig, deck) {
  const $ = (q) => fig.querySelector(q), set = deck?.settings[+fig.dataset.tune]
  const go = $('.go'), where = $('.where'), verses = $('.verses'), parts = $('.parts'), bpm = $('.bpm input'), reset = $('.reset'), key = $('.key'), capo = $('.capo')
  let timing = JSON.parse($('.timing').textContent), shift = 0, chords = [], run = 0
  const allVerses = verses.options[verses.options.length - 1].value, written = JSON.parse(fig.dataset.key || 'null')

  // --- The parts: a press silences one, a double press leaves only that one
  const names = timing.voices.length === 4 ? voiceNames(4) : timing.voices, on = names.map(() => true)
  names.forEach((n, i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: n, title: `${NAMES[n] || `Part ${n}`}: press to silence it or bring it back, twice quickly to hear only this part` })
    b.setAttribute('aria-label', NAMES[n] || `Part ${n}`)
    b.addEventListener('click', () => { on[i] = !on[i]; mix() })
    b.addEventListener('dblclick', () => { const only = !on.some((x, j) => x && j !== i) && on[i]; on.forEach((_, j) => { on[j] = only || j === i }); mix() })
    parts.append(b)
  })
  const mix = () => { on.forEach((x, i) => { p.setVoice(i, x); parts.children[i].setAttribute('aria-pressed', x) }); changed() }

  // --- The tempo, counted in the tune's own beat
  const unit = timing.halfBeat ? 2 : 1, own = Math.round(timing.quarterBpm / unit)
  let tempo = own
  const pace = () => { p.setRate(tempo === own ? 1 : (tempo * unit) / p.bpm); bpm.value = tempo; changed() }
  const setTempo = (n) => { tempo = Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(n) || own)); pace() }
  bpm.min = MIN_BPM; bpm.max = MAX_BPM
  bpm.addEventListener('change', () => setTempo(+bpm.value))
  $('.slower').addEventListener('click', () => setTempo(tempo - 4)); $('.faster').addEventListener('click', () => setTempo(tempo + 4))

  // --- Playing
  const report = (st) => { go.textContent = st.playing ? 'Pause' : 'Play'; where.textContent = st.error || st.label }
  const make = () => new Player(timing, +verses.value, report, { root: fig, audio, follow: (el) => el.closest('.music-system')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) })
  let p = make(); all.push(p)
  function remake(at, playing) {
    const i = all.indexOf(p); p.dispose(); p = all[i] = make(); mix(); pace()
    if (at) p.seekTo(at); report(p.state()); if (playing) p.play()
  }
  go.addEventListener('click', () => { for (const o of all) if (o !== p && o.state().playing) o.pause(); p.toggle() })
  verses.addEventListener('change', () => remake())

  // --- The chords, and where a capo makes them easy
  const keyNow = () => written && moved(written, shift)
  function findChords() {
    const heads = headsIn(fig), k = keyNow(), was = capo.value
    chords = chordsOf(heads, beats(set?.abc, heads))
    const best = suggestedCapo(chords.map((c) => c.chord))?.capo, shapes = (n) => { if (!k) return ''; const [tonic, mode] = keyName(moved(k, -n)).split(' '); return ` (${tonic}${mode === 'minor' ? 'm' : ''} shapes)` }
    capo.replaceChildren(new Option('Hidden', ''), new Option('No capo', '0'), ...[1, 2, 3, 4, 5, 6, 7].map((n) => new Option(`Capo ${n}${shapes(n)}`, n)))
    if (best) capo.options[best + 1].dataset.note = '★ easiest'
    capo.value = was; capo.dispatchEvent(new Event('relabel'))
  }
  function drawChords() {
    for (const svg of fig.querySelectorAll('.music-system > svg')) {
      const [, , w, h] = (svg.dataset.box ??= svg.getAttribute('viewBox')).split(' ').map(Number), show = capo.value !== ''
      svg.querySelectorAll('.guitar').forEach((x) => x.remove())
      svg.setAttribute('viewBox', show ? `0 ${-STRIP} ${w} ${h + STRIP}` : svg.dataset.box); svg.setAttribute('height', `${show ? h + STRIP : h}px`)
      if (!show) continue
      const heads = headsIn(svg); let end = 0
      for (const c of chords) {
        const xs = heads.filter((n) => Math.abs(n.onset - c.at) < 1e-3).map((n) => n.x); if (!xs.length) continue
        const t = document.createElementNS(NS, 'text'); t.setAttribute('class', 'guitar'); t.textContent = symbol(c.chord, { flats: (keyNow()?.fifths ?? 0) < 0, capo: +capo.value })
        const x = Math.max(Math.min(...xs), end); t.setAttribute('x', x); t.setAttribute('y', -6); svg.append(t)
        end = x + t.textContent.length * 8.5 + 5
      }
    }
  }
  capo.addEventListener('change', () => { drawChords(); changed() })

  // --- Another key: engraved again, going on from the same place
  if (key) key.addEventListener('change', async () => {
    const me = ++run, to = +key.value; changed()
    where.textContent = 'Engraving…'
    try {
      const [{ engraveAbc }, { toHtml }] = await Promise.all([import('pulpweaver4-music'), import('hast-util-to-html')])
      const e = await engraveAbc(set.abc, pageOptions(set, set.transpose + to)); if (me !== run) return
      const old = [...fig.querySelectorAll('.music-system')], at = p.now(), playing = p.state().playing
      const now = e.systems.map((s) => { const d = document.createElement('div'); d.className = 'music-system'; d.innerHTML = toHtml(s.svg); return d })
      old[0].before(...now); old.forEach((x) => x.remove())
      timing = e.timing; shift = to; remake(at, playing); findChords(); drawChords()
    } catch (err) { if (me !== run) return; console.error(err); key.value = shift; key.dispatchEvent(new Event('relabel')); changed(); where.textContent = `Could not change the key: ${err.message}` }
  })

  // --- Everything as the hymn has it. The button stays in its place, and can be pressed once something differs
  const choose = (select, value) => { if (select && select.value !== value) { select.value = value; select.dispatchEvent(new Event('change')) } }
  const changed = () => { reset.disabled = on.every(Boolean) && tempo === own && verses.value === allVerses && (!key || key.value === '0') && capo.value === '' }
  reset.addEventListener('click', () => { on.fill(true); mix(); setTempo(own); choose(verses, allVerses); choose(capo, ''); choose(key, '0') })

  for (const x of fig.querySelectorAll('.dock :disabled:not(.asslides), .mix :disabled')) x.disabled = false
  findChords(); mix(); pace()
}

export function setupScores() {
  const deck = JSON.parse(document.querySelector('#deck')?.textContent || 'null')
  for (const fig of document.querySelectorAll('figure.score')) setup(fig, deck)
}
