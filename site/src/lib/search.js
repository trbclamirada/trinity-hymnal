// Search over every hymn's number, names and words (/search.json): the site's search box and the presenter's
let rows = null, loading
export const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/['’\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

// The words are full of poets' contractions (heav'ns, pow'r, o'er, th'eternal), so each is also searched spelled out.
// Mostly the apostrophe is a lost e; these are the ones where it isn't, or where the book has it in an odd place
const ODD = [
  [/^o'er/, 'over'], [/^e'en$/, 'even'], [/e?'er$/, 'ever'], [/^th'/, 'the '], [/^'t(?=(is|was|were|will)$)/, 'it '],
  [/^'(?=(mid|midst|mong|gainst)$)/, 'a'], [/^'neath$/, 'beneath'], [/^'twixt$/, 'betwixt'],
  [/^vic't?r|^vict'r/, 'victor'], [/^mem'r/, 'memor'], [/^fav'r/, 'favor'], [/^calv'r/, 'calvar'], [/murm'r/, 'murmur'], [/fal't/, 'falte'], [/^shad'w/, 'shadow'], [/^fol'w/, 'follow'],
  [/^(pris|reas|seas|pois|beck|reck)'n/, '$1on'], [/^pard'?n'?(?=ing)/, 'pardon'], [/^mys'tr/, 'myster'], [/^(wan|slan)'dr/, '$1der'], [/^heavn'l/, 'heavenl'], [/^o'pn/, 'open'],
  [/^(glit|bit|fat)'(?=[rn])/, '$1te'], [/^bois't'r/, 'boister'], [/^lin'g'r/, 'linger'], [/^badd'st$/, 'badest'], [/^(do'st|spir'it|tans'ur)$/, (w) => w.replace("'", '')],
]
const CONTRACTED = /\bth'(?=\s)|[a-z]+(?:'[a-z]+)+|'(?:tis|twas|twere|twill|mid|midst|mong|gainst|neath|twixt)\b/g
const spell = (w) => {
  const [, stem, s] = w.match(/^(.*?)('s)?$/)
  if (/'(ll|ve|re|m|t)$|^(i|he|she|we|you|they|who|it|there)'d$/.test(stem)) return w
  return ODD.reduce((x, [from, to]) => x.replace(from, to), stem).replace(/'(?=e)/g, '').replace(/'/g, 'e') + (s || '')
}
const spelled = new Map() // the book's contractions as typed without the apostrophe: heavns -> heavens
const straight = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’]/g, "'")
const learn = (s) => { for (const [w] of straight(s).matchAll(CONTRACTED)) { const to = norm(spell(w)); if (to !== norm(w)) spelled.set(norm(w), to) } }
/** norm, with the contractions spelled out */
export const full = (s) => norm(straight(s).replace(CONTRACTED, spell)).split(' ').map((w) => spelled.get(w) ?? w).join(' ')

export const loadRows = () => (loading ??= fetch('/search.json').then((r) => r.json()).then((x) => {
  for (const r of x) learn(`${r.n}\n${r.m}\n${r.x}`)
  // Everything both ways, [as printed, spelled out], so half a contraction still finds it while it is being typed
  rows = x.map((r) => ({ ...r, N: [norm, full].map((f) => f(r.n)), H: [norm, full].map((f) => ` ${f(`${r.s} ${r.n} ${r.m}`)} `), X: [norm, full].map((f) => ` ${f(r.x)} `) }))
}).catch((e) => { loading = null; throw e }))
/** The best matches, those in the book `here` a little ahead: { b: book, s: slug, n: name, t: book title, m: tune and people, x: words }.
 * One with `out` (why) is a song the site only names: its page has no words, and it has no slides. */
export function find(text, here, max = 40) {
  const as = [norm(text), full(text)], s = as[0], ws = as.map((x) => x.split(' ').filter(Boolean)), out = []
  if (!s || !rows) return []
  for (const r of rows) {
    const head = r.H.join(''), all = head + r.X.join(''), every = (hay) => ws.some((w) => w.every((x) => hay.includes(' ' + x)))
    let sc = 0
    if (r.s === s) sc = 1000
    else if (every(head)) sc = 300 + (r.N.some((n, i) => n.startsWith(as[i])) ? 200 : 0)
    else if (r.X.some((x, i) => x.includes(' ' + as[i]))) sc = 200
    else if (every(all)) sc = 50
    if (sc) out.push([sc + (r.b === here ? 20 : 0), r])
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, max).map((x) => x[1])
}
/** One match as an element: number, name, and the book with the line that matched. */
export function item(tag, r, text) {
  const s = norm(text), f = full(text), has = (l) => norm(l).includes(s) || full(l).includes(f), line = s && r.x.split('\n').find(has), out = document.createElement(tag)
  if (r.out) out.classList.add('gone')
  for (const [c, t] of [['num', r.s === 'responses' ? '–' : r.s], ['name', r.n], ['sub', [r.out || r.t, line && !has(r.n) ? `“${line}”` : r.m].filter(Boolean).join(' · ')]]) { const e = document.createElement('span'); e.className = c; e.textContent = t; out.append(e) }
  return out
}
