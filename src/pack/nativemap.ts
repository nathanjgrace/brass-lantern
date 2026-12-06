// Beyond Zork's own map, read the way the game builds it. The game draws its on-screen map
// by walking outward from the room you are in: each visited room is a small box, each exit
// the designers marked as mappable leaves from the matching side, and every passage has a
// length the designers chose so the picture comes out right. This follows the same walk
// (CLOSE-MAP in the game's source) over the same data in memory, so the result always
// agrees with the game's own map; the interface then draws it in its own style, with names.
import type { ZMem } from '../zmachine/zmem.ts'

export type NativeNode = { room: number; x: number; y: number; up: boolean; down: boolean; dark: boolean }
export type NativeLink = { a: number; dir: string; b?: number; cells: number; kind: 'open' | 'stub' | 'shut' }
export type NativeMap = { nodes: NativeNode[]; links: NativeLink[] }

const DIRS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
const XOFF = [0, 1, 1, 1, 0, -1, -1, -1], YOFF = [-1, -1, 0, 1, 1, 1, 0, -1]
// Exit table types (high byte of the first word).
const NO_EXIT = 1, CONNECT = 2, SCONNECT = 3, FCONNECT = 4, DCONNECT = 5, SORRY = 6, X_EXIT = 7, SHADOW = 8
const MARKBIT = 0x80

export type NativeSpec = {
  /** Property numbers for n, ne, e, se, s, sw, w, nw, then up and down. */
  dirProps: number[]; upProp: number; downProp: number
  roomsParent: number; visitedAttr: number; openAttr: number; litAttr?: number
}

/**
 * @param window  the game's own window in map cells ([17, 11]) to reproduce exactly what it
 *                shows, or null to keep walking through every visited room.
 */
export function nativeMap(z: ZMem, here: number, spec: NativeSpec, window: [number, number] | null): NativeMap {
  const nodes: NativeNode[] = []
  const links: NativeLink[] = []
  const placed = new Map<number, { x: number; y: number }>()
  const onStack = new Set<number>()
  const inWin = (x: number, y: number, slack = 0) =>
    !window || (Math.abs(x) <= (window[0] - 1) / 2 + slack && Math.abs(y) <= (window[1] - 1) / 2 + slack)
  const exit = (room: number, prop: number) => {
    const p = z.propList(room).get(prop)
    if (!p || p[1] !== 2) return null
    const t = z.w(p[0])
    return t ? { type: z.b(t), len: z.b(t + 1), dest: z.w(t + 2), data: z.w(t + 4) } : null
  }
  // An up or down arrow shows only when that exit is not just a copy of a compass exit.
  const vertical = (room: number, prop: number) => {
    const e = exit(room, prop)
    if (!e) return false
    for (const dp of spec.dirProps) { const o = exit(room, dp); if (o && o.type === e.type && o.len === e.len && o.dest === e.dest) return false }
    // ...and only when it is marked for the map and can be used right now.
    if (e.type === NO_EXIT || e.type === SORRY || !(e.len & MARKBIT)) return false
    if (e.type === CONNECT || e.type === SCONNECT || e.type === X_EXIT) return true
    if (e.type === DCONNECT) return !!e.data && z.attr(e.data, spec.openAttr)
    return e.type === FCONNECT && (e.len & 127) > 0
  }
  const close = (room: number, x: number, y: number) => {
    if (!placed.has(room)) {
      // The game refuses a room whose cell is taken; so do we (matters only without a window).
      for (const p of placed.values()) if (Math.abs(p.x - x) < 4 && Math.abs(p.y - y) < 3) return
      placed.set(room, { x, y })
      if (inWin(x, y)) nodes.push({ room, x, y, up: vertical(room, spec.upProp), down: vertical(room, spec.downProp),
        dark: spec.litAttr !== undefined && !z.attr(room, spec.litAttr) && room !== here })
    }
    onStack.add(room)
    for (let d = 0; d < 8; d++) {
      const e = exit(room, spec.dirProps[d])
      if (!e || e.type === NO_EXIT || e.type === SORRY || !(e.len & MARKBIT)) continue
      let len = e.len & 127
      if (e.type === FCONNECT && !len) continue
      if (e.type === SHADOW) continue
      const shut = e.type === DCONNECT && !!e.data && !z.attr(e.data, spec.openAttr)
      len = len + (len & 0xfe)
      const cells = Math.max(1, len)
      const dest = e.type === FCONNECT ? 0 : e.dest
      const known = dest && z.parent(dest) === spec.roomsParent && z.attr(dest, spec.visitedAttr)
      const key = (a: number, dir: string) => links.some(l => l.a === a && l.dir === dir)
      if (!known) { if (!key(room, DIRS[d])) links.push({ a: room, dir: DIRS[d], cells, kind: shut ? 'shut' : 'stub' }); continue }
      // One line per passage, whichever end we reach it from.
      if (!links.some(l => (l.a === room && l.b === dest) || (l.a === dest && l.b === room)))
        links.push({ a: room, dir: DIRS[d], b: dest, cells, kind: shut ? 'shut' : 'open' })
      if (onStack.has(dest) || placed.has(dest)) continue
      const nx = x + XOFF[d] * (cells + 3), ny = y + YOFF[d] * (cells + 3)
      if (!inWin(nx, ny, 1)) continue
      close(dest, nx, ny)
    }
    onStack.delete(room)
  }
  close(here, 0, 0)
  const shown = new Set(nodes.map(n => n.room))
  return { nodes, links: links.filter(l => shown.has(l.a)).map(l => (l.b !== undefined && !shown.has(l.b) ? { ...l, b: undefined, kind: 'stub' as const } : l)) }
}

