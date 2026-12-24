/** How a hymn's page engraves a setting: the same when it is built (scores.js) and when the reader changes the key (player.js). `s.breaks` is from lineBreaks. */
export const pageOptions = (s, transpose) => ({
  staffWidth: 720, stanzas: s.stanzas?.length ? s.stanzas.map((st) => st.join('\n')) : undefined, refrain: s.refrain?.length ? s.refrain.join('\n') : undefined,
  transpose, amen: s.amen ? 'add' : 'none', ...(s.breaks?.length && { forcedBreaks: s.breaks }),
})

// What a break costs, beside how well the systems are filled (lineBreaks): 0 to 800 for a loose one, 4000 and more for one too long
const HALFWAY = 100, INSIDE = 1500
/**
 * Where a system may start in the melody: { at: [bar, event], price }, in order. Each line of the words but the first starts one, best where a
 * pair of lines or a sentence has ended. Inside a line, so do the words after a comma or the like that at least half the stanzas have there, for
 * lines too long for a system. `lines` has each stanza's lines, as strings.
 */
function phraseStarts(engraver, tune, lines) {
  const votes = [], commas = new Map(), sung = new Map(), add = (m, k) => m.set(k, (m.get(k) || 0) + 1)
  lines.forEach((ls, i) => {
    const starts = new Map(), after = new Set(); let n = 0 // by the number of the word
    engraver.stanzaLines(ls.join('\n')).forEach((words, line) => {
      if (line) starts.set(n, line)
      words.forEach((w, k) => { if (k && /[,;:.!?—–][’”"')]*$/.test(words[k - 1])) after.add(n + k) })
      n += words.length
    })
    let word = 0
    tune.staves[0].voices[0].bars.forEach((bar, b) => bar.events.forEach((e, k) => {
      const l = e.lyrics?.find((x) => (x.number ?? 1) === i + 1 && x.text && x.text !== '*'), at = `${b}.${k}`
      if (!l) return
      add(sung, at)
      if (l.syllabic === 'middle' || l.syllabic === 'end') return
      const line = starts.get(word)
      if (line) add((votes[line] ??= new Map()), at)
      if (after.has(word)) add(commas, at)
      word += l.words?.length || 1
    }))
  })
  const at = new Map([...commas].filter(([k, n]) => n >= sung.get(k) / 2).map(([k]) => [k, INSIDE]))
  const most = (line, test) => { const has = lines.filter((ls) => ls[line]); return has.filter((ls) => test(ls[line - 1].trim(), ls[line].trim())).length > has.length / 2 }
  votes.forEach((v, line) => {
    const parted = most(line, (before) => /[.;:!?][’”"')]*$/.test(before)), going = most(line, (_, next) => /^[^\p{L}]*\p{Ll}/u.test(next))
    at.set([...v].sort((a, b) => b[1] - a[1])[0][0], going || (line % 2 && !parted) ? HALFWAY : 0)
  })
  return [...at].map(([k, price]) => ({ at: k.split('.').map(Number), price })).sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1])
}

/** For each system, the first note of the melody in it ("bar.event"), where its notes begin and where its staff ends. */
const measure = (systems) => systems.map((s) => {
  let first = null, x0 = Infinity, x1 = 0
  const walk = (n) => {
    const p = n.properties || {}, id = p['data-note']
    if (id) { const [v, b, k] = id.split('.').map(Number); x0 = Math.min(x0, +p.x); if (v === 0 && (!first || b < first[0] || (b === first[0] && k < first[1]))) first = [b, k] }
    if (n.tagName === 'line' && p.y1 === p.y2) x1 = Math.max(x1, +p.x2)
    n.children?.forEach(walk)
  }
  walk(s.svg)
  return { first: first?.join('.'), x0, x1 }
})
const ROOMY = 1.6 // the engraver sets a system with room to spare this much wider than its natural width

/**
 * Where the systems end, for `forcedBreaks`: where a line of the words does, in the middle of a bar too, so that a line's upbeat starts the
 * next system. The engraver's own breaks fall only at barlines. Short lines share a system: of all the ways to share them out, the one that
 * fills the systems best. A line too long for a system is broken at a comma. `abc` has the words under its notes already, `o` is what it
 * will be engraved with, and `lines` each stanza's lines, the first's with the refrain's after them (no matter if
 * the refrain isn't under the notes).
 */
export async function lineBreaks(engraver, abc, lines, o) {
  const tune = engraver.parseAbc(abc), { bars } = tune.staves[0].voices[0]
  const note = (b, k) => { while (bars[b] && (!bars[b].events[k] || bars[b].events[k].rest)) if (++k >= bars[b].events.length) { b++; k = 0 } return `${b}.${k}` }
  const ends = phraseStarts(engraver, tune, lines).map(({ at: [b, k], price }) => {
    if (bars[b].events.slice(0, k).every((e) => e.rest)) k = 0 // rests that open the bar go with the line
    return { price, after: k ? `${b}.${k - 1}` : b && `${b - 1}.${bars[b - 1].events.length - 1}`, next: note(b, k) }
  }).filter((e) => e.after)
  if (!ends.length) return []
  // Every phrase on a system of its own, to measure them, and to see which breaks the engraver had to move (another voice holds a note there, or a beam crosses)
  const units = measure((await engraver.engraveAbc(abc, { ...o, staffWidth: 9000, forcedBreaks: ends.map((e) => e.after) })).systems)
    .map((s, i) => ({ ...s, width: (s.x1 - s.x0) / ROOMY, end: i ? ends.find((e) => e.next === s.first) : { after: null } }))
  const tight = new Set() // groups of phrases that turned out not to fit
  for (let tries = 0; ; tries++) {
    const cost = Array(units.length + 1).fill(Infinity), take = [] // cost[i]: the best for the units from i on, which first takes those before take[i]
    cost[units.length] = 0
    for (let i = units.length - 1; i >= 0; i--) {
      if (!units[i].end) continue
      let w = units[i].x0
      for (let j = i + 1; j <= units.length; j++) {
        w += units[j - 1].width
        if (cost[j] === Infinity) continue
        const r = o.staffWidth / w, over = r < 0.7 || tight.has(`${i}-${j}`)
        const bad = (over ? 4000 / Math.min(r, 1) : r < 1 ? 100 * ((1 - r) / 0.3) ** 3 : 100 * (Math.min(r - 1, 1) / 0.5) ** 3) + (units[j]?.end.price || 0)
        if (bad + cost[j] < cost[i]) { cost[i] = bad + cost[j]; take[i] = j }
      }
    }
    const groups = []; for (let i = 0; i < units.length; i = take[i]) groups.push([i, take[i]])
    const out = groups.slice(1).map(([i]) => units[i].end.after)
    if (tries === 6) return out
    // A group the engraver broke again doesn't fit
    const starts = measure((await engraver.engraveAbc(abc, { ...o, forcedBreaks: out })).systems).map((s) => s.first), n = tight.size
    for (const [i, j] of groups) if (starts.indexOf(units[j]?.first ?? null) !== starts.indexOf(units[i].first) + 1 && !(j === units.length && starts.at(-1) === units[i].first)) tight.add(`${i}-${j}`)
    if (tight.size === n) return out
  }
}
