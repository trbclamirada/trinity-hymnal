// Presenting. `here`: the slides fill this screen. `window`: they fill a second window, for a projector, and this screen
// becomes the controller: the slide showing, the next one, a grid around it, the queue and the switches.
// Either way hymns can be found, shown and queued without leaving.
import { build, draw, fill, el } from './build.js'
import { settings, setting as save, queue, setQueue, session, remember, usedMusic } from './store.js'
import { dropdown, vimMove } from '../dropdown.js'
import { loadRows, find, item as match } from '../search.js'

const decks = new Map()
const deckOf = (id) => { if (!decks.has(id)) decks.set(id, fetch(`/deck/${id}.json`).then((r) => { if (!r.ok) throw new Error(`no slides (${r.status})`); return r.json() }).then((d) => { if (!d) throw new Error('its words are only on the page image'); return d }).catch((e) => { decks.delete(id); throw e })); return decks.get(id) }
/** The hymn's page has its deck already: no need to fetch it. */
export const known = (deck) => decks.set(deck.id, Promise.resolve(deck))
const button = (text, onclick, props = {}) => el('button', { type: 'button', textContent: text, onclick, ...props })
const time = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), p = (n) => String(n).padStart(2, '0'); return `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` }

/** Presents `first` ({ id, title, tune, verses, mode }) from slide `start`, then what is queued. `done` runs when it ends.
 *  With `apart`, a look laid over the settings, it is only this hymn, and nothing is saved (not the switches, the queue or the session) but that music was shown. */
