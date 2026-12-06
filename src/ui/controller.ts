// GameController: owns the running Story and everything the interface remembers about a
// play-through. Every time the game waits for input it publishes a fresh GameState read
// from memory, the current room's description, and a snapshot frame for undo and saving.
import { signal, batch } from '@preact/signals'
import { Story, type Snapshot, type StoryOptions } from '../engine/story.ts'
import { readBox } from '../engine/screen.ts'
import type { InputRequest, Para } from '../engine/glkote.ts'
import type { ZMem } from '../zmachine/zmem.ts'
import type { Pack, HintQuestion } from '../pack/types.ts'
import { PackIndex, Tracker, snapshot, evaluate, type GameState } from '../pack/state.ts'
import { decodeExits } from '../pack/exits.ts'
import { saves, settings, loadLocal, saveLocal } from './store.ts'
import { SYSTEMS } from './systems.ts'

export type Line = { text: string; style: string }
export type Entry = {
  id: number
  /** What the player typed to produce this output. */
  command?: string
  paras: Line[]
  /** This turn brought the player into a different room. */
  moved?: { room: number; name: string }
  /** The game re-described the room; the description lives in the location panel. */
  looked?: boolean
  scoreDelta?: number
  /** A note from the interface, not the game ("Restored", "Took back a turn"). */
  note?: string
  /** The prompt the game left at the end of this output: ">" or a question. */
  prompt?: string
  /** The game cleared its window before this output. */
  pageBreak?: boolean
  /** Exactly what the game printed, blank lines and all, for the classic display. */
  raw: string[]
}
export type Location = { room: number; name: string; paras: string[] }
export type SaveMeta = { key: string; name: string; when: number; room: string; moves?: number; score?: number; hints: number; auto?: boolean }
type SaveData = { meta: SaveMeta; snap: Snapshot; tracker: any; entries: Entry[]; location: Location | null; revealed: Record<string, number> }
type Frame = { snap: Snapshot; tracker: any; entries: Entry[]; location: Location | null; revealed: Record<string, number>; score?: number }

const rot13 = (s: string) => s.replace(/[a-z]/gi, c => {
  const b = c <= 'Z' ? 65 : 97
  return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b)
})

const DIRS: Record<string, string> = { n: 'n', north: 'n', s: 's', south: 's', e: 'e', east: 'e', w: 'w', west: 'w',
  ne: 'ne', northeast: 'ne', nw: 'nw', northwest: 'nw', se: 'se', southeast: 'se', sw: 'sw', southwest: 'sw',
  u: 'u', up: 'u', d: 'd', down: 'd', in: 'in', enter: 'in', out: 'out', exit: 'out' }
export const DIR_WORD: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast',
  nw: 'northwest', se: 'southeast', sw: 'southwest', u: 'up', d: 'down', in: 'in', out: 'out', land: 'land' }
const VEC: Record<string, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], ne: [1, -1], nw: [-1, -1],
  se: [1, 1], sw: [-1, 1], u: [0.75, -0.75], d: [-0.75, 0.75], in: [1, 0], out: [-1, 0], land: [0, 1] }

function tidy(paras: Para[]): Line[] {
  const out: Line[] = []
  for (const p of paras) {
    const runs = p.runs.filter(r => r.style !== 'input')          // we show the command ourselves
    const text = runs.map(r => r.text).join('')
    const style = runs.find(r => r.text.trim())?.style || 'normal'
    if (p.append && out.length) out[out.length - 1].text += text
    else out.push({ text, style })
  }
  return out.map(l => ({ ...l, text: l.style === 'preformatted' ? l.text.replace(/\s+$/, '') : l.text.trim() })).filter(l => l.text.trim())
}

/** The game's output line for line, minus the echoed command and the final prompt. */
function rawLines(paras: Para[]): string[] {
  const out: string[] = []
  for (const p of paras) {
    const text = p.runs.filter(r => r.style !== 'input').map(r => r.text).join('')
    if (p.append && out.length) out[out.length - 1] += text
    else out.push(text)
  }
  while (out.length && !out[0].trim()) out.shift()
  if (out.length && />\s*$/.test(out[out.length - 1])) out.pop()
  while (out.length && !out[out.length - 1].trim()) out.pop()
  return out
}

