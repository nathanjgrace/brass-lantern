// art-review: record the verdicts from a contact sheet. Approved pictures may be converted
// into the pack; rejected ones are deleted and will be generated again with a new seed.
//   node tools/art-review.mjs <pack dir> <sheet prefix> --ok 1,2,5-9 --no 3,4
import { readFileSync, existsSync, writeFileSync, rmSync } from 'node:fs'
import { join, basename } from 'node:path'
const [packDir, prefix, ...rest] = process.argv.slice(2)
const rawDir = join('private/art-raw', basename(packDir))
const reviewFile = join(rawDir, 'review.json')
const review = existsSync(reviewFile) ? JSON.parse(readFileSync(reviewFile, 'utf8')) : { approved: [], attempts: {} }
const index = JSON.parse(readFileSync(`${prefix}.json`, 'utf8'))
const nums = s => (s || '').split(',').filter(Boolean).flatMap(p => { const [a, b] = p.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a] })
const arg = k => { const i = rest.indexOf(k); return i >= 0 ? nums(rest[i + 1]) : [] }
for (const n of arg('--ok')) { const out = index[n]; if (out && !review.approved.includes(out)) review.approved.push(out) }
for (const n of arg('--no')) {
  const out = index[n]; if (!out) continue
  review.attempts[out] = (review.attempts[out] || 0) + 1
  rmSync(join(rawDir, out.replace(/\.\w+$/, '.jpg')), { force: true })
}
writeFileSync(reviewFile, JSON.stringify(review, null, 1))
console.log(`${review.approved.length} approved in total; ${Object.keys(review.attempts).length} have been regenerated at least once`)
