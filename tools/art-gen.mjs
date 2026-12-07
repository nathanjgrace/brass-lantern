// art-gen: make a pack's artwork with Pollinations.ai (free, no account: one image every
// 45 seconds per address). Reads <pack>/art/manifest.json, fetches every image that is not
// there yet into private/art-raw/, and is safe to stop and rerun. tools/art-convert.mjs then
// trims and compresses the raw files into the pack.
//   node tools/art-gen.mjs public/packs/zork1 [max-images]
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, basename } from 'node:path'

const [packDir, maxArg] = process.argv.slice(2)
const manifest = JSON.parse(readFileSync(join(packDir, 'art/manifest.json'), 'utf8'))
const rawDir = join('private/art-raw', basename(packDir))
const max = +(maxArg || 1e9)
// Extra rows are requested below the picture and trimmed off later (the free tier marks that strip).
const SIZES = { item: [448, 448 + 48], being: [448, 448 + 48], room: [640, 400 + 48], under: [640, 400 + 48] }
const sleep = ms => new Promise(r => setTimeout(r, ms))
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 1000000 }

const reviewFile = join(rawDir, 'review.json')
const review = () => (existsSync(reviewFile) ? JSON.parse(readFileSync(reviewFile, 'utf8')) : { approved: [], attempts: {} })
let made = 0
for (const im of manifest.images) {
  if (made >= max) break
  const raw = join(rawDir, im.out.replace(/\.\w+$/, '.jpg'))
  if (existsSync(raw)) continue
  const [w, h] = SIZES[im.size || 'item']
  const style = manifest.styles[im.size || 'item']
  const prompt = style.replace('{subject}', im.prompt)
  // A rejected picture is tried again with a different seed.
  const tries = review().attempts[im.out] || 0
  if (tries > 4) continue
  const seed = (im.seed ?? hash(im.seedOf || im.out)) + tries * 7919
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${w}&height=${h}&seed=${seed}&nologo=true${manifest.negative?.[im.size || 'item'] ? `&negative_prompt=${encodeURIComponent(manifest.negative[im.size || 'item'])}` : ''}`
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120_000) })
      if (res.status === 200 && (res.headers.get('content-type') || '').startsWith('image/')) {
        mkdirSync(dirname(raw), { recursive: true })
        writeFileSync(raw, Buffer.from(await res.arrayBuffer()))
        made++
        console.log(`${new Date().toISOString().slice(11, 19)} ${made} ${im.out}`)
        await sleep(46_000)
        break
      }
      const body = await res.text()
      const wait = +(body.match(/Retry after (\d+)s/)?.[1] || 30)
      await sleep((wait + 2) * 1000)
    } catch (e) { console.log('retry', im.out, String(e).slice(0, 80)); await sleep(20_000) }
  }
}
const left = manifest.images.filter(im => !existsSync(join(rawDir, im.out.replace(/\.\w+$/, '.jpg')))).length
console.log(`done: ${made} made this run, ${left} still to make`)
