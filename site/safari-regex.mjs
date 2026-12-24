// pulpweaver4 tests a character's script with \p{sc=Zzzz} ("Unknown"), which Safari learned in version 26: older ones refuse the whole
// expression ("invalid property expression") and no slide music is engraved. Unknown is exactly the unassigned, private-use and surrogate
// characters, which every browser knows. Changed in node_modules when Astro starts, so the dev server, the build and its worker all get it.
// Can go when pulpweaver4 stops using Zzzz.
import fs from 'node:fs'
import path from 'node:path'
const DIR = path.resolve('node_modules/pulpweaver4/dist')
export default () => ({
  name: 'safari-regex',
  config() {
    for (const f of fs.readdirSync(DIR, { recursive: true, withFileTypes: true })) {
      if (!f.isFile() || !/\.(js|txt)$/.test(f.name)) continue // (.txt: a worker's code)
      const p = path.join(f.parentPath, f.name), s = fs.readFileSync(p, 'utf8')
      if (s.includes('\\p{sc=Zzzz}')) fs.writeFileSync(p, s.replaceAll('\\p{sc=Zzzz}', '\\p{Cn}\\p{Co}\\p{Cs}'))
    }
  },
})
