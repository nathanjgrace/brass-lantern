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
