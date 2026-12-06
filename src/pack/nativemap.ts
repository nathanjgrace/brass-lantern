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
