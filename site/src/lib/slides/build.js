// A hymn as slides: a title, then each verse as words or as engraved music. Runs in the browser. One design,
// 1280 x 720 px, draws the thumbnails, the show, the presenter's previews and the PowerPoint.
// A deck is what src/lib/deck.js gives for a hymn; a look is { font, bg, name, verse, count, italic }; `italic` is for refrains, on slides of words.
import { halves } from '../phrases.js'
export const W = 1280, H = 720, WIDE = 1120
const BODY = 600, LEAD = 1.35, MAX = 60, WHOLE = 44, MIN = 34
export const COLORS = { light: { bg: 'FFFFFF', ink: '14161B' }, dark: { bg: '000000', ink: 'F2F3F6' } }
const cqw = (px) => `${(px / W) * 100}cqw`
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }

// --- Words: the largest size at which every slide fits, with whole lines if they needn't be small for it, or else the long ones broken where a phrase ends
const pen = document.createElement('canvas').getContext('2d')
/** The reader's font: `css` for the page, `file` for PowerPoint. None chosen: the site's serif, and Georgia, which every Windows and Mac machine has. */
export const fontOf = (name) => (name ? { css: `"${name.replace(/["\\;{}<>]/g, '')}", Georgia, serif`, file: name } : { css: getComputedStyle(document.documentElement).getPropertyValue('--serif'), file: 'Georgia' })
const fonts = (name) => (name ? [fontOf(name).css] : ['Georgia', fontOf('').css])
/** Whether a font is on this computer: it measures unlike at least one of two fallbacks. */
export const installed = (name) => { const w = (f) => { pen.font = `40px ${f}`; return pen.measureText('mmmMWgqil1&@').width }; return ['monospace', 'serif'].some((f) => w(`"${name.replace(/"/g, '')}", ${f}`) !== w(f)) }
const width = (s, size, font) => { pen.font = `${size}px ${font}`; return pen.measureText(s).width * 1.04 }
function rows(line, size, font, wide = WIDE) {
  let n = 1, x = 0
  const sp = width(' ', size, font)
  for (const w of line.split(/\s+/)) { const d = width(w, size, font); if (x && x + sp + d > wide) { n++; x = d } else x += (x ? sp : 0) + d }
  return n
}
const whole = (lines, size, font) => fonts(font).every((f) => lines.every((l) => rows(l, size, f) === 1))
const broken = new Map()
/** Learns where a hymn's lines break: a line's place shows better beside the same line of the other verses. */
function learn({ stanzas, refrain }) { for (const s of [stanzas, refrain?.length ? [refrain] : []]) halves(s).forEach((h, v) => h.forEach((x, i) => broken.set(s[v][i], x))) }
/** The lines as they are set at a size: those too long are broken, and if that is most of them, so are the others nearly as long. */
function laid(lines, size, faces, wide = WIDE) {
  const over = (l) => faces.some((f) => rows(l, size, f, wide) > 1 || width(l, size, f) > wide)
  const split = (l) => { if (!broken.has(l)) broken.set(l, halves([[l]])[0][0]); return broken.get(l) }
  const cut = (l) => { const x = over(l) ? split(l) : [l]; return x.length > 1 ? x.flatMap(cut) : x }
  const long = lines.filter(over), near = long.length * 2 > lines.length ? (0.75 * long.reduce((n, l) => n + l.length, 0)) / long.length : Infinity
  return lines.flatMap((l) => (l.length >= near ? split(l).flatMap(cut) : cut(l)))
}
const fits = (lines, size, font) => { const set = laid(lines, size, fonts(font)); return fonts(font).every((f) => set.reduce((n, l) => n + rows(l, size, f), 0) * size * LEAD <= BODY) }
/** For a phone: the largest px size at which every slide of words fits `w` x `h`, lines unbroken; if that is under 18, up to 22 with them broken. Gives { px, lines }, `lines` being what gives a slide's lines at that size. */
export function fill(slides, w, h, font) {
  const all = slides.filter((s) => s.kind === 'words'), f = fontOf(font).css, lines = (s, size) => laid(s.sung, size, [f], w)
  const ok = (size, whole) => all.every((s) => { const x = whole ? s.sung : lines(s, size); return (!whole || x.every((l) => width(l, size, f) <= w)) && x.reduce((n, l) => n + rows(l, size, f, w), 0) * size * LEAD <= h })
  const best = (from, whole) => { let size = from; while (size > 10 && !ok(size, whole)) size--; return size }
  const one = best(96, true), px = one >= 18 ? one : Math.max(one, best(22, false))
  return { px, lines: (s) => lines(s, px) }
}
function chunks(lines, font) {
  const n = lines.length, k = n <= 6 ? 1 : Math.ceil(n / 5), per = Math.ceil(n / k)
  return Array.from({ length: k }, (_, i) => lines.slice(i * per, (i + 1) * per)).filter((x) => x.length).flatMap((x) => shrink(x, font))
}
function shrink(lines, font) {
  if (fits(lines, MIN, font)) return [lines]
  if (lines.length > 1) { const m = Math.ceil(lines.length / 2); return [lines.slice(0, m), lines.slice(m)].flatMap((x) => shrink(x, font)) }
  const h = halves([lines])[0][0]; return h.length > 1 ? h.flatMap((l) => shrink([l], font)) : [lines]
}

