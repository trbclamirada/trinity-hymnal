// What the reader chose for slides, and the queue of hymns to sing, kept in this browser
const read = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d } catch { return d } }
const write = (k, v) => { try { localStorage[k] = JSON.stringify(v) } catch {} }
const NONE = { mode: 'words', font: '', bg: '', name: true, verse: true, count: true, amen: true, italic: false }
/** The settings; no `bg` chosen means the site's theme. */
export const settings = () => { const s = { ...NONE, ...read('slides', {}) }; return { ...s, bg: s.bg || document.documentElement.dataset.theme || 'light' } }
export const setting = (change) => write('slides', { ...read('slides', {}), ...change })
const slim = ({ id, title, tune, verses, mode }) => ({ id, title, tune, verses, mode })
/** The queue: [{ id: 'book/hymn', title, tune, verses, mode }]. `verses` null is all of them; `mode` null is the setting's. */
export const queue = () => read('slides.queue', []).filter((x) => x && typeof x.id === 'string')
export const setQueue = (q) => { write('slides.queue', q.map(slim)); remember(q); dispatchEvent(new Event('queuechange')) }
/** Every hymn shown or queued since this tab was opened, as in the queue, with `shown`: when it last was (0 if never). */
export const session = () => { try { return JSON.parse(sessionStorage['slides.session']) ?? [] } catch { return [] } }
export function remember(hymns, shown = 0) {
  const all = new Map(session().map((x) => [x.id, x]))
  for (const x of hymns) all.set(x.id, { ...slim(x), shown: shown || all.get(x.id)?.shown || 0 })
  try { sessionStorage['slides.session'] = JSON.stringify([...all.values()]) } catch {}
}
/** Whether slides with music were shown or saved on this device lately. Two weeks: they are used on Sundays, and one may be missed. */
const LATELY = 14 * 864e5
export const usedMusic = () => write('slides.music', Date.now())
export const usesMusic = () => { const ago = Date.now() - read('slides.music', 0); return ago >= 0 && ago < LATELY }
