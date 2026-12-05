// rooms: list every room (children of the rooms container) with decoded exits.
//   node tools/rooms.ts private/stories/zork1.z3 39 zil-v3
import { readFileSync } from 'node:fs'
import { ZMem } from '../src/zmachine/zmem.ts'
import { decodeExits } from '../src/pack/exits.ts'

const [file, parent, format = 'zil-v3'] = process.argv.slice(2)
const z = new ZMem(new Uint8Array(readFileSync(file)))
const props: Record<string, string> = format === 'bz-table'
  ? { 63: 'n', 62: 'ne', 61: 'e', 60: 'se', 59: 's', 58: 'sw', 57: 'w', 56: 'nw', 55: 'u', 54: 'd', 53: 'in', 52: 'out' }
  : { 31: 'n', 30: 'e', 29: 'w', 28: 's', 27: 'ne', 26: 'nw', 25: 'se', 24: 'sw', 23: 'u', 22: 'd', 21: 'in', 20: 'out', 19: 'land' }
const spec = { format: format as any, props, openAttr: 11 }
for (const r of z.children(+parent)) {
  const ex = decodeExits(z, r, spec).map(e => `${e.dir}>${e.to ? e.to : ''}${e.kind === 'open' ? '' : '(' + e.kind[0] + (e.door ? e.door : '') + ')'}`)
  console.log(`${r}\t${z.name(r)}\t${ex.join(' ')}`)
}
