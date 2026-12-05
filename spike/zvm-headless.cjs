// Spike: run a story under ifvms ZVM with a headless GlkOte, type commands, and read
// Z-machine memory directly from vm.m after every turn.
//   node spike/zvm-headless.cjs private/stories/zork1.z3 "open mailbox" "take leaflet" ...
'use strict'
const fs = require('fs')
const ZVM = require('ifvms').ZVM
const Glk = require('glkote-term').Glk

// ifvms 1.1.6 bug: a line ended with plain Enter reaches handle_line_input with terminator
// 0 (glkapi's "no special terminator"), and ZVM stores that 0 as the READ result. Beyond Zork
// checks for 13/10 and so rejects every line. Map 0 and Glk keycodes to ZSCII.
const GLK_TO_ZSCII = { 0xfffffffa: 13, 0xfffffff8: 27, 0xfffffffc: 129, 0xfffffffb: 130,
  0xfffffffe: 131, 0xfffffffd: 132 }
const origLine = ZVM.prototype.handle_line_input
ZVM.prototype.handle_line_input = function (len, term) {
  return origLine.call(this, len, !term ? 13 : (GLK_TO_ZSCII[term] || term))
}

const METRICS = { width: 100, height: 40, buffercharheight: 1, buffercharwidth: 1, buffermarginx: 0,
  buffermarginy: 0, graphicsmarginx: 0, graphicsmarginy: 0, gridcharheight: 1, gridcharwidth: 1,
  gridmarginx: 0, gridmarginy: 0, inspacingx: 0, inspacingy: 0, outspacingx: 0, outspacingy: 0 }

// Glk content is a flat list of [style, text, style, text, ...] or {style, text} objects
function runs(content) {
  const out = []; const c = content || []
  for (let i = 0; i < c.length; i++) {
    if (typeof c[i] === 'object') out.push(c[i].text || '')
    else { out.push(c[i + 1] || ''); i++ }
  }
  return out.join('')
}

class HeadlessOte {
  constructor(commands, onTurn) {
    this.commands = commands.slice(); this.onTurn = onTurn
    this.gen = 0; this.windows = {}; this.out = []; this.grid = {}
  }
  getinterface() { return this.iface }
  getlibrary() { return null }
  init(iface) {
    this.iface = iface
    iface.accept({ type: 'init', gen: 0, support: ['timer', 'graphics', 'hyperlinks'],
      metrics: METRICS })
  }
  log(m) {} warning(m) { console.warn('warn', m) }
  error(m) { console.error('GLK ERROR', m); process.exit(1) }
  update(d) {
    this.gen = d.gen
    for (const w of d.windows || []) this.windows[w.id] = w
    for (const c of d.content || []) {
      const win = this.windows[c.id]
      if (c.text) for (const para of c.text) {               // buffer window
        if (!para.append) this.out.push('\n')
        this.out.push(runs(para.content))
      }
      if (c.lines) for (const l of c.lines) {                 // grid window (status line / BZ map)
        this.grid[l.line] = runs(l.content)
      }
    }
    const input = (d.input || [])[0]
    if (!input) return
    const text = this.out.join(''); this.out = []
    const reply = this.onTurn(text, this.grid, input)
    const cmd = reply !== undefined ? reply : this.commands.shift()
    if (cmd === undefined) { this.done = true; return }
    setImmediate(() => {
      const KEYS = { '<enter>': 'return', '<down>': 'down', '<up>': 'up', '<right>': 'right', '<left>': 'left', '<space>': ' ' }
      if (input.type === 'char') this.iface.accept({ type: 'char', gen: this.gen, window: input.id, value: KEYS[cmd] || cmd[0] || 'return' })
      else this.iface.accept({ type: 'line', gen: this.gen, window: input.id, value: cmd })
    })
  }
}

module.exports = { HeadlessOte, ZVM, Glk }

if (require.main === module) {
  const [story, ...cmds] = process.argv.slice(2)
  const vm = new ZVM()
  const ote = new HeadlessOte(cmds, (text, grid, input) => {
    process.stdout.write(text)
    process.stdout.write(`\n   [input ${input.type}; status: ${Object.values(grid).join(' | ').trim()}]\n> ${ ''}`)
    const m = vm.m
    process.stdout.write(`   [mem: version ${m.getUint8(0)}, G0 ${m.getUint16(m.getUint16(0x0C))}]\n`)
  })
  const opts = { vm, Glk, GlkOte: ote, Dialog: { streaming: false } }
  vm.prepare(fs.readFileSync(story), opts)
  Glk.init(opts)
}
