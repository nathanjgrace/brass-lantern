// GameController: owns the running Story, turns its output into transcript entries, and
// publishes a fresh GameState (read from memory) every time the game waits for input.
import { signal, batch } from '@preact/signals'
import { Story } from '../engine/story.ts'
import type { InputRequest, Para } from '../engine/glkote.ts'
import type { Pack, HintQuestion } from '../pack/types.ts'
import type { ZMem } from '../zmachine/zmem.ts'
import { PackIndex, Tracker, snapshot, evaluate, type GameState } from '../pack/state.ts'

export type Entry = {
  id: number
  command?: string
  paras: { text: string; style: string; heading?: boolean }[]
  /** The room the player was in when this output finished. */
  room?: number
  scoreDelta?: number
}

const rot13 = (s: string) => s.replace(/[a-z]/gi, c => {
  const b = c <= 'Z' ? 65 : 97
  return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b)
})

function store<T>(key: string, fallback: T): T {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback } catch { return fallback }
}
function save(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* */ } }

export class GameController {
  readonly idx: PackIndex
  readonly story: Story
  readonly tracker = new Tracker()

  readonly state = signal<GameState | null>(null)
  readonly entries = signal<Entry[]>([])
  readonly waiting = signal<InputRequest | null>(null)
  readonly history: string[] = []
  readonly revealed = signal<Record<string, number>>({})
  readonly lastScoreDelta = signal<{ n: number; key: number } | null>(null)
  readonly error = signal<string | null>(null)

  private pending: Entry['paras'] = []
  private nextId = 1
  private lastCommand: string | undefined
  private lastScore: number | undefined

  constructor(readonly pack: Pack, bytes: Uint8Array) {
    this.idx = new PackIndex(pack)
    this.revealed.value = store(`mif:${pack.id}:hints`, {})
    this.story = new Story(bytes, {
      text: (_win, paras) => this.onText(paras),
      grid: () => { /* status line and game-drawn panels are replaced by our own UI */ },
      turn: (req, z) => this.onTurn(req, z),
      error: m => { this.error.value = m },
    }, { cols: pack.screen?.cols, rows: pack.screen?.rows })
  }

  private onText(paras: Para[]) {
    for (const p of paras) {
      const runs = p.runs.filter(r => r.style !== 'input')     // we show the command ourselves
      const text = runs.map(r => r.text).join('')
      const style = runs.find(r => r.text.trim())?.style || 'normal'
      if (p.append && this.pending.length) {
        this.pending[this.pending.length - 1].text += text
      } else {
        this.pending.push({ text, style })
      }
    }
  }

  private onTurn(req: InputRequest, z: ZMem) {
    const s = snapshot(z, this.idx, this.tracker)
    // Tidy the paragraphs: drop the trailing prompt and blank runs; mark the room heading.
    const paras = this.pending
      .map(p => ({ ...p, text: p.style === 'preformatted' ? p.text.replace(/\s+$/, '') : p.text.trim() }))
      .filter(p => p.text.trim() && p.text.trim() !== '>')
    for (const p of paras) p.text = p.text.replace(/\n>\s*$/, '')
    for (const p of paras) if (p.text.trim() === s.roomName) p.heading = true
    this.pending = []
    let delta: number | undefined
    if (s.score !== undefined && this.lastScore !== undefined && s.score !== this.lastScore) delta = s.score - this.lastScore
    this.lastScore = s.score
    const entry: Entry = { id: this.nextId++, command: this.lastCommand, paras, room: s.room, scoreDelta: delta }
    this.lastCommand = undefined
    batch(() => {
      if (paras.length || entry.command) this.entries.value = [...this.entries.value, entry]
      this.state.value = s
      this.waiting.value = req
      if (delta) this.lastScoreDelta.value = { n: delta, key: entry.id }
    })
  }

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

  // ---- hints --------------------------------------------------------------
  hintQuestions(): { section: string; q: HintQuestion; active: boolean; done: boolean }[] {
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
    const n = Math.min((this.revealed.value[q.id] || 0) + 1, q.clues.length)
    this.revealed.value = { ...this.revealed.value, [q.id]: n }
    save(`mif:${this.pack.id}:hints`, this.revealed.value)
  }

  artUrl(path?: string) { return path ? `${import.meta.env.BASE_URL}packs/${this.pack.id}/${this.pack.artBase || ''}${path}` : undefined }
}
