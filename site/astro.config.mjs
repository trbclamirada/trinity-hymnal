import { defineConfig } from 'astro/config'
import safariRegex from './safari-regex.mjs'
export default defineConfig({ devToolbar: { enabled: false }, build: { concurrency: 4 }, vite: { plugins: [safariRegex()] } })
