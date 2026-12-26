// After a build: dist/offline.json, every file of the site with a hash of what is in it, for downloading the hymnal and keeping
// it up to date (src/lib/offline.js), and dist/sw.js, the service worker that serves the download (src/sw.js).
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
const LEAVE = /^(404\.html|sw\.js|offline\.json|manifest\.webmanifest|og-image\.jpg)$|\.map$|LICENSE|OFL\.txt$/
export default () => ({
  name: 'offline-files',
  hooks: {
    'astro:build:done': ({ dir, logger }) => {
      const root = fileURLToPath(dir), files = {}, hash = (b) => createHash('sha256').update(b).digest('hex').slice(0, 12)
      let bytes = 0, disk = 0
      for (const f of fs.readdirSync(root, { recursive: true, withFileTypes: true })) {
        const p = path.join(f.parentPath, f.name), rel = path.relative(root, p).split(path.sep).join('/')
        if (!f.isFile() || LEAVE.test(rel)) continue
        const b = fs.readFileSync(p); disk += b.length
        bytes += /\.(png|webp|woff2)$/.test(rel) ? b.length : gzipSync(b, { level: 5 }).length // about what is sent
        files[`/${rel.replace(/(^|\/)index\.html$/, '$1')}`] = hash(b)
      }
      const version = hash(JSON.stringify(Object.entries(files).sort()))
      fs.writeFileSync(path.join(root, 'offline.json'), JSON.stringify({ version, bytes, disk, files }))
      fs.copyFileSync(new URL('./src/sw.js', import.meta.url), path.join(root, 'sw.js'))
      logger.info(`${Object.keys(files).length} files, ${(bytes / 1e6).toFixed(1)} MB to download, ${(disk / 1e6).toFixed(0)} MB kept`)
    },
  },
})
