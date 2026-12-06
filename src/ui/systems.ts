// The machines the classic display can imitate. Each is a palette, a typeface, a column
// count and a little window dressing. `interpreter` is the Z-machine interpreter number the
// game is told at start-up; some games (Beyond Zork) change their own behaviour to match.
export type System = {
  id: string
  name: string
  year: number
  note: string
  interpreter: number
  cols: number
  font: string
  /** Width of one character as a fraction of the font size, and line height. */
  aspect: number
  line: number
  bg: string
  fg: string
  /** Status line colours (the reverse-video bar). */
  barBg: string
  barFg: string
  /** Colour around the screen (a monitor bezel, the C64 border, a desktop). */
  surround: string
  chrome: 'crt' | 'border' | 'mac' | 'gem' | 'amiga' | 'plain'
  glow?: string
  upper?: boolean
  /** One-colour display: colours the game asks for are ignored. */
  mono?: boolean
  /** How close the typeface is to the real machine's. */
  fidelity: 'exact' | 'close' | 'stand-in'
  /** The typeface is a bitmap drawn for this many pixels of height: sizes snap so every dot lands on whole screen pixels. */
  pixel?: number
}

export const SYSTEMS: System[] = [
  { id: 'pdp10', name: 'DEC PDP-10 terminal', year: 1977, note: 'Where Zork began: a mainframe, reached from a VT100.',
    interpreter: 1, cols: 80, font: "'VT323', monospace", aspect: 0.4, line: 1.0, bg: '#0b0f0c', fg: '#d5e6d6',
    barBg: '#d5e6d6', barFg: '#0b0f0c', surround: '#1b1a17', chrome: 'crt', glow: 'rgba(200,255,210,.35)', mono: true, fidelity: 'close' },
  { id: 'trs80', name: 'TRS-80 Model III', year: 1980, note: 'The first home computer Zork I shipped on.',
    interpreter: 6, cols: 64, font: "'VT323', monospace", aspect: 0.4, line: 1.0, bg: '#0a0c0e', fg: '#dfe9f2',
    barBg: '#dfe9f2', barFg: '#0a0c0e', surround: '#b9bcc0', chrome: 'crt', glow: 'rgba(220,235,255,.3)', upper: true, mono: true, fidelity: 'stand-in' },
  { id: 'apple2', name: 'Apple II', year: 1980, note: 'Forty columns of green phosphor.',
    interpreter: 2, cols: 40, font: "'PrintChar21', 'VT323', monospace", aspect: 1.0, line: 1.0, bg: '#06120a', fg: '#41ff7a',
    barBg: '#41ff7a', barFg: '#06120a', surround: '#cfc8b4', chrome: 'crt', glow: 'rgba(65,255,122,.45)', mono: true, fidelity: 'exact' },
  { id: 'atari800', name: 'Atari 800', year: 1981, note: 'Pale blue on blue, forty columns.',
    interpreter: 6, cols: 40, font: "'PetMe64', monospace", aspect: 1.0, line: 1.0, pixel: 8, bg: '#1f4f85', fg: '#a8d4ff',
    barBg: '#a8d4ff', barFg: '#1f4f85', surround: '#0d0f12', chrome: 'border', fidelity: 'stand-in' },
  { id: 'c64', name: 'Commodore 64', year: 1982, note: 'The best-selling home computer, and plenty of Zork with it.',
    interpreter: 8, cols: 40, font: "'PetMe64', monospace", aspect: 1.0, line: 1.0, pixel: 8, bg: '#40318d', fg: '#a59ef5',
    barBg: '#a59ef5', barFg: '#40318d', surround: '#7869c4', chrome: 'border', fidelity: 'exact' },
  { id: 'ibmpc', name: 'IBM PC', year: 1982, note: 'Grey on black in eighty columns.',
    interpreter: 6, cols: 80, font: "'IBM VGA', monospace", aspect: 0.5, line: 1.0, pixel: 16, bg: '#000000', fg: '#aaaaaa',
    barBg: '#aaaaaa', barFg: '#000000', surround: '#2a2a2a', chrome: 'crt', fidelity: 'exact' },
  { id: 'mac', name: 'Macintosh', year: 1984, note: 'Black on white, in a window.',
    interpreter: 3, cols: 80, font: "'IBM Plex Mono', 'Monaco', monospace", aspect: 0.6, line: 1.28, bg: '#ffffff', fg: '#000000',
    barBg: '#000000', barFg: '#ffffff', surround: '#8f8f8f', chrome: 'mac', mono: true, fidelity: 'stand-in' },
  { id: 'atarist', name: 'Atari ST', year: 1985, note: 'High-resolution monochrome under GEM.',
    interpreter: 5, cols: 80, font: "'IBM VGA', monospace", aspect: 0.5, line: 1.0, pixel: 16, bg: '#ffffff', fg: '#000000',
    barBg: '#000000', barFg: '#ffffff', surround: '#3fa33f', chrome: 'gem', mono: true, fidelity: 'close' },
  { id: 'amiga', name: 'Amiga', year: 1986, note: 'Workbench blue and the Amiga 500\'s own Topaz. Beyond Zork looked its best here.',
    interpreter: 4, cols: 80, font: "'Topaz', 'IBM VGA', monospace", aspect: 0.5, line: 1.0, bg: '#0055aa', fg: '#ffffff', pixel: 16,
    barBg: '#ffffff', barFg: '#0055aa', surround: '#0055aa', chrome: 'amiga', fidelity: 'exact' },
  { id: 'unix', name: 'Unix terminal', year: 1995, note: 'Frotz in an xterm: how most people have played since.',
    interpreter: 6, cols: 80, font: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace", aspect: 0.6, line: 1.3, bg: '#101010', fg: '#d8d8d8',
    barBg: '#d8d8d8', barFg: '#101010', surround: '#101010', chrome: 'plain', mono: true, fidelity: 'exact' },
]

/** The look used when the modern interface has to show the game's own screen (title pages, menus). */
export const INLINE: System = { id: 'inline', name: '', year: 0, note: '', interpreter: 4, cols: 80,
  font: "'IBM Plex Mono', ui-monospace, Menlo, monospace", aspect: 0.6, line: 1.3, bg: 'var(--panel)', fg: 'var(--text)',
  barBg: 'var(--text)', barFg: 'var(--panel)', surround: 'transparent', chrome: 'plain', mono: true, fidelity: 'exact' }

export const systemById = (id: string) => SYSTEMS.find(s => s.id === id) || SYSTEMS[SYSTEMS.length - 2]
