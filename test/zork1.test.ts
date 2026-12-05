import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { play } from './play.ts'
import { PackIndex, Tracker, snapshot, evaluate } from '../src/pack/state.ts'

const STORY = 'private/stories/zork1.z3'
const pack = JSON.parse(readFileSync('public/packs/zork1/pack.json', 'utf8'))

test('zork1: opening state comes from memory', { skip: !existsSync(STORY) }, async () => {
  const idx = new PackIndex(pack)
  const t = new Tracker()
  const { turns } = await play(STORY, ['open mailbox', 'take leaflet', 'n', 'e', 'open window', 'w', 'w', 'take lamp'])
  const s0 = snapshot(turns[0].z, idx, t)
  // (snapshot reads the live memory, so take each one at the time of the turn in real use;
  //  here we only check the final state and the tracker.)
  assert.equal(s0.roomInfo?.id, 'living-room')
  assert.equal(s0.score, 10)
  assert.ok(s0.inventory.some(i => i.info?.id === 'leaflet'))
  assert.ok(s0.inventory.some(i => i.info?.id === 'lantern'))
  assert.ok(s0.here.some(h => h.info?.id === 'trophy-case'))
  assert.ok(s0.exits.some(e => e.dir === 'e' && idx.room(e.to)?.id === 'kitchen'))
  assert.ok(turns[0].text.includes('West of House'))
  assert.ok(turns.at(-1)!.text.includes('Taken'))
  for (const r of ['north-of-house', 'behind-house', 'kitchen'])
    assert.ok(evaluate({ visited: r }, turns[0].z, idx, t), r)
  assert.ok(evaluate({ carrying: 'lantern' }, turns[0].z, idx, t))
})