export function show(first, start, how, done, apart) {
  const setting = apart ? () => {} : save, saved = apart ? [] : queue(), known = saved.findIndex((x) => x.id === first.id)
  let list = known < 0 ? [first, ...saved] : saved.map((x, i) => (i === known ? first : x))
  list = list.map((x) => ({ ...x }))
  if (!apart) remember(list)
  let look = { ...settings(), ...apart }, cur = list[Math.max(0, known)], at = start, black = false, over = false, note = apart?.mode === 'music' ? 'Engraving…' : '', lost = '', turn = 0
  const began = Date.now(), inWindow = how === 'window', touch = matchMedia('(pointer: coarse)').matches
  // An iPhone has no full screen for pages. There the page behind can scroll, which makes the browser shrink its bars
  const barred = touch && !inWindow && !document.fullscreenEnabled && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches, html = document.documentElement, top = scrollY

  // --- Each hymn's slides, made as they are needed
  const modeOf = (x) => (x.deck?.settings[x.tune]?.abc ? x.mode || look.mode : 'words')
  function ready(x) {
    return (x.making ??= (async () => {
      try {
        x.deck = await deckOf(x.id)
        x.tune = x.deck.settings[x.tune] ? x.tune : 0
        const n = x.deck.settings[x.tune].stanzas.length, verses = x.verses?.filter((v) => v < n)
        const b = await build(x.deck, { mode: modeOf(x), tune: x.tune, verses: verses?.length ? verses : [...Array(n).keys()], font: look.font, amen: look.amen })
        x.slides = b.slides; x.warnings = b.warnings; x.error = ''; x.thumbs = new Map()
      } catch (e) { console.error(e); x.error = e.message; x.slides = [] }
      return x
    })())
  }
  async function makeAll() { for (const x of [...list]) { if (over) return; if (list.includes(x)) { await ready(x); paint() } } }
  const keep = () => { if (!apart && (list.length > 1 || queue().length)) setQueue(list) }

  // --- Moving. Past either end of a hymn is its neighbour in the queue
  const beside = (d) => { for (let i = list.indexOf(cur) + d; list[i]; i += d) if (!list[i].error) return list[i]; return null }
  async function open(x, i = 0) { // i < 0 counts from the end
    const me = ++turn; await ready(x)
    if (me !== turn || over) return
    if (x.error) { note = `${x.title}: ${x.error}.`; return paint() }
    if (cur !== x || !x.shown) { x.shown = true; if (!apart) remember([x], Date.now()) }
    if (modeOf(x) === 'music') usedMusic()
    cur = x; at = Math.max(0, Math.min(x.slides.length - 1, i < 0 ? x.slides.length + i : i)); note = ''; paint()
  }
  function step(d) {
    if (black && d > 0) { black = false; return paint() }
    const i = at + d
    if (cur.slides?.[i]) { turn++; at = i; note = ''; black = false; return paint() }
    const x = beside(d); if (x) { black = false; return open(x, d < 0 ? -1 : 0) }
  }
  const first$ = () => { black = false; open(cur, 0) }, last$ = () => { black = false; open(cur, -1) }
  function verse(n) { const i = cur.slides?.findIndex((s) => s.v === n - 1) ?? -1; if (i >= 0) { at = i; black = false; paint() } }
  // The slides `d` places on from the one showing, through the queue, as far as they are made
  function near(d) {
    let x = cur, i = at + d
    while (x && !x.slides?.[i]) {
      const by = d < 0 ? -1 : 1; let k = list.indexOf(x) + by; while (list[k]?.error) k += by
      if (by > 0) i -= x.slides?.length || 0
      x = list[k]; if (!x?.slides) return null
      if (by < 0) i += x.slides.length
    }
    return x ? { x, i } : null
  }

  // --- Changing things while it shows
  async function remake(x) { // stays with the verse, and as far through it as before
    const s = x.slides?.[at], same = (y) => y.slides.map((z, i) => [z, i]).filter(([z]) => z.v === s?.v)
    const was = x === cur && s ? same(x) : [], part = was.length ? was.findIndex(([, i]) => i === at) / was.length : 0
    const rev = (x.rev = (x.rev || 0) + 1), old = { slides: x.slides, thumbs: x.thumbs, making: null }, next = { ...x, ...old }
    await ready(next)
    if (over || rev !== x.rev || !list.includes(x)) return // changed again meanwhile
    const now = x === cur && s && !next.error ? same(next) : []
    Object.assign(x, next); if (x === cur) at = now.length ? now[Math.floor(part * now.length)][1] : Math.max(0, Math.min(at, x.slides.length - 1))
    if (x === cur && !x.error && modeOf(x) === 'music') usedMusic()
    paint()
  }
  function flip(k) { look = { ...look, [k]: !look[k] }; setting({ [k]: look[k] }); redraw() }
  function flipAmen() { // the slides are made again; those still being made, once they are
    look = { ...look, amen: !look.amen }; setting({ amen: look.amen }); paint()
    for (const x of list) x.making?.then(() => remake(x))
  }
  function flipBg() { look = { ...look, bg: look.bg === 'dark' ? 'light' : 'dark' }; setting({ bg: look.bg }); redraw() }
  const redraw = () => { for (const x of list) x.thumbs = new Map(); paint() }
  function flipMusic() {
    if (!cur.deck?.settings[cur.tune].abc) { note = 'There is no notation for this tune.'; return paint() }
    cur.mode = modeOf(cur) === 'music' ? 'words' : 'music'; keep(); return remake(cur)
  }
  function tune(i) { cur.tune = i; keep(); return remake(cur) }
  function add(hymn, now) {
    const x = { tune: 0, verses: null, mode: null, ...hymn }, title = x.title
    if (now) list.splice(list.indexOf(cur) + 1, 0, x); else list.push(x)
    if (!apart) remember([x])
    keep(); if (now) { black = false; open(x) } else { note = `Queued: ${title}`; paint(); ready(x).then(paint) }
  }
  function drop(x) {
    if (list.length < 2) return
    const next = x === cur && (beside(1) || beside(-1)); if (x === cur && !next) return
    if (next) open(next).then(() => remove()); else remove()
    function remove() { list = list.filter((y) => y !== x); keep(); paint() }
  }
  function shift(x, d) { const i = list.indexOf(x), j = i + d; if (!list[j]) return; [list[i], list[j]] = [list[j], list[i]]; keep(); paint() }

  // --- The page
  const root = el('div', { className: `present ${inWindow ? 'desk' : 'full'}` }), dlg = el('dialog', { className: 'show', tabIndex: -1 }, root)
  dlg.setAttribute('aria-label', 'Presenting')
  const stage = el('div', { className: 'stage' })
  const withKey = (b, key) => { b.setAttribute('aria-keyshortcuts', key); b.append(' ', el('kbd', { textContent: key })); return b }
  const switches = [
    ['music', 'Music', flipMusic, 'M'], ['name', 'Hymn name', () => flip('name'), 'N'], ['verse', 'Verse', () => flip('verse'), 'V'],
    ['count', 'Slide number', () => flip('count'), 'C'], ['amen', 'Amen', flipAmen, 'A'], ['italic', 'Italic refrain', () => flip('italic'), 'I'], ['bg', 'Dark', flipBg, 'D'], ['black', 'Blank screen', () => { black = !black; paint() }, 'B'],
  ].map(([k, t, f, key]) => { return { k, b: withKey(button(t, f, { title: `${t} (${key})` }), key) } })
  const bar = el('div', { className: 'switches' }, ...switches.map((s) => s.b))
  const say = el('p', { className: 'say small' }); say.setAttribute('role', 'status')
  const finders = () => {
    const cmd = button('', () => ask('commands'), { title: 'Commands (Ctrl+K or :)', className: 'cmd' }); cmd.setAttribute('aria-label', 'Commands')
    cmd.innerHTML = '<svg viewBox="0 0 20 16" width="20" height="16" aria-hidden="true"><path d="m3 3 5 5-5 5M10 13h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    return [withKey(button('Find a hymn', () => ask('hymns')), 'O'), withKey(button('Jump', () => ask('jump'), { title: 'Jump to a hymn shown or queued in this session (J)' }), 'J'), cmd]
  }
  const ui = {}
  if (inWindow) {
    ui.now = el('div', { className: 'now' }); ui.next = el('div', { className: 'next' }); ui.grid = el('div', { className: 'nine' }); ui.meta = el('div', { className: 'meta' }); ui.queue = el('ol', { className: 'queue' })
    ui.clock = el('span', { className: 'clock' }); ui.reopen = button('Open the slide window', () => popup(), { className: 'primary' })
    root.append(
      el('header', {}, ui.clock, say, ui.reopen, button('End', end, { className: 'end' })),
      el('section', { className: 'left' }, ui.now, el('div', { className: 'moves' }, button('← Back', () => step(-1)), button('Next →', () => step(1), { className: 'primary' }), bar), ui.meta,
        el('div', { className: 'qhead' }, el('h2', { textContent: 'Queue' }), ...finders()), ui.queue),
      el('section', { className: 'right' }, el('h2', { textContent: 'Next' }), ui.next, ui.grid),
    )
  } else {
    ui.bar = el('div', { className: 'bar' }, button('←', () => step(-1), { title: 'Back (H or ←)', className: 'turns' }), button('→', () => step(1), { title: 'Next (L or →)', className: 'turns' }), bar, el('div', { className: 'finds' }, ...finders(), button('Full screen', () => fullscreen(true), { title: 'Full screen (F)', hidden: !document.fullscreenEnabled && !barred })), button('Exit', end, { title: 'Exit (Esc)', className: 'end' }))
    root.append(stage, ui.bar, say)
  }

  const choosing = () => !!root.querySelector('.meta [aria-expanded=true]') // an open list isn't redrawn under the reader
  function slideOf(x, i, full) { return x?.slides?.[i] ? draw(x.deck, x.slides, i, look, full && fill(x.slides, stage.clientWidth - 24, stage.clientHeight - 56, look.font)) : el('div', { className: `slide empty ${look.bg}` }) }
  function thumb(p) { // drawn once, then moved
    if (!p) return el('div', { className: 'slide empty' })
    if (!p.x.thumbs.has(p.i)) p.x.thumbs.set(p.i, slideOf(p.x, p.i))
    return p.x.thumbs.get(p.i)
  }
  function paint() {
    if (over) return
    const set = cur.deck?.settings[cur.tune], s = cur.slides?.[at]
    for (const st of [!inWindow && stage, win?.stage].filter(Boolean)) { st.className = `stage ${look.bg}${black ? ' black' : ''}`; st.replaceChildren(slideOf(cur, at, touch && st === stage)) }
    if (!inWindow) html.dataset.show = black ? 'dark' : look.bg // what shows around the dialog, beside a notch
    const on = { ...look, music: modeOf(cur) === 'music', bg: look.bg === 'dark', black }
    for (const { k, b } of switches) { b.setAttribute('aria-pressed', !!on[k]); if (k === 'music') b.disabled = !!cur.deck && !set?.abc; if (k === 'italic') b.disabled = !!cur.deck && (on.music || !set?.refrain?.length) }
    say.textContent = [lost, note].filter(Boolean).join(' ')
    if (!inWindow) { dlg.className = `show ${look.bg}`; return }
    ui.reopen.hidden = !!win
    ui.now.replaceChildren(slideOf(cur, at)); ui.now.classList.toggle('black', black)
    const nx = near(1); ui.next.replaceChildren(nx ? slideOf(nx.x, nx.i) : el('div', { className: 'slide empty' }, el('div', { textContent: 'The end' })))
    ui.grid.replaceChildren(...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((d) => {
      const p = d ? near(d) : cur.slides?.[at] && { x: cur, i: at }
      const b = button('', () => { if (p) { black = false; open(p.x, p.i) } }, { disabled: !p, className: d ? '' : 'on' })
      if (p) b.setAttribute('aria-label', `${p.x.title}, slide ${p.i + 1}${d ? '' : ', showing'}`); if (p && p.x !== cur) b.classList.add('other')
      b.append(thumb(p)); return b
    }))
    const facts = set ? [
      ['Slide', `${at + 1} of ${cur.slides.length}${s?.label ? ` · ${s.label}` : ''}`], ['Hymn', `${list.indexOf(cur) + 1} of ${list.length}`], ['Key', set.key], ['Meter', set.meter], ...set.credits.map((c) => c.split(/: (.*)/s)), ['Topic', cur.deck.topic], ['Book', cur.deck.book],
    ].filter((x) => x[1]) : []
    const pick = cur.deck?.settings.length > 1 && !choosing() && el('select', { onchange: (e) => { tune(+e.target.value); dlg.focus() } }, ...cur.deck.settings.map((y, i) => el('option', { value: i, textContent: `${y.tune}${y.abc ? '' : ' (words only)'}`, selected: i === cur.tune })))
    const warn = [set?.unsure && 'This tune is an unsure match for the book’s.', modeOf(cur) === 'music' && cur.warnings?.length && `Words that did not fit the notes: ${cur.warnings.slice(0, 2).join('; ')}`, set && !set.abc && 'No notation for this tune: words only.'].filter(Boolean).join(' ')
    if (pick) pick.setAttribute('aria-label', 'Tune')
    if (!choosing()) ui.meta.replaceChildren(el('h2', { textContent: cur.title }), el('dl', {}, ...[['Tune', (pick && dropdown(pick)) || set?.tune || ''], ...facts].map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', {}, v)))), ...(warn ? [el('p', { className: 'small warn', textContent: warn })] : []))
    ui.queue.replaceChildren(...list.map((x, i) => el('li', { className: x === cur ? 'on' : '' },
      button(x.title, () => { black = false; open(x) }, { className: 'pick' }), el('span', { className: 'small', textContent: x.error || (x.slides ? `${x.slides.length} slides` : '…') }),
      button('↑', () => shift(x, -1), { disabled: !i, title: 'Earlier' }), button('↓', () => shift(x, 1), { disabled: i === list.length - 1, title: 'Later' }), button('×', () => drop(x), { disabled: list.length < 2, title: 'Take out of the queue' }))))
    for (const b of ui.queue.querySelectorAll('button[title]')) b.setAttribute('aria-label', `${b.title}: ${b.parentElement.firstChild.textContent}`)
  }

  // --- Three lists to pick from without leaving: any hymn, this session's hymns, and commands
  const KINDS = {
    hymns: { ask: 'Find a hymn: number, title, tune or any words', help: 'Enter shows it now. Shift+Enter adds it to the queue.', none: 'No hymn has all of those words.' },
    jump: { ask: 'Jump to a hymn shown or queued in this session', help: 'Enter shows it now. Shift+Enter adds it to the end of the queue.', none: 'None of this session’s hymns match.' },
    commands: { ask: 'Run a command', help: 'Enter runs it.', none: 'There is no such command.' },
  }
  const q = el('input', { type: 'search', autocomplete: 'off' }), hits = el('ol'), help = el('p', { className: 'small' })
  const ask$ = el('div', { className: 'ask', hidden: true }, el('div', {}, q, hits, help)); root.append(ask$)
  let picks = [], sel = 0, kind = 'hymns'
  const commands = () => [
    ['Find a hymn…', () => ask('hymns'), 'O'], ['Jump to a hymn from this session…', () => ask('jump'), 'J'],
    ['Next slide', () => step(1), 'L'], ['Previous slide', () => step(-1), 'H'], ['First slide', first$, 'gg'], ['Last slide', last$, 'G'], [modeOf(cur) === 'music' ? 'Hide the music for this hymn' : 'Show the music for this hymn', flipMusic, 'M'],
    [look.name ? 'Hide the hymn name' : 'Show the hymn name', () => flip('name'), 'N'], [look.verse ? 'Hide the verse' : 'Show the verse', () => flip('verse'), 'V'], [look.count ? 'Hide the slide number' : 'Show the slide number', () => flip('count'), 'C'],
    [look.amen ? 'Leave out the Amen' : 'End with an Amen', flipAmen, 'A'], [look.italic ? 'Refrains upright' : 'Refrains in italics', () => flip('italic'), 'I'],
    [look.bg === 'dark' ? 'Light background' : 'Dark background', flipBg, 'D'], [black ? 'Show the slide again' : 'Blank the screen', () => { black = !black; paint() }, 'B'],
    ...(inWindow ? [[win ? 'Bring the slide window forward' : 'Open the slide window', () => popup()]] : []), ['Full screen', () => fullscreen(true), 'F'], ['Exit the presentation', end],
  ]
  function sessionHymns() { // the queue in its order, then the others, the last shown first
    const seen = new Map(session().map((x) => [x.id, x])), queued = new Set(list.map((x) => x.id))
    return [...list.map((x) => ({ x, live: x, shown: seen.get(x.id)?.shown || 0, note: x === cur ? 'Showing' : seen.get(x.id)?.shown ? 'In the queue, shown already' : 'In the queue' })),
      ...[...seen.values()].filter((x) => !queued.has(x.id)).sort((a, b) => b.shown - a.shown).map((x) => ({ x, shown: x.shown, note: x.shown ? 'Shown earlier' : 'Was queued' }))]
  }
  function ask(what) { kind = what; ask$.hidden = false; q.value = ''; q.placeholder = KINDS[kind].ask; q.setAttribute('aria-label', KINDS[kind].ask); help.textContent = `${KINDS[kind].help} Esc goes back.`; search(); q.focus(); if (kind === 'hymns') loadRows().then(search, () => { hits.replaceChildren(el('li', { className: 'none', textContent: 'The list of hymns could not be loaded.' })) }) }
  function shut() { ask$.hidden = true; dlg.focus() }
  function choose(i, later) { const p = picks[i]; if (!p?.run) return; shut(); if (later && p.later) p.later(); else p.run() }
  const line = (num, name, sub) => el('button', {}, el('span', { className: 'num', textContent: num }), el('span', { className: 'name', textContent: name }), ...(sub ? [el('span', { className: 'sub', textContent: sub })] : []))
  function search() {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean), has = (t) => words.every((w) => t.toLowerCase().includes(w)), split = (t) => /^(?:(\d+)\s+)?(.*)$/s.exec(t).slice(1)
    sel = 0; hits.className = kind === 'commands' ? 'cmds' : ''
    if (kind === 'commands') picks = commands().filter(([n]) => has(n)).map(([n, run, key]) => { const b = line('', n); if (key) b.append(el('kbd', { textContent: key })); return { b, run } })
    else if (kind === 'jump') {
      const all = sessionHymns().filter((h) => has(h.x.title))
      picks = all.map((h) => ({ b: line(split(h.x.title)[0] || '–', split(h.x.title)[1], h.note), run: () => { black = false; if (h.live) open(h.live); else add(h.x, true) }, later: () => add({ ...h.x }) }))
      if (!words.length) { const back = all.filter((h) => h.x !== cur).sort((a, b) => b.shown - a.shown)[0]; sel = Math.max(0, all.indexOf(back)) } // the one shown before this
    } else picks = find(q.value, cur.id.split('/')[0], 30).map((r) => { if (r.out) { const b = match('button', r, q.value); b.setAttribute('aria-disabled', 'true'); return { b } } const hymn = { id: `${r.b}/${r.s}`, title: [r.s === 'responses' ? '' : r.s, r.n].filter(Boolean).join('  ') }; return { b: match('button', r, q.value), run: () => add(hymn, true), later: () => add(hymn) } })
    hits.replaceChildren(...picks.map((p, i) => {
      const li = el('li', { className: i === sel ? 'on' : '' }, p.b); p.b.type = 'button'; p.b.tabIndex = -1; p.b.addEventListener('click', (e) => choose(i, e.shiftKey))
      if (p.later) li.append(button('Queue', () => choose(i, true), { tabIndex: -1 }))
      return li
    }))
    if (!picks.length && (words.length || kind !== 'hymns')) hits.append(el('li', { className: 'none', textContent: KINDS[kind].none }))
    hits.children[sel]?.scrollIntoView({ block: 'nearest' })
  }
  function pickBy(d) { hits.children[sel]?.classList.remove('on'); sel = Math.max(0, Math.min(picks.length - 1, sel + d)); hits.children[sel]?.classList.add('on'); hits.children[sel]?.scrollIntoView({ block: 'nearest' }) }
  q.addEventListener('input', search)
  ask$.addEventListener('click', (e) => { if (e.target === ask$) shut() })

  // --- Keys, the same in both windows; a clicker sends the page or arrow keys
  let g = -1e4 // when a first g was pressed
  function keys(e) {
    if (over) return
    if (e.key !== 'Escape') back()
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation() }
    if (e.target.closest?.('.drop')?.querySelector('[aria-expanded=true]')) return // an open list takes its own keys
    const move = vimMove(e); if (move && !ask$.hidden) { stop(); return pickBy(move) }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { stop(); window.focus(); return ask('commands') }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (!ask$.hidden) {
      if (e.key === 'Escape') { stop(); shut() } else if (e.key === 'Enter') { stop(); choose(sel, e.shiftKey) }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { stop(); pickBy(e.key === 'ArrowDown' ? 1 : -1) }
      else e.stopImmediatePropagation()
      return
    }
    const on = e.target.closest?.('button')
    if (on && (e.key === 'Enter' || e.key === ' ')) { if (!on.matches('.dropbtn')) e.stopImmediatePropagation(); return }
    if (e.key === 'g') { stop(); if (e.timeStamp - g < 1000) { g = -1e4; first$() } else g = e.timeStamp; return } // gg, as in vim
    g = -1e4; if (e.key === 'G') { stop(); return last$() }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
    const act = {
      ArrowRight: () => step(1), ArrowDown: () => step(1), PageDown: () => step(1), ' ': () => step(1), Enter: () => step(1), ArrowLeft: () => step(-1), ArrowUp: () => step(-1), PageUp: () => step(-1), Backspace: () => step(-1),
      Home: first$, End: last$, l: () => step(1), h: () => step(-1), o: () => { window.focus(); ask('hymns') }, '/': () => { window.focus(); ask('hymns') }, j: () => { window.focus(); ask('jump') }, ':': () => { window.focus(); ask('commands') }, m: flipMusic, n: () => flip('name'), v: () => flip('verse'), c: () => flip('count'), a: flipAmen, i: () => flip('italic'), d: flipBg, b: () => { black = !black; paint() }, '.': () => { black = !black; paint() },
      f: () => fullscreen(true), Escape: () => { if (!inWindow) end() },
    }[k] || (/^[1-9]$/.test(k) && (() => verse(+k)))
    if (act) { stop(); act() }
  }

  // --- The screens
  let win = null, lock, idle, was = false, dropped = false, tried = false // dropped: Esc closed a list, and the browser's full screen with it; tried: a swipe up has been left to the browser
  function fullscreen(asked) {
    if (barred) { if (asked) { tried = false; note = 'Swipe up on the slide to shrink the browser’s bars. To be rid of them, use Share, then Add to Home Screen, and open the hymnal from there.'; paint() } return }
    const e = inWindow ? win?.stage : root, d = e?.ownerDocument; if (!e) return
    if (d.fullscreenElement) return d.exitFullscreen()
    e.requestFullscreen?.().then(() => { was = true; dropped = false; d.defaultView.navigator.keyboard?.lock?.(['Escape']).catch(() => {}) }).catch(() => {}) // without it (iPhone), the show still fills the window
  }
  // Where the browser lets a page have Esc (keyboard.lock: Chrome, Edge), Esc in a list only closes the list. Elsewhere (Brave, Firefox, Safari)
  // it also leaves full screen, which a page can't stop, and can undo only at a key or click: so the next one does.
  const left = () => { calm(); if (!document.fullscreenElement && was && !inWindow) { was = false; if (ask$.hidden) end(); else { dropped = true; shut() } } }
  const back = () => { if (dropped && !over && !document.fullscreenElement) fullscreen() }
  async function popup() {
    if (win) return win.w.focus()
    let place = 'popup,width=1280,height=720'
    try { // Chromium can say where the other screen is, once allowed
      if (screen.isExtended && window.getScreenDetails) { const d = await getScreenDetails(), o = d.screens.find((x) => x !== d.currentScreen); if (o) place = `popup,left=${o.availLeft},top=${o.availTop},width=${o.availWidth},height=${o.availHeight},fullscreen` }
    } catch {}
    if (over) return
    const w = window.open('', '_blank', place)
    if (!w) { lost = 'The browser blocked the slide window. Allow pop-ups for this site, then press “Open the slide window”.'; return paint() }
    const d = w.document, st = d.createElement('div'); d.title = 'Slides'; d.documentElement.lang = 'en'; d.body.className = 'slidewindow'
    for (const x of document.querySelectorAll('link[rel=stylesheet], style')) { const y = d.importNode(x, true); if (y.href) y.href = x.href; d.head.append(y) }
    d.body.append(st); win = { w, stage: st }
    const mine = win, tip = d.createElement('p'); tip.className = 'tip'; tip.textContent = 'Move this window to the other screen, then click it (or press F) for full screen'
    d.body.append(tip); d.addEventListener('fullscreenchange', () => { tip.hidden = !!d.fullscreenElement })
    st.addEventListener('click', () => { if (d.fullscreenElement) step(1); else fullscreen() })
    w.addEventListener('keydown', keys, true)
    w.addEventListener('pagehide', () => { if (win === mine) { win = null; if (!over) { lost = 'The slide window was closed.'; paint() } } })
    lost = ''; paint(); setTimeout(() => { if (d.fullscreenElement || (w.innerHeight >= w.screen.height)) tip.hidden = true }, 800)
  }
  // Under a finger the bar stays away until a swipe up, then long enough to reach for it
  const wake = () => { root.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => root.classList.add('idle'), touch ? 4000 : 2500) }
  // Only a mouse that really moves wakes the bar: browsers also send pointermove when the page changes under a still one, or when a touchpad is brushed
  let spot = null, far = 0, seen = 0
  const calm = () => { spot = null }
  function mouse(e) {
    if (e.pointerType === 'touch') return
    const d = spot ? Math.hypot(e.screenX - spot[0], e.screenY - spot[1]) : 0
    far = e.timeStamp - seen > 300 ? d : far + d; seen = e.timeStamp; spot = [e.screenX, e.screenY]
    if (d && (far > 12 || !root.classList.contains('idle'))) wake()
  }
  const awake = async () => { try { if (document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen') } catch {} }
  const bye = () => win?.w.close()
  const tick = setInterval(() => { if (ui.clock) ui.clock.textContent = `${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}  ·  ${time(Date.now() - began)}` }, 500)
  function end() {
    if (over) return; over = true
    removeEventListener('keydown', keys, true); removeEventListener('pagehide', bye); document.removeEventListener('fullscreenchange', left); document.removeEventListener('visibilitychange', awake)
    clearTimeout(idle); clearInterval(tick); lock?.release().catch(() => {}); bye(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    removeEventListener('resize', paint); removeEventListener('resize', calm); dlg.close(); dlg.remove(); if (!inWindow) { delete html.dataset.show; delete html.dataset.barred }
    done(); if (barred) scrollTo(0, top)
  }
  stage.addEventListener('click', (e) => step(e.clientX < innerWidth / 3 ? -1 : 1))
  // One finger: sideways turns the slide, up shows the bar, down hides it. But while an iPhone's browser shows its bars, a swipe
  // up is the browser's, to shrink them, and the bar stays away then and for two seconds after. If they didn't shrink, the next is the bar's.
  const hide = () => { clearTimeout(idle); root.classList.add('idle'); if (ui.bar.contains(document.activeElement)) dlg.focus() }
  const short = el('div', { className: 'short' }); if (barred) root.append(short) // as tall as the page is while the browser's bars show
  const large = () => root.clientHeight > short.offsetHeight + 20
  let from = null, theirs = false, quiet = 0
  const moved = (t) => [t.clientX - from.x, t.clientY - from.y]
  function touchDown(e) {
    from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
    theirs = barred && e.currentTarget === stage && !large()
  }
  function touchMove(e) {
    if (!from) return
    const [dx, dy] = moved(e.touches[0]), upright = Math.abs(dy) > Math.abs(dx), up = upright && dy < 0
    if (e.cancelable && !(theirs && up)) e.preventDefault() // or the browser scrolls, and takes a tap soon after for the end of that
    if (!upright || Math.abs(dy) < 25) return
    if (!up || (theirs && !tried)) hide(); else if (Date.now() > quiet) wake()
  }
  function touchUp(e) {
    if (!from) return
    const [dx, dy] = moved(e.changedTouches[0]), gone = e.type === 'touchcancel' // the browser took the swipe over
    if (theirs && !tried && (gone || (dy < -40 && -dy > Math.abs(dx)))) { tried = true; quiet = Date.now() + 2000 }
    else if (!gone && e.currentTarget === stage && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { e.preventDefault(); step(dx < 0 ? 1 : -1) }
    from = null
  }
  if (!inWindow) for (const x of [stage, ui.bar]) {
    x.addEventListener('touchstart', touchDown, { passive: true }); x.addEventListener('touchmove', touchMove, { passive: false })
    x.addEventListener('touchend', touchUp); x.addEventListener('touchcancel', touchUp)
  }
  root.addEventListener('pointermove', mouse); addEventListener('resize', calm); root.addEventListener('click', back); ui.bar?.addEventListener('pointerdown', wake)
  ui.bar?.addEventListener('click', (e) => { if (e.detail && !over && ask$.hidden) dlg.focus() }) // a button clicked doesn't keep the focus, which would keep the bar up
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (!ask$.hidden) shut(); else if (!inWindow) end() })
  addEventListener('keydown', keys, true); addEventListener('pagehide', bye); document.addEventListener('fullscreenchange', left); document.addEventListener('visibilitychange', awake)
  if (touch && !inWindow) addEventListener('resize', paint); if (barred) html.dataset.barred = ''
  document.body.append(dlg); dlg.showModal(); dlg.focus(); if (touch || apart) root.classList.add('idle'); else wake(); awake(); paint()
  if (inWindow) popup(); else fullscreen()
  open(cur, start).then(makeAll)
}
