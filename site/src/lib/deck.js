// What a hymn's slides are made from (src/lib/slides/): in its page, and at /deck/<book>/<hymn>.json for the presenter
import { score, SOURCE_NAMES } from './scores.js'
import { pretty } from './books.js'
export const credits = (s) => s.author === s.composer && s.author ? [['Words and music', s.author]] : [['Words', s.author], ['Music', s.composer]].filter((x) => x[1])
export async function deckFor(book, h) {
  const s0 = h.settings[0]
  if (!s0.stanzas?.length) return null
  const scores = await Promise.all(h.settings.map((s) => score(book.id, h.slug, s)))
  return {
    id: `${book.id}/${h.slug}`, number: h.number, name: h.name, book: book.title, topic: h.topic?.split(' > ').join(' · '), copyright: h.copyright,
    settings: h.settings.map((s, i) => { const w = s.stanzas?.length ? s : s0; return { // a setting without its own words uses the first one's
      tune: s.tune || s.variant || `Setting ${i + 1}`, meter: s.meter, key: [pretty(s.key), s.time_signature].filter(Boolean).join(', '), credits: credits(s).map(([k, v]) => `${k}: ${v}`),
      stanzas: w.stanzas, refrain: w.refrain, amen: !!s.amen,
      ...(scores[i] && { abc: scores[i].abc, breaks: scores[i].breaks, transpose: scores[i].transpose, unsure: !scores[i].confident, source: `Music from ${SOURCE_NAMES[scores[i].source]}. ${scores[i].license}` }),
    } }),
  }
}
