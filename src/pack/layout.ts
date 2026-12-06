// Map layout planner. Given every room of a region and every exit between them, choose a
// grid cell for each room so that, as far as the geography allows: an exit north leads to
// a room drawn above, east to the right, and so on; no line crosses another or runs
// through a room; and rooms sit close together. Zork's geography is not Euclidean, so the
// planner optimises rather than insists: what cannot be drawn straight is drawn as a curve.
//
// Used offline (tools/layout.ts) for geography that never changes, and in the browser for
// regions a game generates when you first enter them. Deterministic for a given input.

export type LEdge = { a: number; b: number; dir: string }
export type Cell = { x: number; y: number }

const VEC: Record<string, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0],
  ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] }
const OPP: Record<string, string> = { n: 's', s: 'n', e: 'w', w: 'e', ne: 'sw', sw: 'ne', nw: 'se', se: 'nw', u: 'd', d: 'u', in: 'out', out: 'in' }
// Vertical and in/out exits have no compass meaning; nudge them to a sensible side.
const SOFT: Record<string, [number, number]> = { u: [1, -1], d: [-1, 1], in: [1, 0], out: [-1, 0], land: [0, 1] }

function rng(seed: number) {
  let t = seed >>> 0
  return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296 }
}

type Con = { a: number; b: number; v: [number, number] | null; soft: [number, number] | null; w: number }

function segCross(p1: Cell, p2: Cell, p3: Cell, p4: Cell): boolean {
  const d = (a: Cell, b: Cell, c: Cell) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
  const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}
/** Does the straight line a-b pass through the cell at c (other than at its ends)? */
function through(a: Cell, b: Cell, c: Cell): boolean {
  const dx = b.x - a.x, dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  if (!len2) return false
  const t = ((c.x - a.x) * dx + (c.y - a.y) * dy) / len2
  if (t <= 0.08 || t >= 0.92) return false
  // Rooms are wider than tall, so measure the miss distance in box-shaped units.
  const px = a.x + t * dx - c.x, py = a.y + t * dy - c.y
  return Math.abs(px) < 0.46 && Math.abs(py) < 0.4
}

