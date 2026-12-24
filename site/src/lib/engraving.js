/** How a hymn's page engraves a setting: the same when it is built (scores.js) and when the reader changes the key (player.js). */
export const pageOptions = (s, transpose) => ({
  staffWidth: 720, stanzas: s.stanzas?.length ? s.stanzas.map((st) => st.join('\n')) : undefined, refrain: s.refrain?.length ? s.refrain.join('\n') : undefined,
  transpose, amen: s.amen ? 'add' : 'none',
})