export class GameController {
  readonly idx: PackIndex
  readonly pack: Pack
  story!: Story
  tracker = new Tracker()

  readonly state = signal<GameState | null>(null)
  readonly entries = signal<Entry[]>([])
  readonly location = signal<Location | null>(null)
  readonly waiting = signal<InputRequest | null>(null)
  readonly phase = signal<'pregame' | 'play' | 'over'>('pregame')
  readonly revealed = signal<Record<string, number>>({})
  readonly lastScoreDelta = signal<{ n: number; key: number } | null>(null)
  readonly error = signal<string | null>(null)
  readonly filePrompt = signal<{ filemode: string; filetype: string } | null>(null)
  readonly canUndo = signal(false)
  /** Bumped when the game's own screen changes, so the classic display redraws. */
  readonly screenTick = signal(0)
  /** Text typed into the prompt; panels can add to it (clicking an item inserts its name). */
  readonly draft = signal('')
  readonly history: string[] = []

  private pending: Para[] = []
  private nextId = 1
  private lastCommand: string | undefined
  private lastScore: number | undefined
  private lastRoom = 0
  private pageBreak = false
  private frames: Frame[] = []
  private suggestedOn = -1
  private readonly bytes: Uint8Array
  private readonly packBase: string
  private readonly bootOpts: StoryOptions
  /** Font-3 glyph bitmaps (8 rows per glyph), when the pack supplies them. */
  font3: Record<string, number[]> | null

  constructor(pack: Pack, bytes: Uint8Array, packBase: string) {
    this.pack = pack
    this.bytes = bytes
    this.packBase = packBase
    this.idx = new PackIndex(pack)
    const sys = SYSTEMS.find(s => s.id === settings.value.system)
    const classic = settings.value.display === 'classic'
    this.bootOpts = { cols: pack.screen?.cols ?? 80, rows: pack.screen?.rows ?? 25,
      interpreter: classic ? (sys?.interpreter ?? 4) : 4, colour: classic && !!sys && !sys.mono }
    this.font3 = null
  }

  // ---- starting, restoring ---------------------------------------------------
  /** Start the story from the beginning. */
  start() {
    this.tracker = new Tracker()
    this.frames = []
    batch(() => {
      this.entries.value = []; this.location.value = null; this.revealed.value = {}; this.state.value = null
      this.phase.value = 'pregame'; this.canUndo.value = false; this.error.value = null
    })
    this.lastScore = undefined; this.lastRoom = 0
    this.boot()
  }

  private boot(snap?: Snapshot) {
    this.pending = []
    this.lastCommand = undefined
    this.pageBreak = false
    this.waiting.value = null
    new Story(this.bytes, {
      text: (_w, paras) => { this.pending.push(...paras) },
      cleared: () => { this.pageBreak = true },
      turn: (req, z, s, story) => { this.story = story; this.onTurn(req, z, s) },
      fileprompt: r => { this.filePrompt.value = r },
      exit: () => { this.phase.value = 'over'; this.flushTail() },
      error: m => { this.error.value = m },
    }, { ...this.bootOpts, snapshot: snap })
  }

  private restoreFrame(f: Frame, note: string) {
    this.tracker = Tracker.from(f.tracker)
    this.lastScore = f.score
    this.lastRoom = f.location?.room ?? 0
    this.nextId = Math.max(this.nextId, ...f.entries.map(e => e.id + 1))
    batch(() => {
      this.entries.value = [...f.entries, { id: this.nextId++, paras: [], raw: [], note }]
      this.location.value = f.location
      this.revealed.value = f.revealed
      this.phase.value = 'play'
    })
    this.boot(f.snap)
  }