// ---- the chart: the same data, laid out once and for all -----------------------------
// The game's own map is drawn afresh from wherever you stand and shows a passage only once
// you have walked it, so it shifts as you move. The chart reads the same exit tables and the
// same passage lengths but places every room of the connected country from one fixed corner,
// so a room never moves; rooms you have not entered yet appear as blank boxes beside the
// ones you have, and where you stand is marked.
export type ChartNode = { room: number; x: number; y: number; visited: boolean; up: boolean; down: boolean }
export type ChartLink = { a: number; dir: string; b?: number; kind: 'open' | 'stub' | 'shut' }
export type Chart = { nodes: ChartNode[]; links: ChartLink[] }
export type Walked = { from: number; dir: string; to: number }

export function chart(z: ZMem, here: number, spec: NativeSpec, walked: Walked[], unexplored: boolean): Chart {
  const exit = (room: number, prop: number) => {
    const p = z.propList(room).get(prop)
    if (!p || p[1] !== 2) return null
    const t = z.w(p[0])
    return t ? { type: z.b(t), len: z.b(t + 1), dest: z.w(t + 2), data: z.w(t + 4) } : null
  }
  const rooms = z.children(spec.roomsParent).slice().sort((a, b) => a - b)
  const isRoom = new Set(rooms)
  type Edge = { a: number; d: number; b: number; cells: number; shut: boolean }
  const edges: Edge[] = []
  const loose: { a: number; d: number; shut: boolean }[] = []       // exits whose far end is not known
  for (const a of rooms) for (let d = 0; d < 8; d++) {
    const e = exit(a, spec.dirProps[d])
    if (!e || e.type < CONNECT || e.type === SORRY || e.type >= SHADOW) continue
    const len = e.len & 127
    const cells = Math.max(1, len + (len & 0xfe))
    const shut = e.type === DCONNECT && !!e.data && !z.attr(e.data, spec.openAttr)
    const b = e.type === FCONNECT ? walked.find(w => w.from === a && w.dir === DIRS[d])?.to : e.dest
    if (b === a) continue
    if (b && isRoom.has(b)) edges.push({ a, d, b, cells, shut })
    else if (e.type !== FCONNECT || len) loose.push({ a, d, shut })
  }
  // The country you are in: everything joined to this room by a passage, either way.
  const country = new Set<number>([here])
  for (let grew = true; grew;) {
    grew = false
    for (const e of edges) if (country.has(e.a) !== country.has(e.b)) { country.add(e.a); country.add(e.b); grew = true }
  }
  // Place from the lowest-numbered room, so the picture is the same wherever you stand.
  const pos = new Map<number, { x: number; y: number }>()
  const clear = (x: number, y: number) => { for (const p of pos.values()) if (Math.abs(p.x - x) < 4 && Math.abs(p.y - y) < 3) return false; return true }
  pos.set(Math.min(...country), { x: 0, y: 0 })
  for (let grew = true; grew;) {
    grew = false
    for (const e of edges) {
      const pa = pos.get(e.a), pb = pos.get(e.b), k = e.cells + 3
      if (pa && !pb) { const x = pa.x + XOFF[e.d] * k, y = pa.y + YOFF[e.d] * k; if (clear(x, y)) { pos.set(e.b, { x, y }); grew = true } }
      else if (pb && !pa && country.has(e.a)) { const x = pb.x - XOFF[e.d] * k, y = pb.y - YOFF[e.d] * k; if (clear(x, y)) { pos.set(e.a, { x, y }); grew = true } }
    }
  }
  const been = (r: number) => r === here || z.attr(r, spec.visitedAttr)
  const shown = new Set<number>([...pos.keys()].filter(been))
  if (unexplored) for (const e of edges) if (pos.has(e.a) && pos.has(e.b) && been(e.a)) shown.add(e.b)
  const vertical = (room: number, prop: number) => {
    const e = exit(room, prop)
    if (!e || e.type < CONNECT || e.type === SORRY || e.type >= SHADOW) return false
    for (const dp of spec.dirProps) { const o = exit(room, dp); if (o && o.type === e.type && o.dest === e.dest && (o.len & 127) === (e.len & 127)) return false }
    if (e.type === DCONNECT) return !e.data || z.attr(e.data, spec.openAttr) || unexplored
    return e.type !== FCONNECT || (e.len & 127) > 0
  }
  const nodes: ChartNode[] = [...shown].map(room => ({ room, ...pos.get(room)!, visited: been(room),
    up: been(room) && vertical(room, spec.upProp), down: been(room) && vertical(room, spec.downProp) }))
  const links: ChartLink[] = []
  for (const e of edges) {
    if (!shown.has(e.a) || !shown.has(e.b) || !(been(e.a) || been(e.b))) continue
    if (links.some(l => (l.a === e.a && l.b === e.b) || (l.a === e.b && l.b === e.a))) continue
    links.push({ a: e.a, dir: DIRS[e.d], b: e.b, kind: e.shut ? 'shut' : 'open' })
  }
  if (unexplored) for (const l of loose) if (shown.has(l.a) && been(l.a)) links.push({ a: l.a, dir: DIRS[l.d], kind: l.shut ? 'shut' : 'stub' })
  return { nodes, links }
}
