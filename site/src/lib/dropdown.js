// The site's dropdowns, in place of the browser's: a list under a button (every <select>), or under a box to type in (the font)
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const CHEVRON = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
let count = 0
/** Ctrl+J and Ctrl+K move down and up in every list on the site: 1, -1, or 0 for any other key. */
export const vimMove = (e) => (e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey ? { j: 1, k: -1 }[e.key.toLowerCase()] || 0 : 0)
/** A list for `field`, inside `box`. `rows()` gives [{ label, note, face, on, group, pick }]; `first(rows)` the one to start from.
 * `glued`: the page's layout holds the list under the box, not coordinates, which an iPhone's keyboard puts out of step. Not for a box inside something that scrolls. */
function menu(box, field, rows, first, glued) {
  const list = el('div', { className: 'menu', id: `menu${++count}`, popover: 'manual' }); list.setAttribute('role', 'listbox'); box.append(list)
  if (glued) { list.popover = null; list.hidden = true; list.classList.add('glued') }
  field.setAttribute('aria-haspopup', 'listbox'); field.setAttribute('aria-expanded', 'false'); field.setAttribute('aria-controls', list.id)
  if (field.getAttribute('aria-label')) list.setAttribute('aria-label', field.getAttribute('aria-label'))
  let now = [], sel = -1, open = false
  const mark = (i, scroll = true) => { list.querySelector('.at')?.classList.remove('at'); sel = i; const o = now[i]?.el; if (!o) return field.removeAttribute('aria-activedescendant'); o.classList.add('at'); field.setAttribute('aria-activedescendant', o.id); if (scroll) list.scrollTop = Math.max(o.offsetTop + o.offsetHeight + 5 - list.clientHeight, Math.min(list.scrollTop, o.offsetTop - 5)) } // only the list, never the page
  function place() {
    const r = box.getBoundingClientRect(), v = window.visualViewport, end = v ? v.offsetTop + v.height : innerHeight, below = end - r.bottom - 12, // above a phone's keyboard
      above = r.top - 12, up = below < 200 && above > below
    if (glued) { list.style.maxHeight = `${Math.max(160, below)}px`; return }
    Object.assign(list.style, { minWidth: `${r.width}px`, maxHeight: `${Math.min(360, up ? above : below)}px`, left: `${Math.max(8, Math.min(r.left, innerWidth - list.offsetWidth - 8))}px`, top: up ? 'auto' : `${r.bottom + 4}px`, bottom: up ? `${innerHeight - r.top + 4}px` : 'auto' })
  }
  function fill() {
    let group
    now = rows(); list.replaceChildren()
    now.forEach((r, i) => {
      if (r.group && r.group !== group) list.append(el('div', { className: 'group', textContent: r.group })); group = r.group
      const o = el('div', { id: `${list.id}-${i}`, className: 'opt' }, el('span', { textContent: r.label })); o.setAttribute('role', 'option'); o.setAttribute('aria-selected', !!r.on)
      if (r.face) { const s = el('span', { className: 'sample', textContent: 'Praise the Lord' }); s.style.fontFamily = r.face; s.setAttribute('aria-hidden', 'true'); o.append(s) } else if (r.note) o.append(el('span', { className: 'sample', textContent: r.note }))
      o.addEventListener('pointermove', () => { if (sel !== i) mark(i, false) }); o.addEventListener('click', () => take(i))
      r.el = o; list.append(o)
    })
    if (open) place(); mark(first(now))
  }
  const shut = () => { if (!open) return; open = false; if (glued) list.hidden = true; else if (list.matches(':popover-open')) list.hidePopover(); field.setAttribute('aria-expanded', 'false'); field.removeAttribute('aria-activedescendant') }
  const show = () => { if (open || field.disabled) return; open = true; if (glued) list.hidden = false; else list.showPopover(); field.setAttribute('aria-expanded', 'true'); fill() }
  const take = (i) => { const r = now[i]; if (!r) return; if (!r.stay) shut(); r.pick() }
  list.addEventListener('pointerdown', (e) => e.preventDefault()) // the field keeps the focus
  list.addEventListener('click', (e) => e.preventDefault()) // a <label> round it would click the field, and open it again
  field.addEventListener('blur', shut)
  for (const w of [window, window.visualViewport]) w?.addEventListener('resize', () => { if (open) place() }) // a phone's keyboard coming up is a resize too
  addEventListener('scroll', (e) => { if (open && e.target !== list) place() }, true)
  return { list, show, shut, fill, take, mark, isOpen: () => open, rows: () => now, sel: () => sel, move: (d) => { const n = now.length; if (n) mark(Math.max(0, Math.min(n - 1, sel + d))) } }
}

