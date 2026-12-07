// art-convert: trim the bottom strip off each raw image and write a compressed WebP into
// the pack. Uses headless Chromium for the image work (the box has no image tools).
//   PLAYWRIGHT_BROWSERS_PATH=.tools/pw node tools/art-convert.mjs public/packs/zork1
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs'
import { dirname, join, basename } from 'node:path'
import { chromium } from 'playwright'

const [packDir] = process.argv.slice(2)
const manifest = JSON.parse(readFileSync(join(packDir, 'art/manifest.json'), 'utf8'))
const rawDir = join('private/art-raw', basename(packDir))
const reviewFile = join(rawDir, 'review.json')
const approved = existsSync(reviewFile) ? JSON.parse(readFileSync(reviewFile, 'utf8')).approved : []
// Only pictures that passed review go into the pack.
const todo = manifest.images.filter(im => approved.includes(im.out)).filter(im => {
  const raw = join(rawDir, im.out.replace(/\.\w+$/, '.jpg')), out = join(packDir, 'art', im.out)
  return existsSync(raw) && (!existsSync(out) || statSync(out).mtimeMs < statSync(raw).mtimeMs)
})
if (!todo.length) { console.log('nothing to convert'); process.exit(0) }
const killer = setTimeout(() => { console.error('art-convert: timed out'); process.exit(2) }, 240_000)
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const im of todo) {
    const b64 = readFileSync(join(rawDir, im.out.replace(/\.\w+$/, '.jpg'))).toString('base64')
    const out = await page.evaluate(async ({ b64, trim, scale }) => {
      const img = new Image()
      img.src = `data:image/jpeg;base64,${b64}`
      await img.decode()
      const w = Math.round(img.width * scale), h = Math.round((img.height - trim) * scale)
      const c = document.createElement('canvas'); c.width = w; c.height = h
      c.getContext('2d').drawImage(img, 0, 0, img.width, img.height - trim, 0, 0, w, h)
      return c.toDataURL('image/webp', 0.82).split(',')[1]
    }, { b64, trim: 48, scale: im.size === 'room' || im.size === 'under' ? 1 : 0.75 })
    const dest = join(packDir, 'art', im.out)
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, Buffer.from(out, 'base64'))
  }
  console.log(`converted ${todo.length}`)
} finally { await browser.close(); clearTimeout(killer) }