// --- Music: one verse at a time, two systems a slide, with bigger words than on the page
const engraved = new Map()
// The engraver measures words in Liberation Serif whatever font it draws (pulpweaver4-music#87), so another font's words are drawn at the size that takes the same width
const SAMPLE = 'The Lord my God shall reign for evermore, and all his works shall praise his name'
function wordsLike(name) {
  const w = (f) => { pen.font = `40px ${f}`; return pen.measureText(SAMPLE).width }
  return Math.min(1.1, (0.95 * w('"Liberation Serif"')) / w(fontOf(name).css)) // a little less, since single words vary
}
// The engraving is done in a worker, so that the page stays smooth; in the page itself where the worker can't start
let worker, jobs = new Map(), last = 0
const here = async (job) => (await import('./engrave.js')).engraveVerse(job)
function inWorker(job) {
  if (worker === undefined) {
    try {
      worker = new Worker(new URL('./engrave-worker.js', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data: { id, out, error } }) => { const j = jobs.get(id); jobs.delete(id); if (error === undefined) j?.done(out); else j?.fail(new Error(error)) }
      worker.onerror = (e) => { console.warn('engraving in the page, not a worker:', e.message); worker.terminate(); worker = null; const left = [...jobs.values()]; jobs.clear(); for (const j of left) here(j.job).then(j.done, j.fail) }
    } catch { worker = null }
  }
  if (!worker) return here(job)
  return new Promise((done, fail) => { jobs.set(++last, { job, done, fail }); worker.postMessage({ id: last, job }) })
}
/** The Amen after verse `v`, as the engraver's option: 'add' one, or 'none'. Words that end with an Amen of their own ("Hallelujah! Amen.") keep that one, as 'written', and get no second. */
const OWN = /(?:^|[.,;:!?]\s*)amen[^\p{L}]*$/iu
const amenAfter = (set, v, wanted) => (OWN.test((set.refrain?.length ? set.refrain : set.stanzas[v]).at(-1)) ? 'written' : wanted && set.amen ? 'add' : 'none')
/** A verse engraved, once: what is asked for while it is under way waits for the same one. */
function engrave(set, verse, amen, font) {
  const k = JSON.stringify([set.abc, set.transpose, set.stanzas[verse], verse, amen, font])
  if (!engraved.has(k)) {
    const { abc, transpose, stanzas, refrain } = set
    const making = inWorker({ set: { abc, transpose, stanzas, refrain }, verse, amen, fontFamily: font ? fontOf(font).css.replaceAll('"', "'") : undefined }).then((e) => {
      const like = font ? wordsLike(font) : 1
      const sized = (svg) => (like === 1 ? svg : svg.replace(/<text\b[^>]*\bclass="[^"]*\blyric\b[^>]*>/g, (t) => t.replace(/font-size="([\d.]+)"/, (_, n) => `font-size="${(n * like).toFixed(2)}"`)))
      return { ...e, systems: e.systems.map((s) => ({ ...s, svg: sized(s.svg) })) }
    })
    making.catch(() => engraved.delete(k)) // the next to ask tries again
    engraved.set(k, making)
  }
  return engraved.get(k)
}
/** Engraves a tune's verses before they are asked for, as `build` will want them. One at a time, so that anything the reader asks for waits for one verse at most. Stops when `go()` is false. */
export async function warm(set, font, amen, go) {
  const n = set.stanzas.length
  for (let v = 0; v < n; v++) { while (asked && go()) await new Promise((r) => setTimeout(r, 200)); if (!go()) return; await engrave(set, v, amenAfter(set, v, amen && v === n - 1), font) }
}
let asked = 0 // builds with music under way

