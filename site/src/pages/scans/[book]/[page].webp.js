// The page scans, data/<book>/scans/<page>.webp. Only the private copy has any.
import fs from 'node:fs'
import { BOOKS } from '../../../lib/books.js'
import { ROOT } from '../../../lib/root.js'
const dir = (book) => `${ROOT}/data/${book}/scans`
export const getStaticPaths = () => BOOKS.filter((b) => fs.existsSync(dir(b.id))).flatMap((b) => fs.readdirSync(dir(b.id)).filter((f) => f.endsWith('.webp')).map((f) => ({ params: { book: b.id, page: f.slice(0, -5) } })))
export const GET = ({ params }) => new Response(fs.readFileSync(`${dir(params.book)}/${params.page}.webp`), { headers: { 'content-type': 'image/webp' } })
