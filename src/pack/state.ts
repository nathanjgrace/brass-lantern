// Per-turn game state, read from memory through the pack. This is the only input the
// panels get: no prose parsing.
import type { ZMem } from '../zmachine/zmem.ts'
import type { Pack, Source, Condition, Op, ObjectInfo, RoomInfo } from './types.ts'
import { decodeExits, type Exit } from './exits.ts'

export type Thing = {
  obj: number
  name: string
  info?: ObjectInfo
  kind: string
  open?: boolean
  lit?: boolean
  worn?: boolean
  wielded?: boolean
  /** What the game calls it at this moment, from its own inventory listing. */
  shown?: string
  contents: Thing[]
}

export type CreatureView = { obj: number; name: string; info?: ObjectInfo; stats: { label: string; value: number; max?: number; hint?: string }[] }

export type GameState = {
  turn: number
  room: number
  roomName: string
  roomInfo?: RoomInfo
  score?: number
  moves?: number
  exits: Exit[]
  here: Thing[]
  inventory: Thing[]
  creatures: CreatureView[]
  stats: { id: string; label: string; value: number; max?: number }[]
  meters: { label: string; value: number; max?: number; carried?: boolean }[]
  /** False until the player is standing in a real room (title screens, character setup). */
  inPlay: boolean
  visited: Set<number>
  seen: Set<number>
}

/** App-side memory carried between turns (and saved with the game). */
export type MapPos = { x: number; y: number; layer: string }
export type LearnedEdge = { from: number; dir: string; to: number }

export class Tracker {
  visited = new Set<number>()
  seen = new Set<number>()
  flags = new Set<string>()
  turn = 0
  /** Map positions worked out while playing, for rooms the pack does not place. */
  pos: Record<number, MapPos> = {}
  /** Connections the player has walked that memory does not describe (exits run by code). */
  edges: LearnedEdge[] = []
  /** Names of map sheets made in play (generated regions). */
  layerNames: Record<string, string> = {}
  /** Room names as the game displayed them, for rooms whose object name is a placeholder. */
  names: Record<number, string> = {}
  /** Hints taken: clues revealed and suggestion lists opened. */
  cluesUsed = 0
  suggestionsUsed = 0
  toJSON() {
    return { visited: [...this.visited], seen: [...this.seen], flags: [...this.flags], turn: this.turn,
      pos: this.pos, edges: this.edges, layerNames: this.layerNames, names: this.names, cluesUsed: this.cluesUsed, suggestionsUsed: this.suggestionsUsed }
  }
  static from(j: any) {
    const t = new Tracker()
    if (j) {
      t.visited = new Set(j.visited); t.seen = new Set(j.seen); t.flags = new Set(j.flags); t.turn = j.turn || 0
      t.pos = { ...(j.pos || {}) }; t.edges = [...(j.edges || [])]; t.layerNames = { ...(j.layerNames || {}) }; t.names = { ...(j.names || {}) }
      t.cluesUsed = j.cluesUsed || 0; t.suggestionsUsed = j.suggestionsUsed || 0
    }
    return t
  }
}

export class PackIndex {
  readonly byId = new Map<string, number>()
  readonly pack: Pack
  constructor(pack: Pack) {
    this.pack = pack
    for (const [n, r] of Object.entries(pack.rooms)) this.byId.set(r.id, +n)
    for (const [n, o] of Object.entries(pack.objects)) this.byId.set(o.id, +n)
    this.byId.set('player', pack.memory.player)
  }
  num(id: string | number): number {
    if (typeof id === 'number') return id
    const n = this.byId.get(id)
    if (n === undefined) throw new Error(`pack: unknown id "${id}"`)
    return n
  }
  room(n: number) { return this.pack.rooms[n] }
  object(n: number) { return this.pack.objects[n] }
}

export function read(z: ZMem, s: Source, idx?: PackIndex, self?: number): number {
  let v: number, signed = false
  if ('const' in s) return s.const
  if ('global' in s) { v = z.glob(s.global); signed = !!s.signed }
  else if ('addr' in s) {
    const a = typeof s.addr === 'string' ? parseInt(s.addr) : s.addr
    v = s.size === 1 ? z.b(a) : z.w(a); signed = !!s.signed
    if (s.size === 1) return signed && v & 0x80 ? v - 0x100 : v
  } else {
    const o = s.obj !== undefined ? (idx ? idx.num(s.obj) : +s.obj) : self!
    v = z.prop(o, s.prop); signed = !!s.signed
  }
  return signed && v & 0x8000 ? v - 0x10000 : v
}

const cmp = (a: number, op: Op, b: number) =>
  op === '==' ? a === b : op === '!=' ? a !== b : op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : a >= b

