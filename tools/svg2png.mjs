// svg2png: rasterise SVG files with headless Chromium (for looking at layout previews).
//   node tools/svg2png.mjs a.svg b.svg ...   -> a.png b.png
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
const t = setTimeout(() => process.exit(2), 60000)
const b = await chromium.launch()
try {
  for (const f of process.argv.slice(2)) {
    const svg = readFileSync(f, 'utf8')
    const [, w, h] = svg.match(/width="([\d.]+)" height="([\d.]+)"/)
    const p = await b.newPage({ viewport: { width: Math.ceil(+w), height: Math.ceil(+h) } })
    await p.setContent(`<body style="margin:0">${svg}</body>`)
    await p.screenshot({ path: f.replace(/\.svg$/, '.png') })
    await p.close()
  }
} finally { await b.close(); clearTimeout(t) }
