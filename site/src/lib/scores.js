// Engraved scores, made at build time with pulpweaver4-music from the notation notation.py chose for each setting
// (data/<book>/notation.json + data/<book>/notation/<file>, ABC or MusicXML, from openly licensed sources), with
// this book's words fitted under the melody and moved to this book's key. The page plays them with
// pulpweaver4-music-player. SCORES=none (or a comma list like trinity-baptist/3) in the environment limits which.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import * as engraver from 'pulpweaver4-music'
import { toHtml } from 'hast-util-to-html'
import { moved } from 'pulpweaver4-music-player'
import { lineBreaks, pageOptions } from './engraving.js'
import { ROOT } from './root.js'

const ONLY = process.env.SCORES ? new Set(process.env.SCORES.split(',')) : null
const on = (book, slug) => !ONLY || ONLY.has(`${book}/${slug}`)
const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d)
const chosen = {}
export const notation = (book) => (chosen[book] ??= read(`${ROOT}/data/${book}/notation.json`, {}))

// Keys: "E♭ major", "Eb", "F# minor", ABC "Ebm", "D dor" -> { pc, fifths }
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, FIFTHS = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, F: -1 }
const MODE = { major: 0, ion: 0, minor: -3, m: -3, min: -3, aeo: -3, dor: -2, mix: -1, lyd: 1, phr: -4, loc: -5 }
function parseKey(k) {
  const m = /^\s*([A-G])\s*([b♭#♯]?)\s*(major|minor|maj|min|m|dor|mix|lyd|phr|loc|aeo|ion)?/i.exec(k || '')
  if (!m) return null
  const alt = { b: -1, '♭': -1, '#': 1, '♯': 1 }[m[2]] || 0, mode = (m[3] || 'major').toLowerCase().replace(/^maj$/, 'major')
  return { pc: (PC[m[1]] + alt + 12) % 12, fifths: FIFTHS[m[1]] + 7 * alt + (MODE[mode] ?? 0) }
}
const abcKey = (abc) => parseKey(/^K:\s*(.*)$/m.exec(abc)?.[1])
// The source's tonic: the bass's last note (hymns end on it), against its key signature
function lastBass(abc) {
  const line = [...abc.matchAll(/^\[V:B\](.*)$/gm)].pop()?.[1] || ''
  const notes = [...line.matchAll(/(\^\^|__|\^|_|=)?([A-Ga-g])[,']*/g)]
  const n = notes.pop(); if (!n) return null
  const sig = abcKey(abc)?.fifths ?? 0, L = n[2].toUpperCase()
  const order = sig > 0 ? 'FCGDAEB' : 'BEADGCF', inSig = order.slice(0, Math.abs(sig)).includes(L)
  const alt = n[1] ? { '^^': 2, __: -2, '^': 1, _: -1, '=': 0 }[n[1]] : inSig ? Math.sign(sig) : 0
  return (PC[L] + alt + 12) % 12
}
const shortest = (d) => ((d % 12) + 12) % 12 > 6 ? ((d % 12) + 12) % 12 - 12 : ((d % 12) + 12) % 12
/** Semitones from the source's key to the book's: none when the signatures already agree. */
function shift(abc, bookKey) {
  const src = abcKey(abc), book = parseKey(bookKey)
  if (!src || !book || src.fifths === book.fifths) return 0
  const tonic = lastBass(abc) ?? src.pc
  return shortest(book.pc - tonic)
}

/** The key it is engraved in, { fifths, mode }: major or minor as the book says, if the signature is the book's. */
function keyAfter(abc, t, bookKey) {
  const src = abcKey(abc); if (!src) return null
  const minor = (k) => /^\s*[A-G]\s*[b♭#♯]?\s*(m|min|minor|aeo\w*)\s*$/i.test(k || ''), { fifths } = t ? moved({ fifths: src.fifths, mode: 'major' }, t) : src
  return { fifths, mode: minor(parseKey(bookKey)?.fifths === fifths ? bookKey : /^K:\s*(\S*)/m.exec(abc)?.[1]) ? 'minor' : 'major' }
}

// Finding the breaks takes longer than the engraving, so they are kept from one build to the next, by all that they depend on
const KEPT = 'node_modules/.cache/line-breaks', HOW = fs.readFileSync('src/lib/engraving.js', 'utf8') + (await engraver.engraverVersion())
/** Where the systems end: with the lines of the words, or left to the engraver when that fails. */
async function breaksFor(abc, s, t) {
  if (!s.stanzas?.length) return []
  const { stanzas, refrain, ...rest } = pageOptions(s, t), file = `${KEPT}/${createHash('sha1').update(JSON.stringify([HOW, abc, stanzas, refrain, rest])).digest('hex')}.json`
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'))
  try {
    const fit = engraver.underlayAbc(abc, { stanzas, refrain })
    const breaks = await lineBreaks(engraver, fit.abc, s.stanzas.map((x, i) => (i ? x : [...x, ...(s.refrain || [])])), rest)
    fs.mkdirSync(KEPT, { recursive: true }); fs.writeFileSync(`${file}.${process.pid}`, JSON.stringify(breaks)); fs.renameSync(`${file}.${process.pid}`, file) // whole at once, for a build beside this one
    return breaks
  } catch (err) { console.warn(`line breaks, ${s.number} ${s.variant || ''}: ${err.message}`); return [] }
}

const made = new Map()
/** The score for one setting of a hymn, or null: { systems: [svg html], timing, verses, ... }. */
export async function score(book, slug, s) {
  const n = notation(book)[`${s.number}|${s.variant || ''}`]
  if (!n || !on(book, slug)) return null
  const key = `${book}/${slug}/${s.variant || ''}`
  if (made.has(key)) return made.get(key)
  let out = null
  try {
    const src = fs.readFileSync(`${ROOT}/data/${book}/notation/${n.file}`, 'utf8')
    const abc = n.file.endsWith('.musicxml') ? engraver.tuneToAbc(engraver.readMusicXml(src)) : src
    const t = shift(abc, s.key)
    const breaks = await breaksFor(abc, s, t)
    const e = await engraver.engraveAbc(abc, pageOptions({ ...s, breaks }, t))
    out = { ...n, abc, breaks, transpose: t, systems: e.systems.map((y) => toHtml(y.svg)), timing: e.timing, key: keyAfter(abc, t, s.key), verses: s.stanzas?.length || 1, warnings: e.warnings, moved: t ? `${t > 0 ? 'up' : 'down'} ${Math.abs(t)} semitone${Math.abs(t) > 1 ? 's' : ''}` : '' }
  } catch (err) {
    console.warn(`score ${key}: ${err.message}`)
  }
  made.set(key, out)
  return out
}
export const SOURCE_NAMES = { hymnshare: 'HymnShare', commontune: 'Common Tune', openhymnal: 'the Open Hymnal Project', cceh: 'the Christian Classics Ethereal Hymnary', cyberhymnal: 'the Cyber Hymnal™' }