export function evaluate(c: Condition, z: ZMem, idx: PackIndex, t: Tracker): boolean {
  const m = idx.pack.memory
  if ('all' in c) return c.all.every(x => evaluate(x, z, idx, t))
  if ('any' in c) return c.any.some(x => evaluate(x, z, idx, t))
  if ('not' in c) return !evaluate(c.not, z, idx, t)
  if ('here' in c) {
    const here = read(z, m.location, idx)
    return (Array.isArray(c.here) ? c.here : [c.here]).some(r => idx.num(r) === here)
  }
  if ('visited' in c) {
    const r = idx.num(c.visited)
    return t.visited.has(r) || (m.attrs.visited !== undefined && z.attr(r, m.attrs.visited))
  }
  if ('seen' in c) return t.seen.has(idx.num(c.seen))
  if ('carrying' in c) return z.within(idx.num(c.carrying), m.player)
  if ('in' in c) return z.parent(idx.num(c.in[0])) === idx.num(c.in[1])
  if ('within' in c) return z.within(idx.num(c.within[0]), idx.num(c.within[1]))
  if ('attr' in c) return z.attr(idx.num(c.attr[0]), c.attr[1])
  if ('open' in c) return m.attrs.open !== undefined && z.attr(idx.num(c.open), m.attrs.open)
  if ('value' in c) return cmp(read(z, c.value, idx), c.op, c.to)
  if ('score' in c) return m.score ? cmp(read(z, m.score, idx), c.score[0], c.score[1]) : false
  if ('moves' in c) return m.moves ? cmp(read(z, m.moves, idx), c.moves[0], c.moves[1]) : false
  if ('flag' in c) return t.flags.has(c.flag)
  throw new Error(`pack: unknown condition ${JSON.stringify(c)}`)
}

/** Build the panel state for this turn and update the tracker. */
export function snapshot(z: ZMem, idx: PackIndex, t: Tracker): GameState {
  const p = idx.pack, m = p.memory, a = m.attrs
  const room = read(z, m.location, idx)
  t.turn++
  const inPlay = !!room && z.parent(room) === m.roomsParent
  if (inPlay) t.visited.add(room)

  const kindOf = (o: number): string => {
    const info = idx.object(o)
    if (info) return info.kind
    if (a.creature !== undefined && z.attr(o, a.creature)) return 'creature'
    if (a.takeable !== undefined && z.attr(o, a.takeable)) return 'item'
    return 'scenery'
  }
  const visible = (o: number): boolean => {
    if (o === m.player) return false
    const info = idx.object(o)
    if (info?.hidden) return false
    if (a.invisible !== undefined && z.attr(o, a.invisible)) return false
    return true
  }
  const thing = (o: number, depth: number): Thing => {
    const open = a.open !== undefined ? z.attr(o, a.open) : undefined
    const isContainer = a.container !== undefined && z.attr(o, a.container)
    // Only containers show what is inside them (and only when open); other objects' children are parts, not contents.
    const showInside = depth < 3 && (a.container === undefined ? true : isContainer && (open || a.open === undefined) || o === m.player)
    return {
      obj: o, name: z.name(o), info: idx.object(o), kind: kindOf(o),
      open: isContainer ? open : undefined,
      lit: a.lit !== undefined && a.lightSource !== undefined && z.attr(o, a.lightSource) ? z.attr(o, a.lit) : undefined,
      worn: a.worn !== undefined && z.attr(o, a.worn) || undefined,
      wielded: a.wielded !== undefined && z.attr(o, a.wielded) || undefined,
      contents: showInside ? z.children(o).filter(visible).map(c => thing(c, depth + 1)) : [],
    }
  }

  const here = room ? z.children(room).filter(visible).map(o => thing(o, 1)) : []
  // Scenery the game never lists stays out of "here" unless the pack names it.
  const shownHere = here.filter(h => h.kind !== 'scenery' || (h.info && !h.info.hidden))
  for (const h of shownHere) { t.seen.add(h.obj); for (const c of h.contents) t.seen.add(c.obj) }
  const inventory = z.children(m.player).filter(visible).map(o => thing(o, 1))
  for (const i of inventory) t.seen.add(i.obj)

  const creatures: CreatureView[] = shownHere.filter(h => h.kind === 'creature').map(h => ({
    obj: h.obj, name: h.name, info: h.info,
    stats: (h.info?.stats || []).map(s => ({
      label: s.label, hint: s.hint, value: read(z, s.source, idx, h.obj),
      max: s.max === undefined ? undefined : typeof s.max === 'number' ? s.max : read(z, s.max, idx, h.obj),
    })),
  }))

  return {
    turn: t.turn, room, roomName: z.name(room), roomInfo: idx.room(room),
    score: m.score ? read(z, m.score, idx) : undefined,
    moves: m.moves ? read(z, m.moves, idx) : undefined,
    exits: room ? decodeExits(z, room, m.exits) : [],
    here: shownHere, inventory, creatures,
    meters: [
      ...(m.score ? [{ label: 'Score', value: read(z, m.score, idx), max: m.maxScore }] : []),
      ...(m.moves ? [{ label: 'Moves', value: read(z, m.moves, idx) }] : []),
      ...(m.meters || []).map(x => ({ label: x.label, value: read(z, x.source, idx), carried: x.carried })),
    ],
    inPlay,
    stats: (m.stats || []).map(s => ({ id: s.id, label: s.label, value: read(z, s.source, idx), max: s.max ? read(z, s.max, idx) : undefined })),
    visited: new Set(t.visited), seen: new Set(t.seen),
  }
}
