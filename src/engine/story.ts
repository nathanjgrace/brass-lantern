// Story: one running Z-machine game. Wraps ifvms ZVM + a private Glk instance + AppGlkOte
// and gives the app a turn-based API: text out, input requests, a ZMem view of live
// memory, a Screen model of the upper window, and a snapshot of the whole machine at every
// input (for undo, save slots, resume after reload, and side-effect-free peeks).
import { ZVM } from 'ifvms'
import ZVMDispatch from 'ifvms/src/zvm/dispatch.js'
import AST from 'ifvms/src/common/ast.js'
import { createGlk } from '../vendor/glkapi.js'
import { AppGlkOte, type OteEvents, type InputRequest, type Para } from './glkote.ts'
import { createDialog } from './dialog.ts'
import { Screen, FONT3_UNICODE } from './screen.ts'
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

/** Everything needed to resume the machine exactly where it was waiting for input. */
export type Snapshot = { vm: any; screen: any }

export type StoryHooks = Partial<OteEvents> & {
  /** Called whenever the game stops for input, after all output of the turn. */
  turn?(req: InputRequest, z: ZMem, snap: Snapshot | null, story: Story): void
  /** Text printed in the lower window, with the attributes Glk does not carry (bold, colour). */
  lower?(text: string, attrs: { bold: boolean; italic: boolean; rev: boolean; fg?: number; bg?: number }): void
  /** The game asked for a sound: 1 is a high beep, 2 a low boop. */
  sound?(number: number): void
  /** The game cleared its lower window (a page break in the story). */
  cleared?(): void
}

export type StoryOptions = {
  cols?: number
  rows?: number
  /** Z-machine interpreter number the game sees (1 DEC-20, 2 Apple IIe, 3 Macintosh, 4 Amiga,
   *  5 Atari ST, 6 IBM PC, 7 C128, 8 C64, 9 Apple IIc, 10 Apple IIgs). Games adapt to it. */
  interpreter?: number
  /** Tell the game colour is available. */
  colour?: boolean
  /** Resume from this snapshot instead of starting the story from the beginning. */
  snapshot?: Snapshot
  /** Keep save files in memory only (used for throwaway peeks). */
  ephemeral?: boolean
}

const rgb15 = (c: number) => {
  const s = (v: number) => Math.round((v * 255) / 31)
  return (s(c & 31) << 16) | (s((c >> 5) & 31) << 8) | s((c >> 10) & 31)
}

export class Story {
  readonly vm: any
  readonly ote: AppGlkOte
  readonly dialog: ReturnType<typeof createDialog>
  readonly screen = new Screen()
  /** The machine as of the current input request. */
  latest: Snapshot | null = null
  private zmem: ZMem | null = null
  private pending: InputRequest | null = null
  private settling: boolean
  private hooks: StoryHooks

  constructor(bytes: Uint8Array, hooks: StoryHooks, opts: StoryOptions = {}) {
    this.hooks = hooks
    this.settling = !!opts.snapshot
    const vm = this.vm = new (ZVM as any)()
    const Glk = createGlk()
    this.dialog = createDialog(opts.ephemeral)
    const boot = opts.snapshot
    const dialog: any = this.dialog
    // The interpreter keeps and mutates what it is handed, so snapshots are copied both ways.
    dialog.autosave_read = () => (boot ? structuredClone(boot.vm) : null)
    dialog.autosave_write = (_sig: string, snap: any) => {
      this.latest = snap ? structuredClone({ vm: { ...snap, ram: Uint8Array.from(snap.ram) }, screen: this.screen.toJSON() }) : null
      this.flush()
    }
    this.tap(vm, opts)
    if (boot) this.screen.load(boot.screen)

    this.ote = new AppGlkOte({
      text: (w: number, p: Para[], c: boolean) => { if (!this.settling) hooks.text?.(w, p, c) },
      grid: () => { /* the Screen model replaces Glk's grid output */ },
      input: (req: InputRequest) => { this.pending = req; hooks.input?.(req); queueMicrotask(() => this.flush()) },
      fileprompt: r => hooks.fileprompt ? hooks.fileprompt(r) : this.ote.sendFile(null),
      exit: () => hooks.exit?.(),
      error: m => hooks.error ? hooks.error(m) : console.error(m),
    }, opts.cols ?? 80, opts.rows ?? 25)
    const options = { vm, Glk, GlkOte: this.ote, Dialog: this.dialog, GiDispa: new (ZVMDispatch as any)(), do_vm_autosave: true }
    // The interpreter uses the buffer it is given as live memory, so every Story needs its own copy.
    vm.prepare(bytes.slice(), options)
    Glk.init(options)
    // Glk only starts autosaving after init returns, so the first stop needs one by hand.
    if (this.pending && !vm.glk_blocking_call) { try { vm.do_autosave() } catch { this.flush() } }
  }

