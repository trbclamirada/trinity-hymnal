// Engraves verses for build.js, one after another as they are asked for
import { engraveVerse } from './engrave.js'
let turn = Promise.resolve()
onmessage = ({ data: { id, job } }) => {
  turn = turn.then(() => engraveVerse(job)).then((out) => postMessage({ id, out }), (e) => postMessage({ id, error: String(e?.message ?? e) }))
}
