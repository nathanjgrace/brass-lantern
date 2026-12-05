// Beyond Zork is not shipped; this runs only where private/stories/beyondzork.z5 exists.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { play } from './play.ts'

const STORY = 'private/stories/beyondzork.z5'
const STATS = ['EN', 'ST', 'DX', 'IQ', 'CM', 'LK', 'AC', 'XP']

test('beyondzork: character setup, Hilltop, stats from memory', { skip: !existsSync(STORY) }, async () => {
  const build = [20, 36, 1, 1, 1, 7]
  const keys: string[] = []
  for (const v of build) { for (let i = 1; i < v; i++) keys.push('right'); keys.push('down') }
  const { turns } = await play(STORY, [
    'begin', 'return', 'return', 'down', 'down', 'down', 'return', ...keys, 'return',
    'yes', 'male', 'Frank', 'yes', 'yes', 'no', ' ', 'inventory'])
  const z = turns[0].z
  assert.equal(z.version, 5)
  assert.equal(z.release, 57)
  const here = z.parent(197)
  assert.equal(z.name(here), 'Hilltop')
  const stat = (i: number) => z.w(0x7799 + 2 * i)
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(stat), build)
  assert.equal(z.glob(211), 1, 'one zorkmid')
  assert.ok(z.children(197).some(o => z.name(o) === 'pack'))
  console.log('BZ stats', Object.fromEntries(STATS.map((s, i) => [s, stat(i)])))
})