  /** Deliver the turn once the snapshot for it exists (Glk autosaves right after updating). */
  private flush() {
    const req = this.pending
    if (!req) return
    this.pending = null
    this.settling = false
    this.hooks.turn?.(req, this.z, this.latest, this)
  }

  /** Record what the interpreter draws in the upper window, and set the header our way. */
  private tap(vm: any, opts: StoryOptions) {
    const s = this.screen
    const wrap = (name: string, fn: (orig: (...a: any[]) => any, ...a: any[]) => any) => {
      const orig = vm[name]
      vm[name] = function (...a: any[]) { return fn((...b: any[]) => orig.apply(vm, b), ...a) }
    }
    wrap('update_header', orig => {
      orig()
      const ram = vm.ram
      if (vm.version > 3) {
        ram.setUint8(0x1e, opts.interpreter ?? 4)
        ram.setUint8(0x1f, 0x4a)
        if (opts.colour !== false) ram.setUint8(0x01, ram.getUint8(0x01) | 0x01)
        ram.setUint8(0x11, ram.getUint8(0x11) | 0x08)          // character graphics (font 3) available
      }
      s.resize(vm.io?.width || opts.cols || 80)
    })
    // ifvms compiles @sound_effect to nothing. Give it a real call after each (re)start,
    // when the opcode table is rebuilt.
    wrap('restart', (orig, ...a: any[]) => {
      orig(...a)
      vm.opcodes[245] = (AST as any).opcode_builder((AST as any).Opcode, function (this: any) { return 'e.sound_effect(' + this.args() + ')' })
    })
    vm.sound_effect = (number?: number) => { if (!this.settling) this.hooks.sound?.(number || 1) }
    // A game may keep a second dictionary in memory it can write to and add words as you play
    // (Beyond Zork, when you name something). ifvms reads each dictionary once and remembers
    // it, and takes the entry count as unsigned although a negative count marks an unsorted
    // table. So: writable dictionaries are read afresh for every line, and the count is signed.
    wrap('parse_dict', (_orig, addr: number) => {
      const m = vm.m, dict: any = {}
      const nsep = m.getUint8(addr)
      dict.separators = Array.from(m.getUint8Array(addr + 1, nsep))
      let p = addr + 1 + nsep
      const entryLen = m.getUint8(p)
      const count = Math.abs(m.getInt16(p + 1))
      p += 3
      for (let i = 0; i < count; i++, p += entryLen) {
        const key = Array.prototype.toString.call(m.getUint8Array(p, vm.version3 ? 4 : 6))
        if (!(key in dict)) dict[key] = p
      }
      vm.dictionaries[addr] = dict
      return dict
    })
    // Games do ask for a property of something that is not an object now and then (nothing, or
    // a stray number: Beyond Zork does when you blow a bubble). The machines of the day read
    // whatever was there and carried on; ifvms runs off the end of memory. Answer "no such property".
    wrap('find_prop', (orig, object: number, property: number, prev?: number) => {
      if (!object) return 0
      try { return orig(object, property, prev) } catch { return 0 }
    })
    wrap('tokenise', (orig, buf: number, parse: number, dictionary: number, flag: number) => {
      const d = dictionary || vm.dict
      if (d < vm.staticmem) delete vm.dictionaries[d]
      return orig(buf, parse, dictionary, flag)
    })
    wrap('set_font', (orig, font: number) => {
      const prev = s.font3 ? 3 : (vm.io.mono & 0x04 ? 4 : 1)
      if (font === 0) return prev
      if (font === 3) { s.font3 = true; return prev }
      if (font !== 1 && font !== 4) return 0
      s.font3 = false
      orig(font)
      return prev
    })
    wrap('set_style', (orig, b: number) => { orig(b); s.rev = !!vm.io.reverse; s.bold = !!vm.io.bold })
    wrap('set_true_colour', (orig, fg: number, bg: number) => {
      orig(fg, bg)
      if (fg !== 0xfffe) s.fg = fg === 0xffff ? undefined : rgb15(fg)
      if (bg !== 0xfffe) s.bg = bg === 0xffff ? undefined : rgb15(bg)
    })
    wrap('set_cursor', (orig, row: number, col: number) => {
      orig(row, col)
      if (vm.io.currentwin && vm.upperwin) s.moveTo(vm.io.row, vm.io.col)
    })
    wrap('split_window', (orig, lines: number) => { orig(lines); s.split(lines, true) })
    wrap('erase_window', (orig, w: number) => {
      orig(w)
      if (w !== 0) s.clear()
      if (w === -1) s.split(0, false)
      if (w < 1) { s.pageFg = s.fg; s.pageBg = s.bg }
      if (w < 1 && !this.settling) this.hooks.cleared?.()
    })
    // ifvms prints every row of a table from column 0; the standard says each row starts
    // under the first. Beyond Zork draws its map this way.
    wrap('print_table', (orig, zscii: number, width: number, height = 1, skip = 0) => {
      if (!(vm.io.currentwin && vm.upperwin)) return orig(zscii, width, height, skip)
      const row0 = vm.io.row, col0 = vm.io.col
      for (let i = 0; i < height; i++) {
        vm.set_cursor(row0 + i, col0)
        vm._print(vm.zscii_to_text(vm.m.getUint8Array(zscii, width)))
        zscii += width + skip
      }
    })
    wrap('_print', (orig, text: string) => {
      if (!vm.io.streams[3].length) {
        if (vm.io.currentwin && vm.upperwin) s.put(text)
        else if (!vm.io.currentwin && s.font3)
          // Graphics characters in running text (the arrows in "use the ↑ and ↓ keys").
          text = Array.from(text, ch => FONT3_UNICODE[ch.charCodeAt(0)] || ch).join('')
        if (!(vm.io.currentwin && vm.upperwin) && !vm.io.currentwin && vm.io.streams[1] && !this.settling)
          this.hooks.lower?.(text.replace(/\r/g, '\n'), { bold: !!vm.io.bold, italic: !!vm.io.italic, rev: !!vm.io.reverse, fg: s.fg, bg: s.bg })
      }
      orig(text)
    })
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

  /**
   * Run `command` on a throwaway copy of the machine and return what it printed. The real
   * game is untouched: no move is spent and nothing in its memory changes.
   */
  static peek(bytes: Uint8Array, snap: Snapshot, command: string, opts: StoryOptions = {}): { paras: Para[]; z: ZMem; screen: Screen } | null {
    const out: Para[] = []
    let turns = 0
    let result: { paras: Para[]; z: ZMem; screen: Screen } | null = null
    const shadow: Story = new Story(bytes, {
      text: (_w, p) => { out.push(...p) },
      error: () => { /* a failed peek is just no answer */ },
      turn: (_req, z) => {
        turns++
        if (turns === 1) return
        if (turns === 2) result = { paras: out.slice(), z, screen: shadow.screen }
      },
    }, { ...opts, snapshot: snap, ephemeral: true })
    if (shadow.ote.waiting?.type !== 'line') return null
    shadow.send(command)
    return result
  }
}
