import { defineConfig } from 'astro/config'
import safariRegex from './safari-regex.mjs'
import offlineFiles from './offline-files.mjs'
import { PRIVATE } from './src/lib/root.js'
// Its own folder, never the dist/ that is deployed, and its own port, so the browser keeps the two sites' downloads apart
const own = PRIVATE ? { outDir: '../private/dist', server: { port: 4330 } } : {}
export default defineConfig({ ...own, devToolbar: { enabled: false }, build: { concurrency: 4 }, integrations: [offlineFiles()], vite: { plugins: [safariRegex()] } })
