// harvest: collect, ahead of time, what the game itself says about every room and thing,
// to brief the picture generator. Works on throwaway copies of the machine: the player is
// placed in each room in turn and looks; each object is put in hand and examined.
//   node tools/harvest.ts <pack.json> <story> <start-script.txt|-> <out.json>
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { Story, type Snapshot } from '../src/engine/story.ts'
import { readBox } from '../src/engine/screen.ts'
import type { Para } from '../src/engine/glkote.ts'

const [packFile, storyFile, startFile, outFile] = process.argv.slice(2)
const pack = JSON.parse(readFileSync(packFile, 'utf8'))
const bytes = new Uint8Array(readFileSync(storyFile))
const m = pack.memory
const start = startFile && startFile !== '-' ? readFileSync(startFile, 'utf8').replace(/\n+$/, '').split(';') : []
const opts = { cols: 80, rows: 25, interpreter: 4, colour: false, ephemeral: true }
const text = (ps: Para[]) => { const out: string[] = []; for (const p of ps) { const t = p.runs.filter(r => r.style !== 'input').map(r => r.text).join(''); if (p.append && out.length) out[out.length - 1] += t; else out.push(t) } return out.map(s => s.trim()).filter(s => s && !/>$/.test(s)) }

// Play the opening to a point where the story proper has begun.
const base: Snapshot = await new Promise(resolve => {
  const q = start.slice()
  const st: Story = new Story(bytes, { turn: (req, _z, snap) => {
    const c = q.shift()
    if (c === undefined) return resolve(snap!)
    setImmediate(() => (req.type === 'char' ? st.key(c || ' ') : st.send(c)))
  } }, opts)
})

/** Run `prepare` on a fresh copy, send `command`, and return what was printed plus the copy. */
function probe(prepare: (vm: any) => void, command: string): { lines: string[]; story: Story } | null {
  const out: Para[] = []
  let turns = 0, done = false
  const st: Story = new Story(bytes, { text: (_w, p) => out.push(...p), error: () => {}, turn: () => { turns++; if (turns === 2) done = true } }, { ...opts, snapshot: base })
  if (st.ote.waiting?.type !== 'line') return null
  try { prepare(st.vm) } catch { return null }
  st.send(command)
  return done ? { lines: text(out), story: st } : null
}
const loc = m.location.global
const setGlobal = (vm: any, g: number, v: number) => vm.ram.setUint16(vm.globals + 2 * g, v)

// Resumable: results are saved as they come, and whatever was being probed when a run died
// (some rooms loop forever when entered cold) is skipped on the next run.
const prior = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : { rooms: {}, things: {}, skipped: [] }
const marker = outFile + '.current'
if (existsSync(marker)) { prior.skipped.push(readFileSync(marker, 'utf8')); rmSync(marker) }
const skipped = new Set<string>(prior.skipped)
const rooms: Record<string, { name: string; desc: string[] }> = prior.rooms
const things: Record<string, { name: string; text: string[] }> = prior.things
const save = () => writeFileSync(outFile, JSON.stringify({ rooms, things, skipped: [...skipped] }, null, 1))
const z0 = new Story(bytes, {}, { ...opts, snapshot: base }).z
for (const r of z0.children(m.roomsParent)) {
  if (rooms[r] || skipped.has(`room ${r}`)) continue
  writeFileSync(marker, `room ${r}`)
  const res = probe(vm => { vm.insert_obj(m.player, r); setGlobal(vm, loc, r); if (m.attrs.lit !== undefined) vm.set_attr(r, m.attrs.lit) }, 'look')
  if (!res) continue
  const z = res.story.z
  let desc: string[] = [], name = z.name(r)
  if (pack.description?.source === 'box') {
    desc = readBox(res.story.screen) || []
    const shown = res.story.screen.text(0).trim()
    if (shown) name = shown
  } else {
    const hi = res.lines.indexOf(name)
    desc = hi >= 0 ? res.lines.slice(hi + 1) : res.lines
  }
  rooms[r] = { name, desc }
  save()
}

const total = z0.objectCount()
const here = z0.glob(loc)
for (let o = 1; o <= total; o++) {
  const name = z0.name(o)
  if (!name || z0.parent(o) === m.roomsParent || o === m.player) continue
  const info = pack.objects[o]
  const takeable = m.attrs.takeable !== undefined && z0.attr(o, m.attrs.takeable)
  const creature = m.attrs.creature !== undefined && z0.attr(o, m.attrs.creature)
  if (!takeable && !creature && !(info && !info.hidden)) continue
  if (things[o] || skipped.has(`thing ${o}`)) continue
  writeFileSync(marker, `thing ${o}`)
  // Things go in hand, creatures stand in the room.
  const res = probe(vm => vm.insert_obj(o, takeable ? m.player : here), `examine ${name}`)
  things[o] = { name, text: res ? res.lines.slice(0, 2) : [] }
  save()
}
if (existsSync(marker)) rmSync(marker)
save()
console.log(Object.keys(rooms).length, 'rooms,', Object.values(rooms).filter(r => r.desc.length).length, 'with a description;', Object.keys(things).length, 'things examined')
