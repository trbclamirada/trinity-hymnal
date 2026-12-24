// Every hymnal is data/<id>/hymns.json. To add one, produce that file and add a line here.
import fs from 'node:fs'
import path from 'node:path'
const ROOT = path.resolve(process.cwd(), '..')
export const BOOKS = [
  { id: 'trinity-baptist', title: 'Trinity Hymnal', edition: 'Baptist Edition, 1995', accent: '#1f3f7a', dark: '#9db8ee' },
  { id: 'hymns-of-grace', title: 'Hymns of Grace', edition: '2015, selected pages', accent: '#6d2436', dark: '#e3a3b1' },
].filter((b) => fs.existsSync(`${ROOT}/data/${b.id}/hymns.json`)) // the public export has only some of them
const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d)
const cap = (s) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s(\-–/])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(Of|The|And|In|To|For|Our|His|A|As|On|With|From)\b/g, (w) => w.toLowerCase()).replace(/^./, (c) => c.toUpperCase()) : s)
const cap2 = (s) => s && s.split(' > ').map(cap).join(' > ')
export const slugify = (s) => String(s).normalize('NFKD').replace(/[♭]/g, 'b').toLowerCase().replace(/#/g, '-sharp').replace(/['’\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x'
export const pretty = (k) => k && k.replace(/([A-G])b/, '$1♭').replace('#', '♯')
export const meterLabel = (m) => m && m.replace(/\s+/g, '').replace(/\.?\(?(with|and|irreg|ref)/i, '. $1').replace(/with(?=\w)/i, 'with ').replace(/and(?=\w)/, 'and ').replace(/irregular(?=\w)/i, 'irregular ').replace(/^([CLS])\.M\.?/, '$1.M.').replace('..', '.').replace(/\)$/, '').replace(/(\d)$/, '$1.').trim()

// "Tr. by John Mason Neale, 1854; alt." -> ["John Mason Neale"]
const people = (s) => [...new Set((s || '').split(/;|\/|\s+and\s+(?=[A-Z])|\sby\s(?=[A-Z])/).flatMap((p) => {
  if (!/\d/.test(p)) p = p.split(/,\s+(?=[A-Z][a-z]+ [A-Z])/)
  return p
}).map((p) => p.replace(/^.*\b(by|from|to)\s+(?=[A-Z])/, '').replace(/^\s*(tr|alt|arr|har|harm|sts?|vs|words|music|adapt|attr)\b[^A-Z]*/i, '').replace(/,?\s*(c\.\s*)?\(?(b\.\s*)?\d.*$/, '').replace(/,\s*(alt|cento|arr|sts?|tr)\b.*$/i, '').trim())
  .filter((p) => /^\p{Lu}[\p{L}.'’]*(\s+(\p{Lu}|von |van |de |of |the )[\p{L}.'’ -]*)+$/u.test(p) && !/melody|paraphras|^isa\b|scottish|compiled|sources|church|version|psalm|hymn|book|psalter|tune|stanza|carol|setting|source|traditional|unknown|gesang|choral/i.test(p)))]
const BIBLE = 'Genesis Exodus Leviticus Numbers Deuteronomy Joshua Judges Ruth 1Samuel 2Samuel 1Kings 2Kings 1Chronicles 2Chronicles Ezra Nehemiah Esther Job Psalm Proverbs Ecclesiastes Song Isaiah Jeremiah Lamentations Ezekiel Daniel Hosea Joel Amos Obadiah Jonah Micah Nahum Habakkuk Zephaniah Haggai Zechariah Malachi Matthew Mark Luke John Acts Romans 1Corinthians 2Corinthians Galatians Ephesians Philippians Colossians 1Thessalonians 2Thessalonians 1Timothy 2Timothy Titus Philemon Hebrews James 1Peter 2Peter 1John 2John 3John Jude Revelation'.split(' ')
const refs = (s) => [...(s || '').matchAll(/\b((?:I{1,3}|[1-3])\s+)?([A-Z][A-Za-z]+)\.?\s+(\d+)(?::\s*(\d[\d\-–, ]*))?/g)].map((m) => {
  const n = m[1] ? m[1].trim().replace(/^III$/, 3).replace(/^II$/, 2).replace(/^I$/, 1) : ''
  const w = { ps: 'Psalm', phil: 'Philippians', cant: 'Song', mt: 'Matthew' }[m[2].toLowerCase()] || m[2]
  const b = BIBLE.findIndex((x) => x.toLowerCase().startsWith((n + w).toLowerCase().replace(/s$/, w.length > 6 ? 's' : '')) || x.toLowerCase() === (n + w).toLowerCase().replace(/^psalms$/, 'psalm'))
  return b < 0 ? null : { b, book: BIBLE[b].replace(/^(\d)/, '$1 ').replace(/^Song$/, 'Song of Solomon'), ch: +m[3], v: (m[4] || '').trim().replace(/[, ]+$/, '') }
}).filter(Boolean)

const cache = {}
export function load(id) {
  if (cache[id]) return cache[id]
  const book = BOOKS.find((b) => b.id === id)
  const raw = read(`${ROOT}/data/${id}/hymns.json`, [])
  const hs = read(`${ROOT}/data/${id}/hymnshare.json`, {})
  const by = new Map()
  for (const h of raw) {
    const slug = h.number == null ? 'responses' : String(h.number)
    if (!by.has(slug)) by.set(slug, [])
    by.get(slug).push({ ...h, meter: meterLabel(h.meter), tune: h.tune && cap(h.tune), hs: hs[`${h.number}|${h.variant || ''}`] || {} })
  }
  const entry = ([slug, settings]) => {
    const h = settings[0], f = (k) => [...new Set(settings.map((s) => s[k]).filter(Boolean))]
    const name = h.title || h.first_line || (h.number == null ? 'Musical responses' : `Hymn ${h.number}`)
    return {
      slug, number: h.number, name, first: h.first_line, title: h.title, type: h.type, settings,
      topic: cap2(h.topic || [h.section, h.subsection].filter(Boolean).join(' > ')) || null,
      tunes: f('tune'), meters: f('meter'), keys: f('key'), copyright: f('copyright'),
      authors: [...new Set(settings.flatMap((s) => people(s.author)))], composers: [...new Set(settings.flatMap((s) => people(s.composer)))],
      refs: [...refs(h.scripture_ref), ...refs(h.type === 'reading' ? h.title : (h.author || '').replace(/PSALM/g, 'Psalm'))],
      pages: [...new Set(settings.flatMap((s) => s.pages))], text: [...(h.stanzas || []), h.refrain || []].flat().join(' '),
    }
  }
  const hymns = [...by].map(entry)
  hymns.forEach((h, i) => { h.prev = hymns[i - 1]; h.next = hymns[i + 1] })
  // `all`, for the lists: the hymns with the songs only named among them, which have `out` (why) and no words
  const named = leftOut(id).map(({ settings, name, why, ...h }) => ({ ...entry([String(h.number), settings.map((s) => ({ ...h, ...s, title: name, meter: meterLabel(s.meter), tune: s.tune && cap(s.tune), pages: [], hs: {} }))]), out: why }))
  const all = [...hymns, ...named].sort((a, b) => (a.number ?? 1e9) - (b.number ?? 1e9))
  return (cache[id] = { ...book, hymns, all })
}

/** Songs of the book the public site only names: [{ number, name, why, topic, settings: [{ tune, meter, … }] }]. The workshop has none. */
export const leftOut = (id) => read(`${ROOT}/data/${id}/left-out.json`, [])

const alpha = (a, b) => a.localeCompare(b, 'en', { numeric: true })
const letter = (s) => (s.normalize('NFKD').replace(/^[^a-z]+/i, '')[0] || '#').toUpperCase()
const gather = (hymns, get) => {
  const m = new Map()
  for (const h of hymns) for (const k of new Set(get(h))) m.has(k) ? m.get(k).push(h) : m.set(k, [h])
  return m
}
// Each index: groups of { head, items: [{ label, hymns }] }; `flat` lists hymns straight under the heading.
export const INDEXES = {
  'first-lines': { title: 'First lines', build: (hs) => byLetter(gather(hs, (h) => [h.first, h.title].filter(Boolean))) },
  topics: { title: 'Topics', flat: true, build: (hs) => [...gather(hs, (h) => (h.topic ? [h.topic] : []))].map(([k, v]) => ({ head: k.split(' > ').join(' · '), hymns: v })) },
  tunes: { title: 'Tunes', build: (hs) => byLetter(gather(hs, (h) => h.tunes)) },
  meters: { title: 'Meters', flat: true, build: (hs) => [...gather(hs, (h) => h.meters)].sort(([a], [b]) => order(a) - order(b) || alpha(a, b)).map(([k, v]) => ({ head: k, hymns: v, tunes: true })) },
  authors: { title: 'Authors', build: (hs) => byLetter(gather(hs, (h) => h.authors), last) },
  composers: { title: 'Composers', build: (hs) => byLetter(gather(hs, (h) => h.composers), last) },
  scripture: { title: 'Scripture', build: (hs) => {
    const m = new Map()
    for (const h of hs) for (const r of h.refs) { const g = m.get(r.b) || m.set(r.b, { head: r.book, r: new Map() }).get(r.b); const k = `${r.ch}${r.v ? ':' + r.v : ''}`; const s = g.r.get(k) || new Set(); s.add(h); g.r.set(k, s) }
    return [...m].sort(([a], [b]) => a - b).map(([, g]) => ({ head: g.head, items: [...g.r].sort(([a], [b]) => alpha(a, b)).map(([label, s]) => ({ label, hymns: [...s] })) }))
  } },
  keys: { title: 'Keys', flat: true, build: (hs) => [...gather(hs, (h) => h.keys)].sort((a, b) => b[1].length - a[1].length).map(([k, v]) => ({ head: pretty(k), hymns: v })) },
}
const order = (m) => (/^S\.M/.test(m) ? 0 : /^C\.M/.test(m) ? 1 : /^L\.M/.test(m) ? 2 : /^\d/.test(m) ? 3 : 4)
const last = (n) => n.replace(/^(.*)\s+(\S+(?: Jr\.| Sr\.)?)$/, '$2, $1')
function byLetter(m, label = (x) => x) {
  const g = new Map()
  for (const [k, v] of [...m].map(([k, v]) => [label(k), v]).sort(([a], [b]) => alpha(a, b))) { const l = letter(k); (g.get(l) || g.set(l, []).get(l)).push({ label: k, hymns: v }) }
  return [...g].sort(([a], [b]) => alpha(a, b)).map(([head, items]) => ({ head, items }))
}
export const indexesFor = (book) => Object.entries(INDEXES).map(([id, x]) => ({ id, title: x.title, flat: x.flat, groups: x.build(book.all) })).filter((x) => x.groups.length)

// The same text in another hymnal, by first line (spelling-insensitive)
const skel = (s) => (s || '').toLowerCase().replace(/[^a-z]|[aeiouy]/g, '')
export function elsewhere(id, h) {
  const k = skel(h.first)
  return k.length < 6 ? [] : BOOKS.filter((b) => b.id !== id).flatMap((b) => load(b.id).hymns.filter((x) => skel(x.first) === k).map((x) => ({ book: b, hymn: x })))
}
