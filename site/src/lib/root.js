// Where data/ is: the project folder, or its private/ with HYMNAL_PRIVATE=1 (npm run dev:private and so on), which has every hymn, the
// copyrighted ones and the page scans too, to look at on this computer. git ignores private/, and that build goes to private/dist.
import path from 'node:path'
export const PRIVATE = !!process.env.HYMNAL_PRIVATE
export const ROOT = path.resolve(process.cwd(), '..', PRIVATE ? 'private' : '.')
