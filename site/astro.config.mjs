import { defineConfig } from 'astro/config'
import safariRegex from './safari-regex.mjs'
import offlineFiles from './offline-files.mjs'
import { PRIVATE } from './src/lib/root.js'
// Its own folder, never the dist/ that is deployed, and its own port, so the browser keeps the two sites' downloads apart
// (host: also on the local network and Tailscale, to open it on a phone; allowedHosts: by this computer's name there too)
const own = PRIVATE ? { outDir: '../private/dist', server: { port: 4330, host: true, allowedHosts: ['.ts.net', '.local', 'legiontemple'] } } : {}
// The slides' engraving worker: its files are named as the page's are, so that both use one copy of the music fonts
const names = { entryFileNames: '_astro/[name].[hash].js', chunkFileNames: '_astro/[name].[hash].js', assetFileNames: '_astro/[name].[hash][extname]' }
export default defineConfig({
    site: 'https://hymnal.trbclamirada.org',
    ...own,
    devToolbar: { enabled: false },
    build: { concurrency: 8 },
    experimental: {
        incrementalBuild: true,
    },
    integrations: [offlineFiles()],
    vite: {
        plugins: [safariRegex()],
        worker: { format: 'es', rolldownOptions: { output: names } }
    }
})
