// shot: start the dev server, open the game in headless Chromium, optionally play a few
// commands, and save a screenshot. Everything is torn down at the end (the box is small).
//   PLAYWRIGHT_BROWSERS_PATH=.tools/pw node tools/shot.mjs out.png zork1 "open mailbox;n" [options]
// Options: --open=menu|hints|map|save|load  --title (stay on the title screen)
//          --set='{"display":"classic","system":"c64"}' (settings)  --w=1440 --h=900 --scale=2
//          --click=".css-selector" (click after loading)  --eval="js run in the page"
import { createServer } from 'vite'
import { chromium } from 'playwright'

const [out = 'shot.png', game = 'zork1', script = '', ...rest] = process.argv.slice(2)
const opt = Object.fromEntries(rest.map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || '1'] }))
const W = +(opt.w || 1440), H = +(opt.h || 900), scale = +(opt.scale || 2)

const killer = setTimeout(() => { console.error('shot: timed out'); process.exit(2) }, 100_000)
const server = await createServer({ server: { port: 5181, strictPort: false }, logLevel: 'error' })
await server.listen()
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: scale, colorScheme: opt.scheme || 'dark' })
  if (opt.set) await ctx.addInitScript(s => { localStorage.setItem('bl:settings', s) }, opt.set)
  const page = await ctx.newPage()
  page.on('pageerror', e => console.error('page error:', e.message))
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()) })
  const q = new URLSearchParams({ game })
  if (!opt.title) { q.set('start', '1'); if (script) q.set('script', script) }
  await page.goto(`${url}?${q}`)
  try {
    await page.waitForSelector('.prompt-input:not([disabled]), .key-prompt, .c-input, .c-cursor, .tbtn', { timeout: 20_000 })
    if (script && !opt.title) await page.waitForFunction(() => window.mifScriptDone, null, { timeout: 40_000 })
  } catch (e) {
    console.error('page text:', (await page.innerText('body')).slice(0, 800))
    await page.screenshot({ path: out.replace(/\.png$/, '-fail.png') })
    throw e
  }
  const key = { hints: 'Alt+h', map: 'Alt+m', save: 'Control+s', load: 'Control+o' }[opt.open]
  if (key) await page.keyboard.press(key)
  if (opt.open === 'menu') await page.click('.bar .btn:last-child, .classic-menu')
  if (opt.open === 'hints') {
    await page.waitForTimeout(400)
    const h = await page.$('.hint-q-btn'); if (h) { await h.click(); const r = await page.$('.btn-reveal'); if (r) await r.click() }
  }
  if (opt.click) for (const sel of opt.click.split(';;')) { await page.click(sel); await page.waitForTimeout(250) }
  if (opt.eval) console.log("eval:", JSON.stringify(await page.evaluate(opt.eval)))
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1300)                 // let entrance animations settle
  await page.screenshot({ path: out })
  console.log('saved', out)
} finally {
  await browser.close()
  await server.close()
  clearTimeout(killer)
}
