// Story: one running Z-machine game. Wraps ifvms ZVM + glkapi.js + AppGlkOte and gives the
// app a turn-based API: text out, input requests, and a ZMem view of live memory.
import { ZVM } from 'ifvms'
import GlkApi from 'glkote-term/src/glkapi.js'
import { AppGlkOte, type OteEvents, type InputRequest, type Para } from './glkote.ts'
import { createDialog } from './dialog.ts'
import { ZMem } from '../zmachine/zmem.ts'

// ifvms 1.1.6: a line ended by plain Enter reaches handle_line_input with terminator 0,
// which ZVM stores as the READ result. Beyond Zork accepts a line only when the
// terminator is 13 or 10, so without this every command is ignored.
const GLK_TO_ZSCII: Record<number, number> = { 0xfffffffa: 13, 0xfffffff8: 27, 0xfffffffc: 129,
  0xfffffffb: 130, 0xfffffffe: 131, 0xfffffffd: 132 }
const proto = (ZVM as any).prototype
if (!proto.__mifPatched) {
  const orig = proto.handle_line_input
  proto.handle_line_input = function (len: number, term: number) {
    return orig.call(this, len, !term ? 13 : (GLK_TO_ZSCII[term] ?? term))
  }
  proto.__mifPatched = true
}

export type StoryHooks = Partial<OteEvents> & {
  /** Called whenever the game stops for input, after all output of the turn. */
  turn?(req: InputRequest, z: ZMem): void
}

export class Story {
  readonly vm: any
  readonly ote: AppGlkOte
  readonly dialog = createDialog()
  private zmem: ZMem | null = null
  private hooks: StoryHooks

  constructor(bytes: Uint8Array, hooks: StoryHooks, opts: { cols?: number; rows?: number } = {}) {
    this.hooks = hooks
    this.vm = new (ZVM as any)()
    this.ote = new AppGlkOte({
      text: (w: number, p: Para[], c: boolean) => hooks.text?.(w, p, c),
      grid: (w: number, l: string[]) => hooks.grid?.(w, l),
      input: (req: InputRequest) => { hooks.input?.(req); hooks.turn?.(req, this.z) },
      fileprompt: r => hooks.fileprompt ? hooks.fileprompt(r) : this.ote.sendFile(null),
      exit: () => hooks.exit?.(),
      error: m => hooks.error ? hooks.error(m) : console.error(m),
    }, opts.cols ?? 100, opts.rows ?? 40)
    const options = { vm: this.vm, Glk: GlkApi, GlkOte: this.ote, Dialog: this.dialog }
    this.vm.prepare(bytes, options)
    ;(GlkApi as any).init(options)
  }

  /** Live memory. ZVM swaps vm.m on restore/restart, so rebind on every read. */
  get z(): ZMem {
    if (!this.zmem) this.zmem = new ZMem(this.vm.m)
    else this.zmem.rebind(this.vm.m)
    return this.zmem
  }

  get signature(): string { return this.vm.get_signature?.() ?? '' }

  send(line: string) { this.ote.sendLine(line) }
  key(k: string) { this.ote.sendKey(k) }
}
