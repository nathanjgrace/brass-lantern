// e2e: drive the real interface in headless Chromium and check the behaviours that tests
// of the engine cannot: focus handling, undo, save and load, resume after reload, the
// suggestion gate and hint tally, and the classic display.
//   PLAYWRIGHT_BROWSERS_PATH=.tools/pw node tools/e2e.mjs
import { createServer } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const killer = setTimeout(() => { console.error('e2e: timed out'); process.exit(2) }, 150_000)
const server = await createServer({ server: { port: 5183, strictPort: false }, logLevel: 'error' })
await server.listen()
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch()
const results = []
const ok = (name) => { results.push(name); console.log('ok  ', name) }
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const moves = () => page.evaluate(() => window.mif.state.value?.moves)
  const room = () => page.evaluate(() => window.mif.location.value?.name)
  const settle = () => page.waitForFunction(() => window.mif.waiting.value, null, { timeout: 10_000 })
  const say = async (cmd) => { await page.keyboard.type(cmd); await page.keyboard.press('Enter'); await page.waitForTimeout(60); await settle() }

  await page.goto(`${url}?game=zork1`)
  await page.click('.tbtn-primary')                       // New game
  await page.waitForSelector('.prompt-input:not([disabled])')
  assert.equal(await room(), 'West of House'); ok('new game starts at West of House')
  assert.ok((await page.innerText('.room-desc')).includes('open field west of a white house')); ok('location panel shows the game\'s own description')

  // Typing with nothing focused goes to the prompt; so does clicking empty space.
  await page.evaluate(() => document.activeElement.blur())
  await say('open mailbox')
  assert.equal(await moves(), 1); ok('typing anywhere reaches the prompt')
  assert.ok((await page.innerText('.room-desc')).toLowerCase().includes('mailbox')); ok('description stays current without spending a move')
  await page.evaluate(() => document.activeElement.blur())
  await page.mouse.click(700, 520)
  assert.equal(await page.evaluate(() => document.activeElement.className), 'prompt-input'); ok('clicking empty space focuses the prompt')

  // Clicking a thing types its name but sends nothing.
  await page.click('.herepanel .inv-btn')
  assert.equal(await page.inputValue('.prompt-input'), 'small mailbox')
  assert.equal(await moves(), 1); ok('clicking a thing types its name and does not send')
  await page.fill('.prompt-input', '')

  await say('take leaflet'); await say('north')
  assert.equal(await room(), 'North of House')
  assert.ok((await page.innerText('.turn-latest')).includes('north side of a white house')); ok('the story shows the room description on arrival')
  await say('west'); await say('north')
  assert.ok(!(await page.innerText('.turn-latest')).includes('north side of a white house'))
  assert.ok((await page.innerText('.room-desc')).includes('north side of a white house')); ok('a return visit is brief in the story; the location panel still has the full text')
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150); await settle()
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150); await settle()

  // A closer look at something carried: the game's own examine text, at no cost.
  const m0 = await moves()
  await page.click('.inventory .inv-btn'); await page.waitForSelector('.itemcard')
  assert.ok((await page.innerText('.itemcard-text')).length > 10)
  assert.equal(await moves(), m0); ok('clicking a carried item shows it large with its examine text, spending no move')
  await page.mouse.click(700, 620); await page.waitForTimeout(100)
  assert.equal(await page.locator('.itemcard').count(), 0); ok('clicking elsewhere puts the item card away')

  // The small map can be dragged and zoomed, and comes back with the centre button.
  const vb0 = await page.getAttribute('.map', 'viewBox')
  const box = await page.locator('.map').boundingBox()
  await page.mouse.move(box.x + 100, box.y + 100); await page.mouse.down(); await page.mouse.move(box.x + 160, box.y + 130, { steps: 4 }); await page.mouse.up()
  await page.mouse.wheel(0, -300); await page.waitForTimeout(100)
  assert.notEqual(await page.getAttribute('.map', 'viewBox'), vb0); ok('the map drags and zooms')
  await page.click('.mappanel .iconbtn[title="Centre the map"]')
  assert.equal(await page.getAttribute('.map', 'viewBox'), vb0)
  const t0 = Date.now(); await say('east'); const turnMs = Date.now() - t0
  ok(`a turn takes ${turnMs} ms including the description refresh`)

  // Undo.
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150); await settle()
  assert.equal(await room(), 'North of House'); assert.equal(await moves(), 3); ok('Ctrl+Z takes back a turn')

  // Save, move on, load.
  await page.keyboard.press('Control+s'); await page.waitForSelector('.dialog .field')
  await page.fill('.dialog .field', 'e2e save'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await say('east'); await say('open window')
  assert.equal(await room(), 'Behind House')
  await page.keyboard.press('Control+o'); await page.waitForSelector('.save-row')
  await page.click('.save-row:has-text("e2e save")'); await page.waitForTimeout(300); await settle()
  assert.equal(await room(), 'North of House'); assert.equal(await moves(), 3); ok('save and load restore the exact position')
  await say('inventory')
  assert.ok((await page.innerText('.stream')).includes('leaflet')); ok('the restored game plays on')

  // Suggestions are off, gated, and counted.
  assert.equal(await page.locator('.assist-open').count(), 0); ok('no suggestions by default')
  await page.click('.bar .btn:last-child'); await page.click('.check:has-text("Suggested commands") input')
  await page.click('.inline-confirm .btn-primary'); await page.keyboard.press('Escape'); await page.waitForTimeout(350)
  await page.click('.assist-open')
  assert.ok((await page.innerText('.assist')).includes('north'))
  assert.equal(await page.evaluate(() => window.mif.hintsUsed()), 1); ok('opening suggestions needs a confirmation and counts as a hint')

  // Reload: the autosave brings us back.
  await say('west')
  const before = { room: await room(), moves: await moves() }
  await page.reload(); await page.waitForSelector('.tbtn-primary')
  assert.ok((await page.innerText('.tbtn-primary')).includes('Continue'))
  await page.click('.tbtn-primary'); await page.waitForSelector('.prompt-input:not([disabled])'); await settle()
  assert.deepEqual({ room: await room(), moves: await moves() }, before)
  assert.equal(await page.evaluate(() => window.mif.hintsUsed()), 1); ok('reloading the page resumes from the autosave, tally included')

  // The classic display, switched mid-game, and back.
  await page.click('.bar .btn:last-child'); await page.click('.seg button:has-text("Original")'); await page.keyboard.press('Escape')
  await page.waitForSelector('.c-input'); await page.waitForTimeout(200)
  assert.ok((await page.innerText('.c-status')).includes('West of House'))
  await say('look')
  assert.ok((await page.innerText('.c-lower')).includes('boarded front door')); ok('the original display plays the same game, text untouched')
  await page.click('.classic-menu'); await page.click('.seg button:has-text("Modern")'); await page.keyboard.press('Escape')
  await page.waitForSelector('.prompt-input'); ok('switching back to the modern display keeps the game running')

  // Menu: restart returns to the opening.
  await page.click('.bar .btn:last-child'); await page.click('.menu-list button:has-text("Restart")'); await page.click('.dialog .btn-primary')
  await page.waitForTimeout(300); await settle()
  assert.equal(await moves(), 0); assert.equal(await room(), 'West of House'); ok('restart begins again')

  assert.deepEqual(errors, []); ok('no page errors')
  console.log(`\n${results.length} checks passed`)
} finally {
  await browser.close()
  await server.close()
  clearTimeout(killer)
}
