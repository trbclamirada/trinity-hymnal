// Search over every hymn's number, names and words (/search.json): the site's search box and the presenter's
let rows = null, loading
export const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/['’\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
export const loadRows = () => (loading ??= fetch('/search.json').then((r) => r.json()).then((x) => { rows = x.map((r) => ({ ...r, X: ` ${norm(r.x)} ` })) }).catch((e) => { loading = null; throw e }))
/** The best matches, those in the book `here` a little ahead: { b: book, s: slug, n: name, t: book title, m: tune and people, x: words }.
 * One with `out` (why) is a song the site leaves out: only its number and name are known, and there is nothing to open. */
export function find(text, here, max = 40) {
  const s = norm(text), w = s.split(' ').filter(Boolean), out = []
  if (!w.length || !rows) return []
  for (const r of rows) {
    const head = ` ${norm(`${r.s} ${r.n} ${r.m}`)} `
    let sc = 0
    if (r.s === s) sc = 1000
    else if (w.every((x) => head.includes(' ' + x))) sc = 300 + (norm(r.n).startsWith(s) ? 200 : 0)
    else if (r.X.includes(' ' + s)) sc = 200
    else if (w.every((x) => (head + r.X).includes(' ' + x))) sc = 50
    if (sc) out.push([sc + (r.b === here ? 20 : 0), r])
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, max).map((x) => x[1])
}
/** One match as an element: number, name, and the book with the line that matched. */
export function item(tag, r, text) {
  const s = norm(text), line = s && r.x.split('\n').find((l) => norm(l).includes(s)), out = document.createElement(tag)
  if (r.out) out.classList.add('gone')
  for (const [c, t] of [['num', r.s === 'responses' ? '–' : r.s], ['name', r.n], ['sub', [r.out || r.t, line && !norm(r.n).includes(s) ? `“${line}”` : r.m].filter(Boolean).join(' · ')]]) { const e = document.createElement('span'); e.className = c; e.textContent = t; out.append(e) }
  return out
}
