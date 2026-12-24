import { BOOKS, load } from '../../../lib/books.js'
import { deckFor } from '../../../lib/deck.js'
export const getStaticPaths = () => BOOKS.flatMap((b) => load(b.id).hymns.map((h) => ({ params: { book: b.id, hymn: h.slug } })))
export const GET = async ({ params }) => { const book = load(params.book); return new Response(JSON.stringify(await deckFor(book, book.hymns.find((h) => h.slug === params.hymn)))) }
