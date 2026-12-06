import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inventoryPhrases, nameInventory } from '../src/pack/inventory.ts'
import type { Thing } from '../src/pack/state.ts'

const thing = (obj: number, name: string): Thing => ({ obj, name, kind: 'item', contents: [] })

test('inventory names come from the game\'s own listing', () => {
  const lines = ["You're carrying an amulet, a potion of healing (gray) and a rusty lantern.", "You're wearing a pack.", 'You have 1 zorkmid.']
  assert.deepEqual(inventoryPhrases(lines), ['amulet', 'potion of healing (gray)', 'rusty lantern', 'pack', '1 zorkmid'])
  const things = [thing(1, 'lantern'), thing(2, 'gray potion'), thing(3, 'clear potion'), thing(4, 'pack')]
  nameInventory(lines, things)
  assert.deepEqual(things.map(t => t.shown), ['Rusty lantern', 'Potion of healing (gray)', undefined, 'Pack'])
})

test('a listing given one thing to a line works too', () => {
  assert.deepEqual(inventoryPhrases(['You are carrying:', 'A brass lantern', 'A sword']), ['brass lantern', 'sword'])
})
