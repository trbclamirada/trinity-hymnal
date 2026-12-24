import { BOOKS, load } from '../lib/books.js'
export const GET = () => new Response(JSON.stringify(BOOKS.flatMap((b) => load(b.id).hymns.map((h) => ({
  b: b.id, t: b.title, s: h.slug, n: h.name, m: [...h.tunes, ...h.authors, ...h.composers].join(', '),
  x: [h.first, ...(h.settings[0].stanzas || []).flat(), ...(h.settings[0].refrain || [])].filter(Boolean).join('\n'),
})))))
