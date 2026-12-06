// Screen: a faithful model of the Z-machine's upper window (status line, Beyond Zork's
// boxes, menus). Glk carries no reverse video, colour or font-3 information, so the Story
// taps the interpreter's own screen calls and records every cell here. The classic display
// draws this grid; the modern display reads regions of it (the description box).

export type Cell = {
  ch: string
  rev?: boolean
  bold?: boolean
  /** Printed while font 3 (character graphics) was selected: `ch` is a glyph code, not a letter. */
  f3?: boolean
  /** 0xRRGGBB, or undefined for the default colour. */
  fg?: number
  bg?: number
}

const BLANK: Cell = { ch: ' ' }

/** Font 3 (character graphics) as the nearest Unicode shapes, for text outside the cell grid. */
export const FONT3_UNICODE: Record<number, string> = { 33: '←', 34: '→', 35: '╱', 36: '╲', 38: '▁', 39: '▔', 40: '▏', 41: '▕', 42: '┴', 43: '┬', 44: '├', 45: '┤',
  46: '└', 47: '┌', 48: '┐', 49: '┘', 54: '█', 55: '▀', 56: '▄', 57: '▌', 58: '▐', 92: '↑', 93: '↓', 94: '↕' }

export class Screen {
  width = 80
  /** Rows the game has split off for the upper window. */
  height = 0
  rows: Cell[][] = []
  row = 0
  col = 0
  // Current attributes, set by the tap.
  rev = false
  bold = false
  font3 = false
  fg: number | undefined
  bg: number | undefined
  /** Colours in force when the game last cleared the page: the lower window's own colours. */
  pageFg: number | undefined
  pageBg: number | undefined
  /** Bumped on every change so views can tell when to redraw. */
  version = 0

  private ensure(r: number) {
    while (this.rows.length <= r) this.rows.push([])
    const line = this.rows[r]
    while (line.length < this.width) line.push(BLANK)
    return line
  }

  resize(width: number) { this.width = width; this.version++ }

  split(lines: number, clearNew: boolean) {
    const old = this.height
    this.height = lines
    if (clearNew) for (let r = old; r < lines; r++) this.rows[r] = []
    if (this.row >= lines) { this.row = 0; this.col = 0 }
    this.version++
  }

  clear() { this.rows = []; this.row = 0; this.col = 0; this.version++ }

  moveTo(row: number, col: number) { this.row = row; this.col = col }

  put(text: string) {
    for (const ch of text) {
      if (this.row >= this.height) break
      if (ch === '\n' || ch === '\r') { this.row++; this.col = 0; continue }
      const line = this.ensure(this.row)
      if (this.col < this.width) {
        const cell: Cell = { ch }
        if (this.rev) cell.rev = true
        if (this.bold) cell.bold = true
        if (this.font3 && ch !== ' ') cell.f3 = true
        if (this.fg !== undefined) cell.fg = this.fg
        if (this.bg !== undefined) cell.bg = this.bg
        line[this.col] = cell
      }
      if (++this.col >= this.width) { this.col = 0; this.row++ }
    }
    this.version++
  }

  /** Plain text of one row (font-3 glyphs become spaces unless `keepGraphics`). */
  text(r: number, keepGraphics = false): string {
    const line = this.rows[r] || []
    let s = ''
    for (let c = 0; c < this.width; c++) {
      const cell = line[c] || BLANK
      s += cell.f3 && !keepGraphics ? ' ' : cell.ch
    }
    return s
  }

  cell(r: number, c: number): Cell { return (this.rows[r] && this.rows[r][c]) || BLANK }

  toJSON() {
    return { width: this.width, height: this.height, rows: this.rows.slice(0, this.height), row: this.row, col: this.col,
      rev: this.rev, bold: this.bold, font3: this.font3, fg: this.fg, bg: this.bg, pageFg: this.pageFg, pageBg: this.pageBg }
  }
  load(j: any) {
    if (!j) return
    Object.assign(this, { width: j.width, height: j.height, rows: (j.rows || []).map((r: Cell[]) => (r || []).map(c => c || BLANK)),
      row: j.row, col: j.col, rev: !!j.rev, bold: !!j.bold, font3: !!j.font3, fg: j.fg ?? undefined, bg: j.bg ?? undefined,
      pageFg: j.pageFg ?? undefined, pageBg: j.pageBg ?? undefined })
    this.version++
  }
}

/**
 * Find a text box drawn with font-3 borders (Beyond Zork's description window) and return
 * its contents as paragraphs. Lines inside the box are hard-wrapped by the game; a line
 * that starts with extra indentation begins a new paragraph.
 */
export function readBox(s: Screen): string[] | null {
  // Top border: the first row whose graphics run is long; bottom border: the next such row.
  const isBorder = (r: number) => {
    let n = 0
    for (let c = 0; c < s.width; c++) if (s.cell(r, c).f3) n++
    return n > s.width / 3
  }
  let top = -1, bottom = -1
  for (let r = 0; r < s.height; r++) {
    if (!isBorder(r)) continue
    if (top < 0) top = r
    else { bottom = r; break }
  }
  if (top < 0 || bottom < 0 || bottom - top < 2) return null
  // The box's right edge is where the top border ends. Rows are: left border, text, right border.
  let rightCol = -1
  for (let c = 0; c < s.width; c++) if (s.cell(top, c).f3) rightCol = c; else if (rightCol >= 0) break
  const lines: string[] = []
  for (let r = top + 1; r < bottom; r++) {
    const left = s.cell(r, 0).f3 ? 0 : -1
    let t = '', graphics = false
    for (let c = left + 1; c < rightCol; c++) { if (s.cell(r, c).f3) graphics = true; t += s.cell(r, c).f3 ? ' ' : s.cell(r, c).ch }
    // A row with graphics inside the box is a gauge (a monster's endurance bar), not prose.
    lines.push(graphics ? '' : t.replace(/\s+$/, ''))
  }
  const paras: string[] = []
  for (const line of lines) {
    if (!line.trim()) continue
    // Continuation lines start at the margin; paragraph starts are indented.
    if (/^\s/.test(line) || !paras.length) paras.push(line.trim())
    else paras[paras.length - 1] += ' ' + line.trim()
  }
  return paras
}
