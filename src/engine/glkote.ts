// A headless GlkOte: speaks the GlkOte/RemGlk JSON protocol to glkapi.js and turns its
// updates into plain events for the app. It never touches the DOM; the UI renders what it
// emits. The same class runs in Node for tests.

export type Run = { style: string; text: string }
export type Para = { append: boolean; runs: Run[] }
export type InputRequest = { type: 'line' | 'char'; window: number; maxlen?: number }

export interface OteEvents {
  /** New text in a buffer window. `clear` means the window was cleared first. */
  text(window: number, paras: Para[], clear: boolean): void
  /** The full current contents of a grid window (status line, Beyond Zork's panels). */
  grid(window: number, lines: string[]): void
  /** The game is waiting for input. Memory is settled: read panels now. */
  input(req: InputRequest): void
  /** The game wants a file name (save/restore/script). */
  fileprompt(req: { filemode: string; filetype: string }): void
  exit(): void
  error(msg: string): void
}

export const METRICS = {
  width: 1000, height: 600, buffercharheight: 1, buffercharwidth: 1, buffermarginx: 0,
  buffermarginy: 0, graphicsmarginx: 0, graphicsmarginy: 0, gridcharheight: 1, gridcharwidth: 1,
  gridmarginx: 0, gridmarginy: 0, inspacingx: 0, inspacingy: 0, outspacingx: 0, outspacingy: 0,
}

function runs(content: any[] | undefined): Run[] {
  const out: Run[] = []
  const c = content || []
  for (let i = 0; i < c.length; i++) {
    if (typeof c[i] === 'object') out.push({ style: c[i].style || 'normal', text: c[i].text || '' })
    else { out.push({ style: c[i], text: c[i + 1] || '' }); i++ }
  }
  return out
}

export class AppGlkOte {
  private iface: any
  private gen = 0
  private windows = new Map<number, any>()
  private grids = new Map<number, string[]>()
  private pending: InputRequest | null = null
  /** Columns the game sees. Beyond Zork picks its screen mode from this. */
  private ev: OteEvents
  private cols: number
  private rows: number
  constructor(ev: OteEvents, cols = 100, rows = 40) { this.ev = ev; this.cols = cols; this.rows = rows }

  getinterface() { return this.iface }
  /** Glk asks the display for its state when autosaving; ours lives in the app. */
  save_allstate() { return {} }
  getlibrary() { return null }
  log(_m: string) {}
  warning(m: string) { console.warn('[glk]', m) }
  error(m: any) { this.ev.error(String(m?.stack || m)) }

  init(iface: any) {
    this.iface = iface
    iface.accept({ type: 'init', gen: 0, support: ['timer', 'hyperlinks'],
      metrics: { ...METRICS, width: this.cols, height: this.rows } })
  }

  update(d: any) {
    if (d.type === 'error') return this.ev.error(d.message)
    if (d.type === 'pass') return
    this.gen = d.gen
    for (const w of d.windows || []) this.windows.set(w.id, w)
    for (const c of d.content || []) {
      if (c.text) {
        const paras: Para[] = c.text.map((p: any) => ({ append: !!p.append, runs: runs(p.content) }))
        this.ev.text(c.id, paras, !!c.clear)
      }
      if (c.lines) {
        const g = c.clear ? [] : (this.grids.get(c.id) || [])
        for (const l of c.lines) g[l.line] = runs(l.content).map(r => r.text).join('')
        this.grids.set(c.id, g)
        this.ev.grid(c.id, g.slice())
      }
    }
    if (d.specialinput?.type === 'fileref_prompt') {
      this.ev.fileprompt({ filemode: d.specialinput.filemode, filetype: d.specialinput.filetype })
      return
    }
    if (d.disable && !d.input?.length) { this.ev.exit(); return }
    const input = (d.input || [])[0]
    if (input) {
      this.pending = { type: input.type, window: input.id, maxlen: input.maxlen }
      this.ev.input(this.pending)
    }
  }

  get waiting() { return this.pending }

  sendLine(value: string) {
    const p = this.pending
    if (!p) return
    this.pending = null
    if (p.type === 'char') return this.sendKey(value ? value[0] : 'return')
    this.iface.accept({ type: 'line', gen: this.gen, window: p.window, value })
  }

  /** value: a single character, or a Glk key name ('return', 'up', 'down', 'left', 'right', 'escape'). */
  sendKey(value: string) {
    const p = this.pending
    if (!p) return
    this.pending = null
    this.iface.accept({ type: 'char', gen: this.gen, window: p.window, value })
  }

  sendFile(filename: string | null) {
    this.iface.accept({ type: 'specialresponse', gen: this.gen, response: 'fileref_prompt',
      value: filename ? { filename, usage: 'save' } : null })
  }
}