export function planLayout(nodes: number[], edges: LEdge[], opts: { fixed?: Map<number, Cell>; root?: number; seed?: number; effort?: number } = {}): Map<number, Cell> {
  const fixed = opts.fixed || new Map<number, Cell>()
  const inSet = new Set(nodes)
  // One constraint per passage: an exit and its exact way back count once.
  const cons: Con[] = []
  const seen = new Set<string>()
  for (const e of edges) {
    if (!inSet.has(e.a) || !inSet.has(e.b) || e.a === e.b) continue
    const back = OPP[e.dir]
    if (seen.has(`${e.b}:${back}:${e.a}`)) continue
    seen.add(`${e.a}:${e.dir}:${e.b}`)
    cons.push({ a: e.a, b: e.b, v: VEC[e.dir] || null, soft: SOFT[e.dir] || null, w: 1 })
  }
  const byNode = new Map<number, Con[]>()
  for (const n of nodes) byNode.set(n, [])
  for (const c of cons) { byNode.get(c.a)!.push(c); byNode.get(c.b)!.push(c) }

  const pos = new Map<number, Cell>()
  const taken = new Map<string, number>()
  const key = (x: number, y: number) => `${x},${y}`
  const put = (n: number, x: number, y: number) => {
    const old = pos.get(n)
    if (old) taken.delete(key(old.x, old.y))
    pos.set(n, { x, y }); taken.set(key(x, y), n)
  }
  for (const [n, c] of fixed) if (inSet.has(n)) put(n, c.x, c.y)

  // ---- first placement: walk outward from the root, each room going where its exit points ----
  const freeNear = (x: number, y: number): Cell => {
    for (let r = 0; r < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
      if (!taken.has(key(x + dx, y + dy))) return { x: x + dx, y: y + dy }
    }
    return { x, y }
  }
  const order = [...nodes]
  const start = opts.root !== undefined && inSet.has(opts.root) ? opts.root : order[0]
  const queue: number[] = [...fixed.keys()].filter(n => inSet.has(n))
  if (!pos.has(start)) { const c = freeNear(0, 0); put(start, c.x, c.y) }
  queue.unshift(start)
  const visit = (from: number) => {
    const p = pos.get(from)!
    // Compass exits first, so they get the cells they deserve.
    const list = byNode.get(from)!.slice().sort((x, y) => +!x.v - +!y.v)
    for (const c of list) {
      const other = c.a === from ? c.b : c.a
      if (pos.has(other)) continue
      const sign = c.a === from ? 1 : -1
      const v = c.v || c.soft || [1, 0]
      let placed = false
      for (let k = 1; k <= 3 && !placed; k++) {
        const x = p.x + sign * v[0] * k, y = p.y + sign * v[1] * k
        if (!taken.has(key(x, y))) { put(other, x, y); placed = true }
      }
      if (!placed) { const f = freeNear(p.x + sign * v[0], p.y + sign * v[1]); put(other, f.x, f.y) }
      queue.push(other)
    }
  }
  while (queue.length) visit(queue.shift()!)
  for (const n of order) if (!pos.has(n)) {            // disconnected leftovers go below
    const ys = [...pos.values()].map(c => c.y)
    const f = freeNear(0, (ys.length ? Math.max(...ys) : 0) + 2); put(n, f.x, f.y); queue.push(n)
    while (queue.length) visit(queue.shift()!)
  }

  // ---- cost of the drawing ----
  const conCost = (c: Con): number => {
    const a = pos.get(c.a)!, b = pos.get(c.b)!
    const dx = b.x - a.x, dy = b.y - a.y
    const dist = Math.max(Math.abs(dx), Math.abs(dy))
    if (c.v) {
      const [vx, vy] = c.v
      // Exactly along the exit's direction: only length costs.
      const k = vx ? dx / vx : dy / vy
      if (k >= 1 && dx === vx * k && dy === vy * k) return (k - 1) * 2 + (k > 3 ? (k - 3) * 5 : 0)
      const want = Math.atan2(vy, vx), got = Math.atan2(dy, dx)
      let diff = Math.abs(want - got); if (diff > Math.PI) diff = 2 * Math.PI - diff
      return 7 + 9 * (diff / (Math.PI / 4)) + dist * 2 + (dist > 3 ? (dist - 3) * 6 : 0)
    }
    const s = c.soft!
    const along = (dx * s[0] + dy * s[1]) > 0 ? 0 : 1.5
    return Math.max(0, dist - 1) * 2.5 + (dist > 3 ? (dist - 3) * 6 : 0) + along
  }
  const local = (n: number): number => {
    let cost = 0
    const mine = byNode.get(n)!
    const here = pos.get(n)!
    for (const c of mine) cost += conCost(c)
    for (const c of mine) {
      const a = pos.get(c.a)!, b = pos.get(c.b)!
      for (const o of cons) {
        if (o === c || o.a === c.a || o.a === c.b || o.b === c.a || o.b === c.b) continue
        if (segCross(a, b, pos.get(o.a)!, pos.get(o.b)!)) cost += 6
      }
      for (const [m, p] of pos) if (m !== c.a && m !== c.b && through(a, b, p)) cost += 14
    }
    // Lines of other passages that now run through this room.
    for (const o of cons) if (o.a !== n && o.b !== n && through(pos.get(o.a)!, pos.get(o.b)!, here)) cost += 14
    return cost
  }

  // ---- improve: simulated annealing over single-room moves and swaps ----
  const movable = nodes.filter(n => !fixed.has(n))
  if (movable.length > 1 || (movable.length === 1 && cons.length)) {
    const rand = rng(opts.seed ?? 1)
    const steps = Math.round((opts.effort ?? 1) * Math.min(60000, 1500 * movable.length))
    for (let i = 0; i < steps; i++) {
      const T = 4 * Math.pow(0.02 / 4, i / steps)
      const n = movable[Math.floor(rand() * movable.length)]
      const p = pos.get(n)!
      const range = rand() < 0.75 ? 1 : 3
      const nx = p.x + Math.round((rand() * 2 - 1) * range), ny = p.y + Math.round((rand() * 2 - 1) * range)
      if (nx === p.x && ny === p.y) continue
      const occ = taken.get(key(nx, ny))
      if (occ !== undefined && fixed.has(occ)) continue
      const before = local(n) + (occ !== undefined ? local(occ) : 0)
      const place = (a: number, ax: number, ay: number, b?: number, bx = 0, by = 0) => {
        pos.set(a, { x: ax, y: ay }); taken.set(key(ax, ay), a)
        if (b !== undefined) { pos.set(b, { x: bx, y: by }); taken.set(key(bx, by), b) } else taken.delete(key(bx, by))
      }
      place(n, nx, ny, occ, p.x, p.y)
      const after = local(n) + (occ !== undefined ? local(occ) : 0)
      const d = after - before
      if (d > 0 && rand() >= Math.exp(-d / T)) {      // undo
        pos.set(n, { x: p.x, y: p.y }); taken.set(key(p.x, p.y), n)
        if (occ !== undefined) { pos.set(occ, { x: nx, y: ny }); taken.set(key(nx, ny), occ) } else taken.delete(key(nx, ny))
      }
    }
  }
  return pos
}

/** Total badness of a layout, for comparing runs (lower is better). */
export function layoutScore(pos: Map<number, Cell>, edges: LEdge[]): { crossings: number; through: number; bent: number } {
  const es = edges.filter(e => pos.has(e.a) && pos.has(e.b) && e.a !== e.b)
  let crossings = 0, thr = 0, bent = 0
  for (let i = 0; i < es.length; i++) {
    const a = pos.get(es[i].a)!, b = pos.get(es[i].b)!
    const v = VEC[es[i].dir]
    if (v) { const dx = b.x - a.x, dy = b.y - a.y; const k = v[0] ? dx / v[0] : dy / v[1]; if (!(k >= 1 && dx === v[0] * k && dy === v[1] * k)) bent++ }
    for (let j = i + 1; j < es.length; j++) {
      const o = es[j]
      if (o.a === es[i].a || o.a === es[i].b || o.b === es[i].a || o.b === es[i].b) continue
      if (segCross(a, b, pos.get(o.a)!, pos.get(o.b)!)) crossings++
    }
    for (const [m, p] of pos) if (m !== es[i].a && m !== es[i].b && through(a, b, p)) thr++
  }
  return { crossings, through: thr, bent }
}