  // ---- the turn --------------------------------------------------------------
  private onTurn(req: InputRequest, z: ZMem, snap: Snapshot | null) {
    const s = snapshot(z, this.idx, this.tracker)
    let paras = tidy(this.pending)
    const raw = rawLines(this.pending)
    this.pending = []

    // The prompt the game is showing (">" or a question) is not story text.
    let prompt: string | undefined
    if (paras.length && />$/.test(paras[paras.length - 1].text)) prompt = paras.pop()!.text

    const started = !this.pack.memory.started || evaluate(this.pack.memory.started, z, this.idx, this.tracker)
    if (s.inPlay && started && this.phase.value === 'pregame') {
      // The story proper begins: title pages and set-up questions are not part of its record.
      this.phase.value = 'play'
      this.entries.value = []
    }
    const playing = s.inPlay && this.phase.value === 'play'

    // Where we are, in the game's own words.
    let loc = this.location.value
    if (playing) {
      const name = s.roomInfo?.title || s.roomName
      let desc: string[] | null = null
      if (this.pack.description?.source === 'box') {
        desc = readBox(this.story.screen)
      } else if (req.type === 'line' && snap) {
        const pk = Story.peek(this.bytes, snap, this.pack.description?.command || 'look', this.bootOpts)
        if (pk) {
          const lines = tidy(pk.paras).map(l => l.text).filter(t => t !== '>')
          const hi = lines.indexOf(s.roomName)
          desc = hi >= 0 ? lines.slice(hi + 1) : lines
        }
      }
      if (desc) loc = { room: s.room, name, paras: desc }
      else if (!loc || loc.room !== s.room) loc = { room: s.room, name, paras: [] }
    }

    // The description lives in the location panel; take its copy out of the story stream.
    let moved: Entry['moved'], looked = false
    if (playing) {
      const hi = paras.findIndex(p => p.text === s.roomName)
      if (hi >= 0) {
        const inDesc = new Set(loc?.paras || [])
        let end = hi + 1
        while (end < paras.length && inDesc.has(paras[end].text)) end++
        paras = [...paras.slice(0, hi), ...paras.slice(end)]
        looked = true
      }
      if (s.room !== this.lastRoom) {
        if (this.lastRoom) {
          this.learnMove(this.lastRoom, s.room, z)
          moved = { room: s.room, name: s.roomInfo?.title || s.roomName }
        } else this.placeRoom(0, s.room, null)
      }
      this.lastRoom = s.room
    }

    let delta: number | undefined
    if (s.score !== undefined && this.lastScore !== undefined && s.score !== this.lastScore) delta = s.score - this.lastScore
    this.lastScore = s.score

    const entry: Entry = { id: this.nextId++, command: this.lastCommand, paras, raw, prompt, moved, scoreDelta: delta,
      looked: looked && !moved && !paras.length ? true : undefined, pageBreak: this.pageBreak || undefined }
    this.lastCommand = undefined
    this.pageBreak = false

    batch(() => {
      if (paras.length || entry.command !== undefined || moved) this.entries.value = [...this.entries.value, entry]
      else {
        // Nothing new was said (a restore settling): just refresh the prompt on the last entry.
        const es = this.entries.value
        if (es.length) this.entries.value = [...es.slice(0, -1), { ...es[es.length - 1], prompt }]
        else this.entries.value = [entry]
      }
      this.state.value = s
      this.location.value = loc
      this.waiting.value = req
      this.screenTick.value++
      if (delta) this.lastScoreDelta.value = { n: delta, key: entry.id }
    })

    if (playing && req.type === 'line' && snap) {
      this.frames.push({ snap, tracker: this.tracker.toJSON(), entries: this.entries.value, location: loc, revealed: this.revealed.value, score: s.score })
      if (this.frames.length > 60) this.frames.shift()
      this.canUndo.value = this.frames.length > 1
      void this.writeSave(`${this.pack.id}:auto`, 'Autosave', true)
    }
  }

  /** Output that arrived with no input request after it (the game quit). */
  private flushTail() {
    const paras = tidy(this.pending)
    this.pending = []
    if (paras.length || this.lastCommand !== undefined)
      this.entries.value = [...this.entries.value, { id: this.nextId++, command: this.lastCommand, paras, raw: paras.map(p => p.text) }]
    this.lastCommand = undefined
    this.waiting.value = null
  }

