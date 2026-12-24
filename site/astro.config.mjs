import { defineConfig } from 'astro/config'
export default defineConfig({ devToolbar: { enabled: false }, build: { concurrency: 4 } })
