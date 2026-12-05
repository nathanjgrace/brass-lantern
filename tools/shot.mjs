// shot: start the dev server, open the game in headless Chromium, optionally play a few
// commands, and save a screenshot. Everything is torn down at the end (the box is small).
//   PLAYWRIGHT_BROWSERS_PATH=.tools/pw node tools/shot.mjs out.png "zork1" "open mailbox;n" [--open=inventory] [--w=1440 --h=900]
import { createServer } from 'vite'
import { chromium } from 'playwright'

const [out = 'shot.png', game = 'zork1', script = '', ...rest] = process.argv.slice(2)
const opt = Object.fromEntries(rest.map(a => a.replace(/^--/, '').split('=')))
const W = +(opt.w || 1440), H = +(opt.h || 900), scale = +(opt.scale || 2)

const killer = setTimeout(() => { console.error('shot: timed out'); process.exit(2) }, 90_000)
const server = await createServer({ server: { port: 5181, strictPort: false }, logLevel: 'error' })
await server.listen()
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: scale })
  page.on('pageerror', e => console.error('page error:', e.message))
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()) })
  const q = new URLSearchParams({ game, ...(script ? { script } : {}) })
  await page.goto(`${url}?${q}`)
  try {
    await page.waitForSelector('.cmd-input:not([disabled]), .key-prompt', { timeout: 20_000 })
  } catch (e) {
    console.error('page text:', (await page.innerText('body')).slice(0, 800))
    await page.screenshot({ path: out.replace(/\.png$/, '-fail.png') })
    throw e
  }
  const n = script ? script.split(';').length : 0
  await page.waitForFunction(k => window.mif && window.mif.entries.value.filter(e => e.command !== undefined).length >= k && window.mif.waiting.value, n, { timeout: 30_000 })
  if (opt.open === 'inventory') await page.keyboard.press('Alt+i')
  if (opt.open === 'hints') {
    await page.keyboard.press('Alt+h')
    await page.waitForTimeout(400)
    const q = await page.$('.hint-q-btn'); if (q) { await q.click(); const r = await page.$('.btn-reveal'); if (r) await r.click() }
  }
  if (opt.open === 'map') await page.keyboard.press('Alt+m')
  await page.waitForTimeout(1400)                 // let entrance animations settle
  await page.screenshot({ path: out })
  console.log('saved', out)
} finally {
  await browser.close()
  await server.close()
  clearTimeout(killer)
}
