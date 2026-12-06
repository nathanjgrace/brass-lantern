// art-sheet: lay out generated pictures that have not been reviewed yet on numbered
// contact sheets, so each one can be checked against its brief before it is allowed
// into the pack. Writes <prefix>-N.png and <prefix>.json (number -> picture).
//   PLAYWRIGHT_BROWSERS_PATH=.tools/pw node tools/art-sheet.mjs <pack dir> <prefix> [max sheets]
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join, basename } from 'node:path'
import { chromium } from 'playwright'

const [packDir, prefix, maxSheets = 6] = process.argv.slice(2)
const manifest = JSON.parse(readFileSync(join(packDir, 'art/manifest.json'), 'utf8'))
const rawDir = join('private/art-raw', basename(packDir))
const reviewFile = join(rawDir, 'review.json')
const review = existsSync(reviewFile) ? JSON.parse(readFileSync(reviewFile, 'utf8')) : { approved: [], attempts: {} }
const pending = manifest.images.filter(im => existsSync(join(rawDir, im.out.replace(/\.\w+$/, '.jpg'))) && !review.approved.includes(im.out))
const PER = 12
const index = {}
const killer = setTimeout(() => process.exit(2), 200_000)
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 900 } })
  for (let s = 0; s * PER < pending.length && s < +maxSheets; s++) {
    const batch = pending.slice(s * PER, s * PER + PER)
    const cells = batch.map((im, i) => {
      const n = s * PER + i + 1
      index[n] = im.out
      const b64 = readFileSync(join(rawDir, im.out.replace(/\.\w+$/, '.jpg'))).toString('base64')
      const label = `${n}. ${im.label || im.out.replace(/^.*\//, '').replace(/\.\w+$/, '')}`
      return `<div style="width:320px"><div style="height:200px;overflow:hidden;background:#000;display:grid;place-content:center"><img src="data:image/jpeg;base64,${b64}" style="max-width:320px;max-height:200px"></div><div style="font:600 13px sans-serif;padding:2px 0 6px">${label}</div></div>`
    }).join('')
    await page.setContent(`<body style="margin:0;background:#fff"><div id="s" style="display:flex;flex-wrap:wrap;gap:6px;padding:6px;width:1310px">${cells}</div></body>`)
    await (await page.$('#s')).screenshot({ path: `${prefix}-${s + 1}.png` })
  }
  writeFileSync(`${prefix}.json`, JSON.stringify(index, null, 1))
  console.log(`${pending.length} awaiting review; ${Object.keys(index).length} on sheets`)
} finally { await browser.close(); clearTimeout(killer) }
