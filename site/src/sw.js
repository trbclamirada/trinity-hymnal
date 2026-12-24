// The service worker. It only reads: src/lib/offline.js fills the cache, when the reader asks for the hymnal to be downloaded.
// Files under /_astro/ never change under one name, so the copy is used first. Anything else comes from the network, for the
// newest, and from the copy when the network fails or is slow.
const CACHE = 'hymnal', SLOW = 2500
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

const saved = async (path) => {
  if (!(await caches.has(CACHE))) return
  const c = await caches.open(CACHE)
  return (await c.match(path)) || (/\.\w+$|\/$/.test(path) ? undefined : c.match(`${path}/`))
}
const sorry = () => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline</title>
<style>:root{color-scheme:light dark}body{font:1rem/1.5 system-ui,sans-serif;max-width:34rem;margin:15vh auto;padding:0 1.5rem}</style>
<h1>You are offline</h1><p>This page is not on this device. With a connection, open the hymnal’s first page and press “Download for offline use”, and every hymn will be here next time.</p><p><a href="/">The first page</a></p>`, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } })

async function answer(req, path) {
  if (path.startsWith('/_astro/')) return (await saved(path)) || fetch(req)
  const net = fetch(req)
  net.catch(() => {}) // it may fail after the copy was used
  const copy = await saved(path)
  if (!copy) return req.mode === 'navigate' ? net.catch(sorry) : net
  const first = await Promise.race([net.catch(() => null), new Promise((r) => setTimeout(r, SLOW))])
  return first && first.status < 500 ? first : copy
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/offline.json' || e.request.headers.has('range')) return
  e.respondWith(answer(e.request, u.pathname))
})
