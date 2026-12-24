// One verse of a hymn engraved for slides. No page is needed, so it runs in a worker (engrave-worker.js), or in the page if that can't start.
import * as M from 'pulpweaver4-music'
import { toHtml } from 'hast-util-to-html'
import { lineBreaks } from '../engraving.js'
const HEAD = /^(?:[TCSZO]:|%%(?:metre|composer|harmonizer|words|source|translator|tune)\b).*\n/gm

/** `amen` is the engraver's option. `fontFamily` is CSS, or undefined for the engraver's own. */
export async function engraveVerse({ set, verse, amen, fontFamily }) {
  const { engraveAbc, underlayAbc } = M
  // Fitted alone a verse usually sits better, but some fit only by the phrases all the verses share (pulpweaver4-music#85)
  const refrain = set.refrain?.length ? set.refrain.join('\n') : undefined
  let fit = underlayAbc(set.abc, { stanzas: [set.stanzas[verse].join('\n')], refrain }), missed = fit.warnings.map((w) => w.replace('stanza 1', `verse ${verse + 1}`))
  const lines = [...set.stanzas[verse], ...(set.refrain || [])]
  if (missed.length && set.stanzas.length > 1 && !(refrain && verse)) {
    const all = underlayAbc(set.abc, { stanzas: set.stanzas.map((x) => x.join('\n')), refrain })
    const line = all.underlay?.split('\n').filter((x) => x.startsWith('w:'))[verse]
    if (line && !all.warnings.some((w) => w.startsWith(`stanza ${verse + 1},`))) { fit = underlayAbc(set.abc, { underlay: line }); missed = [] }
  }
  // With the words set, the headers go: they would print as a credit under every verse (pulpweaver4-music#86)
  const abc = fit.abc.replace(HEAD, ''), o = {
    staffWidth: 860, transpose: set.transpose, amen, omitStanzaNumbers: true, showChords: false, lyricSize: 2.6, systemPadding: 0.4,
    ...(fontFamily && { fontFamily }),
  }
  const e = await engraveAbc(abc, { ...o, forcedBreaks: await lineBreaks(M, abc, [lines], o) })
  return { systems: e.systems.map((s) => ({ width: s.width, height: s.height, svg: toHtml(s.svg) })), warnings: missed }
}