  // ---- mapping ---------------------------------------------------------------
  private learnMove(from: number, to: number, z: ZMem) {
    const exits = decodeExits(z, from, this.pack.memory.exits)
    const word = (this.history[this.history.length - 1] || '').trim().toLowerCase().replace(/^(go|walk|run|climb)\s+/, '')
    const typed = DIRS[word]
    // If the way the player walked is not a plain exit in memory (it is run by code), remember it.
    const walked = typed ? exits.find(e => e.dir === typed && e.to) : undefined
    const known = walked?.to === to ? walked : exits.find(e => e.to === to)
    if (typed && !walked && !this.tracker.edges.some(e => e.from === from && e.dir === typed))
      this.tracker.edges.push({ from, dir: typed, to })
    const dir = (typed && !walked ? typed : known?.dir) || typed || null
    this.placeRoom(from, to, dir)
  }

  /** Give a room a map position if neither the pack nor an earlier visit has. */
  private placeRoom(from: number, room: number, dir: string | null) {
    if (this.pack.rooms[room]?.map || this.tracker.pos[room]) return
    const pos = this.tracker.pos
    const origin = from ? (this.pack.rooms[from]?.map || pos[from]) : null
    if (!origin) {
      // First room, or arrived from somewhere unplaced: start to the right of everything.
      const xs = Object.values(pos).map(p => p.x)
      pos[room] = { x: xs.length ? Math.max(...xs) + 4 : 0, y: 0, layer: 'live' }
      return
    }
    const taken = (x: number, y: number) => Object.values(pos).some(p => p.layer === origin.layer && Math.abs(p.x - x) < 1.9 && Math.abs(p.y - y) < 0.9)
    const [dx, dy] = (dir && VEC[dir]) || [1, 0]
    let x = origin.x + 2 * dx, y = origin.y + 1.25 * dy
    for (let i = 0; i < 8 && taken(x, y); i++) { x += 2 * dx || 2; y += 1.25 * dy }
    pos[room] = { x, y, layer: origin.layer }
  }

  /** Where a room sits on the map: the pack's position, or the one worked out in play. */
  roomPos(room: number) { return this.pack.rooms[room]?.map || this.tracker.pos[room] || null }

  // ---- input -----------------------------------------------------------------
  submit(command: string) {
    const req = this.waiting.value
    if (!req) return
    this.waiting.value = null
    if (req.type === 'char') { this.story.key(command || 'return'); return }
    this.lastCommand = command
    if (command.trim() && this.history[this.history.length - 1] !== command) this.history.push(command)
    this.story.send(command)
  }

  key(k: string) {
    if (this.waiting.value?.type !== 'char') return
    this.waiting.value = null
    this.story.key(k)
  }

  /** Put a word into the prompt (clicking a thing types its name; it never sends). */
  insert(word: string) {
    const d = this.draft.value
    this.draft.value = d && !d.endsWith(' ') ? `${d} ${word}` : `${d}${word}`
  }

  // ---- undo, save, load ------------------------------------------------------
  undo() {
    if (this.frames.length < 2) return
    this.frames.pop()
    const f = this.frames.pop()!
    this.restoreFrame(f, 'Took back one turn.')
  }

  private async writeSave(key: string, name: string, auto = false) {
    const f = this.frames[this.frames.length - 1]
    if (!f) return null
    const s = this.state.value
    const meta: SaveMeta = { key, name, when: Date.now(), room: f.location?.name || '', moves: s?.moves, score: s?.score, hints: this.hintsUsed(), auto }
    const data: SaveData = { meta, snap: f.snap, tracker: f.tracker, entries: f.entries.slice(-80), location: f.location, revealed: f.revealed }
    await saves.set(key, data)
    return meta
  }

  async saveGame(name: string) {
    const meta = await this.writeSave(`${this.pack.id}:slot:${Date.now()}`, name)
    if (meta) this.entries.value = [...this.entries.value, { id: this.nextId++, paras: [], raw: [], note: `Saved: ${meta.name}.` }]
    return meta
  }

  async listSaves(): Promise<SaveMeta[]> {
    const keys = await saves.keys(`${this.pack.id}:`)
    const all = await Promise.all(keys.map(k => saves.get<SaveData>(k)))
    return all.filter((d): d is SaveData => !!d?.meta).map(d => d.meta).sort((a, b) => b.when - a.when)
  }

  async loadGame(key: string) {
    const d = await saves.get<SaveData>(key)
    if (!d) return false
    this.frames = []
    this.canUndo.value = false
    this.restoreFrame({ snap: d.snap, tracker: d.tracker, entries: d.entries, location: d.location, revealed: d.revealed, score: d.meta.score },
      d.meta.auto ? 'Picked up where you left off.' : `Restored: ${d.meta.name}.`)
    return true
  }

