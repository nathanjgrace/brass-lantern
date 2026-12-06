// The game exactly as it drew itself: its own upper window (status line, boxes, menus, its
// own map) above its scrolling text, in the look of a chosen machine. Also used inside the
// modern interface whenever the game takes over the whole screen (title pages, set-up menus).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { GameController, RawLine } from './controller.ts'
import type { Cell } from '../engine/screen.ts'
import type { System } from './systems.ts'
import { settings } from './store.ts'

import { FONT3_UNICODE as F3 } from '../engine/screen.ts'

const glyphCache = new Map<string, string>()
function glyphUrl(rows: number[]): string {
  const key = rows.join(',')
  let url = glyphCache.get(key)
  if (!url) {
    const c = document.createElement('canvas')
    c.width = 8; c.height = 8
    const g = c.getContext('2d')!
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (rows[y] & (0x80 >> x)) g.fillRect(x, y, 1, 1)
    url = c.toDataURL()
    glyphCache.set(key, url)
  }
  return url
}

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')

function Row({ cells, width, font3, mono }: { cells: Cell[]; width: number; font3: Record<string, number[]> | null; mono: boolean }) {
  const out: any[] = []
  let run = '', key = ''
  let style: any = {}
  let runCls: string | undefined
  const flush = () => { if (run) out.push(<span class={runCls} style={style}>{run}</span>); run = '' }
  for (let c = 0; c < width; c++) {
    const cell = cells[c] || { ch: ' ' }
    const fg = !mono && cell.fg !== undefined ? hex(cell.fg) : undefined
    const bg = !mono && cell.bg !== undefined ? hex(cell.bg) : undefined
    const k = `${cell.rev ? 'r' : ''}${cell.bold ? 'b' : ''}|${fg}|${bg}`
    const cls = `${cell.rev ? 'rv' : ''}${cell.bold ? ' bd' : ''}` || undefined
    const st: any = {}
    if (cell.rev) { if (fg) st.background = fg; if (bg) st.color = bg } else { if (fg) st.color = fg; if (bg) st.background = bg }
    if (cell.f3) {
      flush()
      const bits = font3?.[cell.ch.charCodeAt(0)]
      if (bits) {
        // The glyph is a mask filled with the foreground; its cell shows the background behind it.
        const ink = cell.rev ? (bg || 'var(--c-bg)') : (fg || 'currentColor')
        const paper = cell.rev ? (fg || 'var(--c-fg)') : bg
        out.push(<span class="gcell" style={paper ? { background: paper } : undefined}><i class="g" style={{ background: ink, '--g': `url(${glyphUrl(bits)})` }} /></span>)
      }
      else out.push(<span class={cell.rev ? 'rv' : undefined} style={st}>{F3[cell.ch.charCodeAt(0)] || '·'}</span>)
      key = ''
      continue
    }
    if (k !== key) { flush(); key = k; style = st; runCls = cls }
    run += cell.ch
  }
  flush()
  return <div class="c-row">{out}</div>
}

