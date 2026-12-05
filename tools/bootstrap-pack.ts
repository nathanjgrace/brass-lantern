// bootstrap-pack: draft the rooms section of a pack from a story file. Places hand-anchored
// rooms where given and lays out the rest breadth-first along exit directions, nudging
// rooms apart when cells collide. The output is a starting point to curate by hand.
//   node tools/bootstrap-pack.ts private/stories/zork1.z3 packs/zork1/layout-anchors.json > draft.json
import { readFileSync } from 'node:fs'
import { ZMem } from '../src/zmachine/zmem.ts'
import { decodeExits } from '../src/pack/exits.ts'

type Anchor = { x: number; y: number; layer: string }
const [file, anchorsFile] = process.argv.slice(2)
const cfg = JSON.parse(readFileSync(anchorsFile, 'utf8')) as {
  roomsParent: number; exits: any; anchors: Record<string, Anchor>; seeds: Record<string, Anchor>
}
const z = new ZMem(new Uint8Array(readFileSync(file)))
const rooms = z.children(cfg.roomsParent)
const V: Record<string, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], ne: [1, -1],
  nw: [-1, -1], se: [1, 1], sw: [-1, 1], u: [0.5, -0.5], d: [-0.5, 0.5], in: [0.5, 0], out: [-0.5, 0], land: [0, 1] }

const pos = new Map<number, Anchor>()
for (const [k, a] of Object.entries(cfg.anchors)) pos.set(+k, a)
const anchored = new Set(pos.keys())
const taken = (layer: string, x: number, y: number) =>
  [...pos.values()].some(p => p.layer === layer && Math.abs(p.x - x) < 0.9 && Math.abs(p.y - y) < 0.9)

// Anchors are fixed and do not spread. Seeds are fixed and the layout grows breadth-first
// from them, so each region stays on the layer its seed names.
for (const [k, a] of Object.entries(cfg.seeds)) pos.set(+k, a)
const queue = Object.keys(cfg.seeds).map(Number)
while (queue.length) {
  const r = queue.shift()!
  const p = pos.get(r)!
  for (const e of decodeExits(z, r, cfg.exits)) {
    if (!e.to || pos.has(e.to) || !rooms.includes(e.to)) continue
    const [dx, dy] = V[e.dir] || [1, 1]
    let x = p.x + 2 * dx, y = p.y + 2 * dy
    for (let ring = 1; taken(p.layer, x, y) && ring < 12; ring++) {
      const cand: [number, number][] = []
      for (let i = -ring; i <= ring; i++) cand.push([i, -ring], [i, ring], [-ring, i], [ring, i])
      const hit = cand.map(([a, b]) => [p.x + 2 * dx + a, p.y + 2 * dy + b]).find(([a, b]) => !taken(p.layer, a, b))
      if (hit) { [x, y] = hit; break }
    }
    pos.set(e.to, { x, y, layer: p.layer })
    queue.push(e.to)
  }
}

const slug = (s: string) => s.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const seen = new Map<string, number>()
const out: Record<string, any> = {}
for (const r of rooms) {
  let id = slug(z.name(r))
  const n = (seen.get(id) || 0) + 1; seen.set(id, n)
  if (n > 1 || rooms.filter(q => slug(z.name(q)) === id).length > 1) id = `${id}-${r}`
  const p = pos.get(r)
  out[r] = { id, name: z.name(r), map: p ? { x: p.x, y: p.y, layer: p.layer } : null }
}
console.log(JSON.stringify(out, null, 1))
