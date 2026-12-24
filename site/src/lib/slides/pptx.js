// PowerPoint: words as text that can be edited, music as pictures (its fonts are not on other machines)
import { W, H, WIDE, COLORS, el, fontOf, titleSize, foot } from './build.js'
let faces
const dataUrl = async (u) => { const b = await (await fetch(u)).blob(); return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b) }) }
async function picture(b, ink) {
  faces ??= Promise.all([['Leland', '/fonts/Leland.otf'], ['Liberation Serif', '/fonts/LiberationSerif-Regular.ttf']].map(async ([n, u]) => `@font-face{font-family:'${n}';src:url(${await dataUrl(u)})}`)).then((x) => x.join(''))
  const svg = new DOMParser().parseFromString(b.svg, 'image/svg+xml').documentElement, k = 2.5
  svg.setAttribute('width', b.w * k); svg.setAttribute('height', b.h * k); svg.style.color = `#${ink}`
  const st = document.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = await faces; svg.prepend(st)
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }))
  try {
    const img = new Image(); img.src = url; await img.decode()
    const c = el('canvas', { width: Math.round(b.w * k), height: Math.round(b.h * k) }); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/png')
  } finally { URL.revokeObjectURL(url) }
}
export async function powerpoint(deck, slides, look, mode) {
  const bg = look.bg, PPT_FONT = fontOf(look.font).file
  const { default: Pptx } = await import('pptxgenjs')
  const p = new Pptx(), c = COLORS[bg], inch = (px) => px / 96, pt = (px) => Math.round(px * 7.5) / 10
  p.layout = 'LAYOUT_WIDE'; p.title = [deck.number, deck.name].filter(Boolean).join(' '); p.theme = { headFontFace: PPT_FONT, bodyFontFace: PPT_FONT }
  const base = { fontFace: PPT_FONT, color: c.ink, margin: 0 }
  for (const [i, s] of slides.entries()) {
    const sl = p.addSlide(); sl.background = { color: c.bg }
    if (s.kind === 'title') sl.addText([
      ...(deck.number != null ? [{ text: String(deck.number), options: { fontSize: pt(72), breakLine: true } }] : []),
      { text: deck.name, options: { fontSize: pt(titleSize(deck, look.font)), breakLine: true } }, { text: ' ', options: { fontSize: pt(20), breakLine: true } },
      ...s.credits.map((t) => ({ text: t, options: { fontSize: pt(20), breakLine: true } })),
    ], { ...base, x: inch(80), y: inch(40), w: inch(WIDE), h: inch(640), align: 'center', valign: 'middle' })
    else if (s.kind === 'words') sl.addText(s.lines.map((t) => ({ text: t, options: { breakLine: true } })), { ...base, x: inch(80), y: inch(30), w: inch(WIDE), h: inch(620), align: 'center', valign: 'middle', fontSize: pt(s.size), italic: !!(s.refrain && look.italic), lineSpacingMultiple: 1.1 })
    else for (const [n, b] of s.boxes.entries()) sl.addImage({ data: await picture(b, c.ink), x: inch(b.x), y: inch(b.y), w: inch(b.w), h: inch(b.h), altText: n ? 'Music, continued' : `Music with the words: ${s.alt}` })
    const f = foot(deck, slides, i, look)
    if (f.left) sl.addText(f.left, { ...base, x: inch(38), y: inch(676), w: inch(850), h: inch(28), fontSize: pt(19), transparency: 35 })
    if (f.right) sl.addText(f.right, { ...base, x: inch(892), y: inch(676), w: inch(350), h: inch(28), fontSize: pt(19), align: 'right', transparency: 35 })
  }
  await p.writeFile({ fileName: `${p.title.replace(/[^\p{L}\p{N} ,'’-]+/gu, '').slice(0, 80).trim()}${mode === 'music' ? ' (music)' : ''}.pptx` })
}

