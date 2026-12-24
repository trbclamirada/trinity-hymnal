// Where a long line of a hymn's words is best broken in two. Some hymns have two sung lines on each line, too long for a slide, and wrapping
// would break them wherever the room ends. Punctuation tells, and a capital that isn't a name's, and the same line of the other stanzas.
const NAMES = new Set(('I I\'m I\'ll I\'ve O Oh God Lord Jesus Christ Savior Saviour Redeemer King Father Son Spirit Holy Ghost Lamb Word Name Immanuel Emmanuel Jehovah Zion Calvary Israel ' +
  'He Him His Himself You Your Yours Thou Thee Thy Thine Who Whom Whose One Three Trinity Maker Creator Master Shepherd Friend Almighty Most High Rock Prince Judah Bethlehem Jerusalem Satan Head Lion Mediator Mary David Adam Eden Gospel Bible Amen').toLowerCase().split(' '))
// Words a phrase seldom ends with, and words it often starts with
const LEADS = new Set("a an the and or but nor of to in on at by for from with as that than when where while if till 'til until who whose which my your his her its our their thy thine these this no every ev'ry o through into upon before beneath behind have has is are was were be shall will should would can could may might must i we he she they".split(' '))
const STARTS = new Set("and or but nor of to in on at by for from with as that than when where while if till 'til until who whose which through into upon before beneath around".split(' '))
const bare = (w) => w.replace(/[’‘]/g, "'").replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')
const syllables = (w) => Math.max(1, (bare(w).toLowerCase().replace(/[^a-z]/g, '').replace(/(?:[^laeiouy]es|[^aeioudt]ed|[^l]e)$/, (x) => x[0]).match(/[aeiouy]+/g) || []).length)

/** The places in a line where it could be broken: the index of the word after, the syllables before, and how much the words themselves ask for it. */
function places(line) {
  const words = line.trim().split(/\s+/), out = []
  let sung = 0
  for (let i = 1; i < words.length; i++) {
    sung += syllables(words[i - 1])
    const before = words[i - 1], next = bare(words[i]), capital = /^\p{Lu}/u.test(next)
    const stop = /[.;:!?][’”"')]*$/.test(before) ? 3 : /[,–—-][’”"')]*$/.test(before) ? 2 : 0
    out.push({ i, sung, asks: stop + (!capital ? 0 : !NAMES.has(next.toLowerCase().replace(/'s$/, '')) ? 2.5 : stop ? 1 : 0.3) + (stop ? 0 : (STARTS.has(next.toLowerCase()) ? 1 : 0) - (LEADS.has(bare(before).toLowerCase()) ? 2.5 : 0)) })
  }
  const all = sung + syllables(words.at(-1))
  for (const p of out) p.off = Math.abs(p.sung / all - 0.5)
  return { words, out, all }
}

/** For each stanza, each line as its two halves, or as it is if it is one word. The same line of the other stanzas helps, being sung to the same notes, so that it breaks after as many syllables; and so, less, do lines as long as it. */
export function halves(stanzas) {
  const all = stanzas.map((s) => s.map(places)), every = all.flat()
  const mean = (lines, sung) => lines.reduce((n, x) => n + (x.out.find((q) => q.sung === sung)?.asks || 0), 0) / lines.length
  return all.map((s) => s.map((x, line) => {
    const same = all.map((y) => y[line]).filter(Boolean), long = every.filter((y) => y.all === x.all)
    const score = (p) => p.asks - 5 * p.off - 40 * p.off ** 2 + 2 * mean(same, p.sung) + mean(long, p.sung)
    const best = x.out.map((p) => [score(p), p]).sort((a, b) => b[0] - a[0])[0]?.[1]
    return best ? [x.words.slice(0, best.i).join(' '), x.words.slice(best.i).join(' ')] : [x.words.join(' ')]
  }))
}