export function ClassicScreen({ ctl, system, inline }: { ctl: GameController; system: System; inline?: boolean }) {
  ctl.screenTick.value
  const entries = ctl.entries.value
  const waiting = ctl.waiting.value
  const s = ctl.state.value
  const screen = ctl.story?.screen
  const v3 = ctl.story?.vm.version <= 3
  const box = useRef<HTMLDivElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(16)
  const draft = ctl.draft.value

  // The game laid its upper window out for a fixed width; only v3 games reflow to the machine's.
  const cols = v3 ? system.cols : (screen?.width || 80)
  const rows = inline ? 26 : 25

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => {
      const p = probe.current
      const ratio = p ? p.getBoundingClientRect().width / 100 / 10 : system.aspect
      const chromeH = system.chrome === 'mac' || system.chrome === 'gem' || system.chrome === 'amiga' ? 36 : system.chrome === 'crt' ? 44 : 0
      const chromeW = system.chrome === 'crt' ? 52 : system.chrome === 'plain' || inline ? 0 : 16
      const w = el.clientWidth - chromeW, h = el.clientHeight - chromeH
      const byW = w / (cols * (ratio || system.aspect))
      const byH = h / (rows * system.line)
      let size = Math.max(7, Math.min(inline ? 18 : 44, Math.floor(Math.min(byW, byH) * 10) / 10))
      // A bitmap face stays sharp only where each of its dots covers a whole number of screen pixels.
      if (system.pixel && !inline) { const step = system.pixel / (window.devicePixelRatio || 1); size = Math.max(step, Math.floor(Math.min(byW, byH, 64) / step) * step) }
      setSize(size)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    document.fonts?.ready.then(fit)
    return () => ro.disconnect()
  }, [system.id, cols, rows, inline])

  useEffect(() => { scroller.current?.scrollTo({ top: 1e9 }) }, [entries.length, waiting])
  useEffect(() => { if (waiting?.type === 'line') input.current?.focus() }, [waiting])

  // Only what has been printed since the game last cleared its window.
  const lines = useMemo(() => {
    let from = 0
    entries.forEach((e, i) => { if (e.pageBreak) from = i })
    const out: { text: RawLine; cmd?: string; cmdFg?: number }[] = []
    let prompt = '>', inputFg: number | undefined
    for (let i = from; i < entries.length; i++) {
      const e = entries[i]
      if (e.command !== undefined && i > from) out.push({ text: prompt, cmd: e.command, cmdFg: inputFg })
      for (const t of e.raw) out.push({ text: t })
      if (e.note) out.push({ text: `[${e.note}]` })
      if (e.raw.length || e.note) out.push({ text: '' })
      prompt = e.prompt || '>'
      inputFg = e.inputFg
    }
    return { out, prompt, inputFg }
  }, [entries])

  const mono = !!system.mono || !!inline
  const pageBg = !mono && screen?.pageBg !== undefined ? hex(screen.pageBg) : system.bg
  const pageFg = !mono && screen?.pageFg !== undefined ? hex(screen.pageFg) : system.fg
  const crt = settings.value.scanlines && !inline
  const title = ctl.pack.title

  const status = v3 && s ? (
    <div class="c-row c-status">
      <span>{' ' + s.roomName}</span>
      <span>{s.score !== undefined ? `Score: ${s.score}  Moves: ${s.moves ?? 0} ` : ''}</span>
    </div>
  ) : null

  const body = (
    <div class={`c-screen ${system.upper ? 'c-upper' : ''} ${crt ? 'c-crt' : ''}`}
      style={{ width: `${cols}ch`, fontSize: `${size}px`, lineHeight: system.line, fontFamily: system.font, background: pageBg, color: pageFg,
        '--c-bg': pageBg, '--c-fg': pageFg, '--c-bar-bg': system.barBg, '--c-bar-fg': system.barFg, '--c-glow': system.glow || 'transparent' }}>
      {status}
      {screen && screen.height > 0 && (
        <div class="c-upperwin">
          {Array.from({ length: screen.height }, (_, r) => <Row key={r} cells={screen.rows[r] || []} width={screen.width} font3={ctl.font3} mono={mono} />)}
        </div>
      )}
      <div class="c-lower" ref={scroller}>
        {lines.out.map((l, i) => (
          <div class="c-line" key={i}>
            {typeof l.text === 'string' ? l.text : l.text.map((r, k) => {
              const fg = !mono && r.fg !== undefined ? hex(r.fg) : undefined, bg = !mono && r.bg !== undefined ? hex(r.bg) : undefined
              const st: any = {}
              if (r.r) { st.background = fg || 'var(--c-fg)'; st.color = bg || 'var(--c-bg)' } else { if (fg) st.color = fg; if (bg && bg !== pageBg) st.background = bg }
              if (r.i) st.fontStyle = 'italic'
              return <span class={r.b ? 'bd' : undefined} style={st} key={k}>{r.t}</span>
            })}
            {l.cmd !== undefined && <span class="c-cmd" style={!mono && l.cmdFg !== undefined ? { color: hex(l.cmdFg) } : undefined}>{l.cmd}</span>}
            {!l.text.length && l.cmd === undefined ? '\u00a0' : ''}
          </div>
        ))}
        {waiting?.type === 'line' && (
          <div class="c-line c-inputline">
            <span>{lines.prompt}</span>
            <input ref={input} class="c-input" style={!mono && lines.inputFg !== undefined ? { color: hex(lines.inputFg) } : undefined} value={draft} autocomplete="off" autocapitalize="off" spellcheck={false} aria-label="Command"
              onInput={e => { ctl.draft.value = (e.target as HTMLInputElement).value }}
              onKeyDown={e => {
                if (e.key === 'Enter') { e.preventDefault(); const v = ctl.draft.value; ctl.draft.value = ''; ctl.submit(v) }
                else if (e.key === 'ArrowUp' && ctl.history.length) { e.preventDefault(); ctl.draft.value = ctl.history[ctl.history.length - 1] }
              }} />
          </div>
        )}
        {waiting?.type === 'char' && <div class="c-line"><span>{lines.prompt !== '>' ? lines.prompt : ''}</span><span class="c-cursor" /></div>}
      </div>
      {crt && <div class="c-scan" />}
    </div>
  )

  return (
    <div class={`classic chrome-${system.chrome} ${inline ? 'classic-inline' : ''}`} style={{ '--surround': system.surround }}>
      <span ref={probe} class="c-probe" style={{ fontFamily: system.font }}>MMMMMMMMMM</span>
      <div class="c-frame" ref={box}>
        <div class="c-window">
          {system.chrome === 'mac' && <div class="c-titlebar mac"><i /><b>{title}</b></div>}
          {system.chrome === 'gem' && <div class="c-titlebar gem"><i>×</i><b>{title.toUpperCase()}</b><i>◆</i></div>}
          {system.chrome === 'amiga' && <div class="c-titlebar amiga"><b>{title}</b><i /><i /></div>}
          {body}
        </div>
      </div>
    </div>
  )
}