/** Puts the styled list in place of a <select>, which stays, hidden, as the value: it still sends `change`. */
export function dropdown(select) {
  const box = el('span', { className: 'drop' }), label = el('span'), b = el('button', { type: 'button', className: 'dropbtn' }, label), named = select.getAttribute('aria-label') || select.closest('label')?.firstChild?.textContent.trim()
  b.insertAdjacentHTML('beforeend', CHEVRON); b.setAttribute('role', 'combobox')
  const say = () => { label.textContent = select.selectedOptions[0]?.textContent || ''; if (named) b.setAttribute('aria-label', `${named}: ${label.textContent}`) }
  if (select.isConnected) select.before(box); box.append(b, select); select.hidden = true; say()
  const set = (i) => { if (i === select.selectedIndex) return; select.selectedIndex = i; say(); select.dispatchEvent(new Event('change', { bubbles: true })) }
  const m = menu(box, b, () => [...select.options].map((o, i) => ({ label: o.textContent, note: o.dataset.note, on: o.selected, pick: () => set(i) })), () => select.selectedIndex)
  let typed = '', wait
  b.addEventListener('click', (e) => { e.preventDefault(); if (m.isOpen()) m.shut(); else { b.focus(); m.show() } }) // preventDefault: a <label> round it would click twice
  b.addEventListener('keydown', (e) => {
    if (vimMove(e) && m.isOpen()) { e.preventDefault(); e.stopPropagation(); return m.move(vimMove(e)) }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const go = { ArrowDown: () => m.move(1), ArrowUp: () => m.move(-1), Home: () => m.mark(0), End: () => m.mark(m.rows().length - 1), PageDown: () => m.move(8), PageUp: () => m.move(-8), Enter: () => m.take(m.sel()), ' ': () => m.take(m.sel()), Escape: m.shut }[e.key]
    if (!m.isOpen()) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); m.show() } return }
    if (go) { e.preventDefault(); go() } else if (e.key.length === 1) {
      clearTimeout(wait); wait = setTimeout(() => { typed = '' }, 700); typed += e.key.toLowerCase()
      const i = m.rows().findIndex((r) => r.label.toLowerCase().startsWith(typed)); if (i >= 0) m.mark(i)
    } else return
    e.stopPropagation()
  })
  select.addEventListener('change', say); select.addEventListener('relabel', say) // `relabel`: its options were changed, not its choice
  return box
}

/** Turns a text box into one with a list under it. `rows(text)` gives the rows for what is typed ('' when just opened); `leave` tidies what was typed without choosing. */
export function combobox(input, rows, leave, glued = false) {
  const box = el('span', { className: 'drop' }), more = el('button', { type: 'button', tabIndex: -1, className: 'dropmore', innerHTML: CHEVRON }); more.setAttribute('aria-label', 'Show the list')
  input.before(box); box.append(input, more); input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list')
  let typing = false
  const m = menu(box, input, () => rows(typing ? input.value.trim() : ''), (r) => (typing ? 0 : r.findIndex((x) => x.on)), glued)
  const open = () => { typing = false; m.show(); input.select() }
  more.addEventListener('pointerdown', (e) => e.preventDefault()); more.addEventListener('click', (e) => { e.preventDefault(); if (m.isOpen()) m.shut(); else { input.focus(); open() } })
  input.addEventListener('click', () => { if (!m.isOpen()) open() })
  input.addEventListener('input', () => { typing = true; if (m.isOpen()) m.fill(); else m.show() })
  input.addEventListener('blur', () => { if (typing) leave(); typing = false })
  input.addEventListener('keydown', (e) => {
    if (vimMove(e) && m.isOpen()) { e.preventDefault(); e.stopPropagation(); return m.move(vimMove(e)) }
    const go = { ArrowDown: () => (m.isOpen() ? m.move(1) : open()), ArrowUp: () => (m.isOpen() ? m.move(-1) : open()), PageDown: () => m.move(8), PageUp: () => m.move(-8), Enter: () => { if (m.isOpen()) m.take(m.sel()); typing = false }, Escape: () => { if (!m.isOpen()) return; m.shut(); typing = false; leave(true) } }[e.key]
    if (go) { e.preventDefault(); e.stopPropagation(); go() }
  })
  return { fill: () => m.isOpen() && m.fill() }
}
