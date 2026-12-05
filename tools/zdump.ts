// zdump: list objects (number, name, parent, attributes, properties) from a story file.
//   node tools/zdump.ts private/stories/zork1.z3 [name-filter | obj-number]
import { readFileSync } from 'node:fs'
import { ZMem } from '../src/zmachine/zmem.ts'

const [file, filter] = process.argv.slice(2)
const z = new ZMem(new Uint8Array(readFileSync(file)))
const n = z.objectCount()
console.log(`version ${z.version} release ${z.release} serial ${z.serial} objects ${n}`)
for (let i = 1; i <= n; i++) {
  const name = z.name(i)
  if (filter && !(filter === String(i) || (isNaN(+filter) && name.toLowerCase().includes(filter.toLowerCase())))) continue
  const props = [...z.propList(i)].map(([k, [a, l]]) =>
    `${k}:${Array.from({ length: l }, (_, j) => z.b(a + j).toString(16).padStart(2, '0')).join('')}`).join(' ')
  console.log(`${i}\t${JSON.stringify(name)}\tin ${z.parent(i)} ${JSON.stringify(z.name(z.parent(i)))}\tattrs ${z.attrs(i).join(',')}\t${props}`)
}
