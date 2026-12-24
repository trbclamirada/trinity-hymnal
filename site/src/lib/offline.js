// The whole hymnal kept on this device, once the reader asks for it. Each page they open goes on with an unfinished download and,
// once an hour at most, looks for changes. dist/offline.json (offline-files.mjs) names every file with its hash; the cache holds the
// files and, at INDEX, the hash of each. New files come first, those under /_astro/ before the pages that need them, and old ones go
// last, so that what is kept works at every moment.
const CACHE = 'hymnal', INDEX = '/offline-index', HOUR = 36e5, AT_ONCE = 8
const store = { get: (k) => { try { return localStorage[k] } catch { return undefined } }, set: (k, v) => { try { if (v === undefined) delete localStorage[k]; else localStorage[k] = v } catch {} } }
export const can = import.meta.env.PROD && 'serviceWorker' in navigator && 'caches' in window
export const wanted = () => store.get('offline') === 'yes'
export const finished = () => !!store.get('offline.version')
const tell = (detail) => dispatchEvent(new CustomEvent('offline-copy', { detail }))
export const listing = async () => { const r = await fetch('/offline.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(`no list of files (${r.status})`); return r.json() }

async function fetchAll(stop) {
  const { version, files } = await listing()
  if (version === store.get('offline.version') && await caches.has(CACHE)) return true
  const c = await caches.open(CACHE), have = (await (await c.match(INDEX))?.json()) || {}
  const keep = () => c.put(INDEX, new Response(JSON.stringify(have)))
  const todo = Object.keys(files).filter((f) => have[f] !== files[f]).sort((a, b) => b.startsWith('/_astro/') - a.startsWith('/_astro/'))
  const total = Object.keys(files).length
  let done = total - todo.length
  tell({ done, total })
  const one = async (f) => {
    for (let tries = 0; ; tries++) {
      try {
        const r = await fetch(encodeURI(f), { cache: 'no-cache' }); if (!r.ok) throw new Error(`${f}: ${r.status}`)
        // Copied, because a page may not be answered with a response that was redirected
        return await c.put(f, new Response(await r.blob(), { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }))
      } catch (e) { if (tries === 2 || stop() || e.name === 'QuotaExceededError') throw e; await new Promise((r) => setTimeout(r, 800 * (tries + 1))) }
    }
  }
  const some = async (list) => {
    let failed
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      while (list.length && !failed && !stop()) {
        const f = list.shift()
        try { await one(f); have[f] = files[f]; if (++done % 40 === 0) await keep(); tell({ done, total }) } catch (e) { failed = e }
      }
    }))
    await keep()
    if (failed) throw failed
  }
  await some(todo.filter((f) => f.startsWith('/_astro/'))); if (stop()) return true
  await some(todo.filter((f) => !f.startsWith('/_astro/'))); if (stop()) return true
  if ((await listing()).version !== version) return false // the site changed meanwhile
  for (const f of Object.keys(have)) if (!files[f]) { await c.delete(f); delete have[f] }
  await keep(); store.set('offline.version', version)
  return true
}

/** Downloads what is missing or has changed. One tab at a time does it. */
async function update() {
  const work = async (lock) => {
    if (!lock) return tell({ elsewhere: true })
    try {
      for (let i = 0; i < 3 && !(await fetchAll(() => !wanted())); i++);
      if (!wanted()) return
      store.set('offline.checked', Date.now()); tell({ finished: finished() })
    } catch (e) { if (finished()) tell({ finished: true }); else if (wanted()) { console.warn('offline download:', e); tell({ error: e.name === 'QuotaExceededError' ? 'There is not enough room on this device.' : navigator.onLine ? 'The download stopped.' : 'There is no connection.' }) } }
  }
  return navigator.locks ? navigator.locks.request('offline', { ifAvailable: true }, work) : work(true)
}
export function start() { store.set('offline', 'yes'); navigator.storage?.persist?.().catch(() => {}); return update() }
export async function remove() {
  for (const k of ['offline', 'offline.version', 'offline.checked']) store.set(k)
  const clear = () => caches.delete(CACHE)
  await (navigator.locks ? navigator.locks.request('offline', clear) : clear()) // after a download under way has stopped
  tell({ removed: true })
}
/** On every page. */
export function setupOffline() {
  if (!can) return
  navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('service worker:', e))
  if (wanted() && (!finished() || Date.now() - (store.get('offline.checked') || 0) > HOUR)) setTimeout(update, 1500) // the page first
  addEventListener('online', () => { if (wanted() && !finished()) update() })
}
