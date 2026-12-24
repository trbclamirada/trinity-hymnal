import { defineConfig } from 'astro/config'
import safariRegex from './safari-regex.mjs'
import offlineFiles from './offline-files.mjs'
export default defineConfig({ devToolbar: { enabled: false }, build: { concurrency: 4 }, integrations: [offlineFiles()], vite: { plugins: [safariRegex()] } })