/** `o` is { mode: 'words' | 'music', tune, verses, font, amen }; `amen` is whether to end with one. A slide has `v`, the verse it belongs to. */
export async function build(deck, o) {
  if (o.mode !== 'music') return make(deck, o)
  asked++; try { return await make(deck, o) } finally { asked-- }
}
async function make(deck, o) {
  const set = deck.settings[o.tune], slides = [], warnings = new Set()
  if (o.mode !== 'music') learn(set)
  const last = o.verses.at(-1), label = (v) => (set.stanzas.length > 1 ? `Verse ${v + 1}` : '')
  slides.push({ kind: 'title', credits: [set.tune, ...set.credits, ...deck.copyright, ...(o.mode === 'music' ? [set.source] : [])].filter(Boolean) })
  for (const v of o.verses) {
    if (o.mode === 'music') {
      const { systems, warnings: w } = await engrave(set, v, amenAfter(set, v, o.amen && v === last), o.font)
      w.forEach((x) => warnings.add(x))
      const alt = [...set.stanzas[v], ...(set.refrain || [])].join(' / ')
      for (let i = 0; i < systems.length; i += 2) slides.push({ kind: 'music', v, systems: systems.slice(i, i + 2), label: label(v), alt })
    } else {
      for (const lines of chunks(set.stanzas[v], o.font)) slides.push({ kind: 'words', v, lines: [...lines], label: label(v) })
      if (set.refrain?.length) for (const lines of chunks(set.refrain, o.font)) slides.push({ kind: 'words', v, lines: [...lines], label: 'Refrain', refrain: true })
      if (amenAfter(set, v, o.amen && v === last) === 'add') slides.at(-1).lines.push('Amen.')
    }
  }
  const words = slides.filter((s) => s.kind === 'words' && (s.sung = s.lines)), music = slides.filter((s) => s.kind === 'music')
  const largest = (from, to, ok) => { let n = from; while (n > to && !ok(n)) n -= 2; return n }, fit = (n) => words.every((s) => fits(s.lines, n, o.font)), one = (n) => fit(n) && words.every((s) => whole(s.lines, n, o.font))
  let size = largest(MAX, WHOLE, one); if (!one(size)) size = largest(MAX, MIN, fit)
  for (const s of words) { s.size = size; while (s.size > 20 && !fits(s.lines, s.size, o.font)) s.size -= 2; s.lines = laid(s.sung, s.size, fonts(o.font)) }
  const GAP = 14
  const scale = Math.min(...music.map((s) => Math.min((W - 60) / Math.max(...s.systems.map((y) => y.width)), (H - 70 - GAP) / s.systems.reduce((n, y) => n + y.height, 0))))
  for (const s of music) {
    const tall = s.systems.reduce((n, y) => n + y.height * scale, 0) + GAP * (s.systems.length - 1)
    let y = 15 + (H - 70 - tall) / 2
    s.boxes = s.systems.map((m) => { const b = { svg: m.svg, x: (W - m.width * scale) / 2, y, w: m.width * scale, h: m.height * scale }; y += b.h + GAP; return b })
  }
  return { slides, warnings: [...warnings] }
}

const names = (deck) => [deck.number, deck.name].filter(Boolean).join('  ')
/** The two ends of a slide's bottom line, as the look asks for them. The title slide already has the name. */
export const foot = (deck, slides, i, look) => ({ left: look.name && i ? names(deck) : '', right: [look.verse && slides[i].label, look.count && `${i + 1} / ${slides.length}`].filter(Boolean).join('  ·  ') })
/** With `px`, a slide of words is not 16:9 but as large as its box, in that size (`fill`). */
export function draw(deck, slides, i, look, px) {
  const s = slides[i], box = el('div')
  if (s.kind === 'title') {
    const no = el('p', { textContent: deck.number ?? '' }), name = el('p', { textContent: deck.name })
    no.style.fontSize = cqw(72); name.style.fontSize = cqw(titleSize(deck, look.font)); box.append(no, name)
    s.credits.forEach((c, n) => { const p = el('p', { textContent: c }); p.style.cssText = `font-size:${cqw(20)};opacity:.75;${n ? '' : `margin-top:${cqw(36)}`}`; box.append(p) })
  } else if (s.kind === 'words') {
    for (const l of px ? px.lines(s) : s.lines) { const p = el('p', { textContent: l }); p.style.cssText = `font-size:${px ? `${px.px}px` : cqw(s.size)};${s.refrain && look.italic ? 'font-style:italic' : ''}`; box.append(p) }
  } else for (const b of s.boxes) {
    const d = el('div', { innerHTML: b.svg })
    d.style.cssText = `position:absolute;left:${cqw(b.x)};top:${cqw(b.y)};width:${cqw(b.w)}`
    d.firstElementChild.style.width = '100%'; box.append(d)
  }
  const out = el('div', { className: `slide ${look.bg}${px && s.kind === 'words' ? ' fill' : ''}` }, box)
  if (look.font) out.style.fontFamily = fontOf(look.font).css
  const f = foot(deck, slides, i, look)
  if (f.left || f.right) out.append(el('span', { className: 'foot' }, el('span', { textContent: f.left }), el('span', { textContent: f.right })))
  return out
}
export const titleSize = (deck, font) => { let n = 64; while (n > 30 && fonts(font).some((f) => rows(deck.name, n, f) > 2)) n -= 2; return n }

