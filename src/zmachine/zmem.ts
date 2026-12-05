// zmem.ts: read Z-machine state (objects, properties, attributes, globals, text) straight
// from interpreter memory. Version 3 and versions 4-8 layouts. Ported and generalised from
// if-solver speedrun/zstate.py.
//
// `mem` is any byte view of the whole story as the interpreter currently holds it: ZVM's
// vm.m (a DataView over dynamic + static memory) in the browser, or a Uint8Array of the
// story file for offline tools.

export type Bytes = { getUint8(a: number): number } | Uint8Array

const A0 = 'abcdefghijklmnopqrstuvwxyz'
const A1 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const A2 = ' \n0123456789.,!?_#\'"/\\-:()'

export class ZMem {
  readonly version: number
  readonly release: number
  readonly serial: string
  readonly objTable: number
  readonly globalsAddr: number
  readonly staticBase: number
  readonly abbrevAddr: number
  readonly v3: boolean
  private alphabets: string[]
  private nameCache = new Map<number, string>()
  private mem: Bytes

  constructor(mem: Bytes) {
    this.mem = mem
    this.version = this.b(0)
    this.v3 = this.version <= 3
    this.release = this.w(2)
    this.serial = String.fromCharCode(...[0, 1, 2, 3, 4, 5].map(i => this.b(0x12 + i)))
    this.objTable = this.w(0x0a)
    this.globalsAddr = this.w(0x0c)
    this.staticBase = this.w(0x0e)
    this.abbrevAddr = this.w(0x18)
    this.alphabets = [A0, A1, A2]
    const custom = this.version >= 5 ? this.w(0x34) : 0
    if (custom) {
      this.alphabets = [0, 1, 2].map(r =>
        Array.from({ length: 26 }, (_, i) => String.fromCharCode(this.b(custom + 26 * r + i))).join(''))
      this.alphabets[2] = ' \n' + this.alphabets[2].slice(2)
    }
  }

  /** Swap in a fresh view (ZVM replaces vm.m on restore/restart). */
  rebind(mem: Bytes) { this.mem = mem; this.nameCache.clear() }

  b(a: number): number {
    const m = this.mem as any
    return m instanceof Uint8Array ? m[a] : m.getUint8(a)
  }
  w(a: number): number { return (this.b(a) << 8) | this.b(a + 1) }

  // ---- text -------------------------------------------------------------
  ztext(addr: number, maxWords = 256, depth = 0): string {
    const zc: number[] = []
    for (let i = 0; i < maxWords; i++) {
      const word = this.w(addr + 2 * i)
      zc.push((word >> 10) & 31, (word >> 5) & 31, word & 31)
      if (word & 0x8000) break
    }
    let out = '', alpha = 0, i = 0
    while (i < zc.length) {
      const c = zc[i++]
      if (c === 0) { out += ' '; alpha = 0; continue }
      if (c >= 1 && c <= 3) {
        if (i < zc.length && depth === 0) {
          const entry = this.abbrevAddr + 2 * (32 * (c - 1) + zc[i])
          out += this.ztext(2 * this.w(entry), 256, 1)
        }
        i++; alpha = 0; continue
      }
      if (c === 4) { alpha = 1; continue }
      if (c === 5) { alpha = 2; continue }
      if (alpha === 2 && c === 6 && i + 1 < zc.length) {
        out += String.fromCharCode((zc[i] << 5) | zc[i + 1]); i += 2; alpha = 0; continue
      }
      out += this.alphabets[alpha][c - 6]
      alpha = 0
    }
    return out
  }

  unpackString(packed: number): number {
    if (this.version <= 3) return 2 * packed
    if (this.version <= 5) return 4 * packed
    return 8 * packed
  }

  // ---- objects ----------------------------------------------------------
  private entry(n: number): number {
    return this.v3 ? this.objTable + 31 * 2 + (n - 1) * 9 : this.objTable + 63 * 2 + (n - 1) * 14
  }
  parent(n: number): number { const e = this.entry(n); return this.v3 ? this.b(e + 4) : this.w(e + 6) }
  sibling(n: number): number { const e = this.entry(n); return this.v3 ? this.b(e + 5) : this.w(e + 8) }
  child(n: number): number { const e = this.entry(n); return this.v3 ? this.b(e + 6) : this.w(e + 10) }
  private propTable(n: number): number { const e = this.entry(n); return this.v3 ? this.w(e + 7) : this.w(e + 12) }

  attr(n: number, a: number): boolean {
    return (this.b(this.entry(n) + (a >> 3)) & (0x80 >> (a & 7))) !== 0
  }
  attrs(n: number): number[] {
    const out: number[] = []
    for (let a = 0; a < (this.v3 ? 32 : 48); a++) if (this.attr(n, a)) out.push(a)
    return out
  }

  name(n: number): string {
    if (!n) return ''
    let s = this.nameCache.get(n)
    if (s === undefined) {
      const p = this.propTable(n)
      s = this.b(p) ? this.ztext(p + 1, this.b(p)) : ''
      this.nameCache.set(n, s)
    }
    return s
  }

  objectCount(): number {
    // The first property table follows the last object entry.
    let first = 0xffff
    for (let n = 1; n < 255; n++) {
      const e = this.entry(n)
      if (e >= first) break
      first = Math.min(first, this.propTable(n))
    }
    return Math.floor((first - this.entry(1)) / (this.v3 ? 9 : 14))
  }

  children(n: number): number[] {
    const out: number[] = []
    for (let c = this.child(n); c && out.length < 255; c = this.sibling(c)) out.push(c)
    return out
  }

  /** Is `obj` inside `container` at any depth? */
  within(obj: number, container: number): boolean {
    for (let o = this.parent(obj), i = 0; o && i < 32; o = this.parent(o), i++) if (o === container) return true
    return false
  }

  // ---- properties -------------------------------------------------------
  /** Map of property number -> [address of data, length]. */
  propList(n: number): Map<number, [number, number]> {
    let p = this.propTable(n)
    p += 1 + 2 * this.b(p)
    const out = new Map<number, [number, number]>()
    for (let guard = 0; guard < 64; guard++) {
      const sb = this.b(p)
      if (sb === 0) break
      let num: number, len: number
      if (this.v3) { num = sb & 31; len = (sb >> 5) + 1; p += 1 }
      else if (sb & 0x80) { num = sb & 63; len = (this.b(p + 1) & 63) || 64; p += 2 }
      else { num = sb & 63; len = sb & 0x40 ? 2 : 1; p += 1 }
      out.set(num, [p, len])
      p += len
    }
    return out
  }
  propBytes(n: number, prop: number): number[] | null {
    const e = this.propList(n).get(prop)
    if (!e) return null
    return Array.from({ length: e[1] }, (_, i) => this.b(e[0] + i))
  }
  /** Property as a number (1 or 2 bytes), or the default if absent. */
  prop(n: number, prop: number): number {
    const e = this.propList(n).get(prop)
    if (!e) return this.w(this.objTable + 2 * (prop - 1))
    return e[1] === 1 ? this.b(e[0]) : this.w(e[0])
  }

  // ---- globals ----------------------------------------------------------
  glob(i: number): number { return this.w(this.globalsAddr + 2 * i) }
  signedGlob(i: number): number { const v = this.glob(i); return v & 0x8000 ? v - 0x10000 : v }
}