  deleteSave(key: string) { return saves.del(key) }

  /** Answer the game's own SAVE/RESTORE file question (when the player types those commands). */
  answerFile(name: string | null) {
    const p = this.filePrompt.value
    this.filePrompt.value = null
    if (!p) return
    if (name) {
      const key = `bl:${this.pack.id}:file:${name}`
      if (p.filemode === 'write') saveLocal(key, { tracker: this.tracker.toJSON(), revealed: this.revealed.value })
      else {
        const side = loadLocal<any>(key, null)
        if (side) { this.tracker = Tracker.from(side.tracker); this.revealed.value = side.revealed || {}; this.frames = [] }
      }
    }
    this.story.ote.sendFile(name)
  }
  gameFiles() { return this.story.dialog.list(this.story.signature) }

  transcript(): string {
    const out: string[] = []
    for (const e of this.entries.value) {
      if (e.command !== undefined) out.push(`> ${e.command}`)
      if (e.moved) out.push(`[${e.moved.name}]`)
      for (const p of e.paras) out.push(p.text)
      if (e.note) out.push(`[${e.note}]`)
      out.push('')
    }
    return out.join('\n')
  }

  // ---- hints and suggestions ---------------------------------------------------
  hintQuestions(): { section: string; q: HintQuestion; active: boolean; done: boolean }[] {
    if (!this.story || this.phase.value !== 'play') return []
    const z = this.story.z
    const out: { section: string; q: HintQuestion; active: boolean; done: boolean }[] = []
    for (const sec of this.pack.hints?.sections || []) for (const q of sec.questions) {
      const active = evaluate(q.when, z, this.idx, this.tracker)
      const done = !!q.done && evaluate(q.done, z, this.idx, this.tracker)
      if (active || this.revealed.value[q.id]) out.push({ section: sec.title, q, active, done })
    }
    return out
  }
  clue(q: HintQuestion, i: number) { return rot13(q.clues[i]) }
  reveal(q: HintQuestion) {
    const have = this.revealed.value[q.id] || 0
    if (have >= q.clues.length) return
    this.tracker.cluesUsed++
    this.revealed.value = { ...this.revealed.value, [q.id]: have + 1 }
    this.state.value = this.state.value && { ...this.state.value }
  }
  hintsUsed() { return this.tracker.cluesUsed + this.tracker.suggestionsUsed }

  /** Commands worth trying here, from memory. Opening the list counts as one hint per turn. */
  suggestions(count: boolean): { group: string; items: string[] }[] {
    const s = this.state.value
    if (!s) return []
    if (count && this.suggestedOn !== s.turn) {
      this.suggestedOn = s.turn
      this.tracker.suggestionsUsed++
    }
    const ORDER = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw', 'u', 'd', 'in', 'out']
    const go = s.exits.filter(e => e.to && (e.passable || e.kind === 'door')).sort((a, b) => ORDER.indexOf(a.dir) - ORDER.indexOf(b.dir))
      .map(e => DIR_WORD[e.dir] || e.dir)
    const here: string[] = []
    for (const t of s.here) {
      here.push(`examine ${t.name}`)
      if (t.kind === 'item' || t.kind === 'treasure') here.push(`take ${t.name}`)
      if (t.open !== undefined) here.push(`${t.open ? 'close' : 'open'} ${t.name}`)
      for (const c of t.contents) if (c.kind === 'item' || c.kind === 'treasure') here.push(`take ${c.name}`)
    }
    const carried = s.inventory.flatMap(t => [`examine ${t.name}`, ...(t.open !== undefined ? [`${t.open ? 'close' : 'open'} ${t.name}`] : []),
      ...(t.lit !== undefined ? [`turn ${t.lit ? 'off' : 'on'} ${t.name}`] : [])])
    return [{ group: 'Ways to go', items: [...new Set(go)] }, { group: 'Things here', items: here }, { group: 'What you carry', items: carried }]
      .filter(g => g.items.length)
  }

  artUrl(path?: string) { return path ? `${this.packBase}${this.pack.artBase || ''}${path}` : undefined }
}
