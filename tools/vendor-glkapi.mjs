// Make an ES-module copy of glkapi.js (Andrew Plotkin's Glk API in JavaScript, MIT, as
// shipped in glkote-term). The original is sloppy-mode script code: it assigns implicit
// globals (`Glk = ...`, `split = ...`), which throw inside strict ES modules. So the
// vendored module runs the unmodified source through the Function constructor, whose body
// is sloppy, and exports the API object it returns. Rerun after updating glkote-term.
//   node tools/vendor-glkapi.mjs
import { readFileSync, writeFileSync } from 'node:fs'
const src = readFileSync('node_modules/glkote-term/src/glkapi.js', 'utf8')
if (!/^Glk = function\(\) \{/m.test(src)) throw new Error('glkapi.js layout changed; check the vendoring')
const body = src.replace(/^Glk = function\(\) \{/m, 'var Glk = function() {') + '\nreturn Glk;\n'
const out = `// Vendored from glkote-term/src/glkapi.js (MIT, Andrew Plotkin) by tools/vendor-glkapi.mjs.
// Do not edit: regenerate instead. The source runs in sloppy mode on purpose (see the tool).
const source = ${JSON.stringify(body)}
// eslint-disable-next-line no-new-func
const make = new Function('module', source)
/** A fresh, independent Glk library instance. One per running story (glkapi is a singleton inside). */
export function createGlk() { return make(undefined) }
`
writeFileSync('src/vendor/glkapi.js', out)
console.log('wrote src/vendor/glkapi.js', out.length, 'bytes')
