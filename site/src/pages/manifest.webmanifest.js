// Added to a phone's home screen, the site opens without the browser's bars: the only full screen an iPhone has for slides
import icon from '../icon.png'
import { BOOKS } from '../lib/books.js'
const name = BOOKS.length === 1 ? BOOKS[0].title : 'Hymnals'
export const GET = () => new Response(JSON.stringify({ name, short_name: name, id: '/', start_url: '/', scope: '/', display: 'standalone', icons: [{ src: icon.src, sizes: '512x512', type: 'image/png' }] }), { headers: { 'content-type': 'application/manifest+json' } })
