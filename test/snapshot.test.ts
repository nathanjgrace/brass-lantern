import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { Story, type Snapshot } from '../src/engine/story.ts'
import { readBox } from '../src/engine/screen.ts'
import { play } from './play.ts'

const Z1 = 'public/stories/zork1.z3'
const BZ = 'private/stories/beyondzork.z5'
const text = (paras: { runs: { text: string }[] }[]) => paras.map(p => p.runs.map(r => r.text).join('')).join('\n')

test('snapshot: resume, undo and peek leave the real game untouched', async () => {
  const bytes = new Uint8Array(readFileSync(Z1))
  const snaps: (Snapshot | null)[] = []
  const { turns, story } = await play(Z1, ['open mailbox', 'take leaflet', 'n'], { onSnap: s => snaps.push(s), bytes })
  assert.equal(turns[0].z.glob(2), 3)
  assert.equal(snaps.length, 4)
  // Peek: LOOK on a copy prints the room and spends no move on the real machine.
  const peek = Story.peek(bytes, story.latest!, 'look')
  assert.ok(peek && text(peek.paras).includes('north side of a white house'))
  assert.equal(story.z.glob(2), 3)
  // Undo: boot from the snapshot before "take leaflet" and carry on from there.
  const back = await play(Z1, ['inventory'], { snapshot: snaps[1]! })
  assert.equal(back.turns[0].z.glob(0), 64)
  assert.ok(back.turns.at(-1)!.text.includes('empty-handed'))
  assert.ok(!back.turns[0].text.includes('ZORK I'), 'no replayed text on resume')
})

test('beyondzork: font 3 and the description box come through the screen model', { skip: !existsSync(BZ) }, async () => {
  const build = [20, 36, 1, 1, 1, 7]
  const keys: string[] = []
  for (const v of build) { for (let i = 1; i < v; i++) keys.push('right'); keys.push('down') }
  const { story } = await play(BZ, ['begin', 'return', 'return', 'down', 'down', 'down', 'return', ...keys, 'return',
    'yes', 'male', 'Frank', 'yes', 'yes', 'no', ' ', 'look'], { cols: 80 })
  const s = story.screen
  assert.ok(s.height >= 12, `upper window is ${s.height} rows`)
  for (let r = 0; r < s.height; r++) console.log(s.text(r, true).replace(/\s+$/, ''))
  const paras = readBox(s)
  assert.ok(paras && paras[0].startsWith('The horizon is lost in the glare of morning'), JSON.stringify(paras))
  assert.equal(paras!.length, 2)
})

test('beyondzork: the game\'s beeps reach the sound hook', { skip: !existsSync(BZ) }, async () => {
  const sounds: number[] = []
  let n = 0
  const cmds = ['begin', 'return', 'return', 'zzzz']
  await new Promise<void>(resolve => {
    const st: Story = new Story(new Uint8Array(readFileSync(BZ)), {
      sound: s => sounds.push(s),
      turn: req => { const c = cmds[n++]; if (c === undefined) return resolve(); setImmediate(() => (req.type === 'char' ? st.key(c) : st.send(c))) },
    }, { cols: 80, ephemeral: true })
  })
  console.log('sounds heard during the opening:', sounds)
  assert.ok(sounds.every(s => s === 1 || s === 2))
})

test('beyondzork: the map follows the game\'s own map data', { skip: !existsSync(BZ) }, async () => {
  const { nativeMap } = await import('../src/pack/nativemap.ts')
  const build = [20, 36, 1, 1, 1, 7]
  const keys: string[] = []
  for (const v of build) { for (let i = 1; i < v; i++) keys.push('right'); keys.push('down') }
  const { story } = await play(BZ, ['begin', 'return', 'return', 'down', 'down', 'down', 'return', ...keys, 'return',
    'yes', 'male', 'Frank', 'yes', 'yes', 'no', ' ', 'e', 'e', 'w', 'w', 's', 'n'], { cols: 80 })
  const z = story.z
  const spec = { dirProps: [63, 62, 61, 60, 59, 58, 57, 56], upProp: 55, downProp: 54, roomsParent: 183, visitedAttr: 2, openAttr: 45, litAttr: 33 }
  const m = nativeMap(z, z.glob(150), spec, [17, 11])
  const at = (name: string) => m.nodes.find(n => z.name(n.room) === name)!
  // Standing at the Cove: Hilltop to the west, the Wharf east, Outside Pub south, as the game draws it.
  assert.deepEqual([at('Cove').x, at('Cove').y], [0, 0])
  assert.ok(at('Hilltop').x < 0 && at('Hilltop').y === 0)
  assert.ok(at('Wharf').x > 0 && at('Wharf').y === 0)
  assert.ok(at('Outside Pub').y > 0 && at('Outside Pub').x === 0)
  // The game's map table marks the same cells as rooms (37 solid box, 54 the one you are in).
  const s = story.screen
  let r0 = -1, c0 = -1
  for (let r = 0; r < s.height; r++) for (let c = s.width - 17; c < s.width; c++) if (s.cell(r, c).f3 && s.cell(r, c).ch.charCodeAt(0) === 54) { r0 = r; c0 = c }
  assert.ok(r0 >= 0, 'the game drew its you-are-here box')
  const cell = (n: { x: number; y: number }) => s.cell(r0 + n.y, c0 + n.x).ch.charCodeAt(0)
  for (const r of ['Hilltop', 'Wharf', 'Outside Pub']) assert.ok([37, 92, 93, 94].includes(cell(at(r))), `${r}: ${cell(at(r))}`)
  // The chart places the same rooms the same way wherever you stand, and adds what lies next door.
  const { chart } = await import('../src/pack/nativemap.ts')
  const here = z.glob(150)
  const c1 = chart(z, here, spec, [], true)
  const hilltop = z.children(183).find(r => z.name(r) === 'Hilltop')!
  const c2 = chart(z, hilltop, spec, [], true)
  const p = (c: typeof c1, name: string) => { const n = c.nodes.find(n => z.name(n.room) === name)!; return [n.x, n.y] }
  for (const r of ['Hilltop', 'Cove', 'Wharf', 'Outside Pub']) assert.deepEqual(p(c1, r), p(c2, r), r)
  assert.ok(p(c1, 'Wharf')[0] > p(c1, 'Cove')[0] && p(c1, 'Outside Pub')[1] > p(c1, 'Cove')[1])
  assert.ok(c1.nodes.some(n => !n.visited), 'rooms next door are charted before you enter them')
  assert.ok(!chart(z, here, spec, [], false).nodes.some(n => !n.visited))
})
