import { useEffect, useRef, useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import { Icon } from './Icon.tsx'

const DIR_WORD: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast',
  nw: 'northwest', se: 'southeast', sw: 'southwest', u: 'up', d: 'down', in: 'in', out: 'out', land: 'land' }

export function CommandBar({ ctl }: { ctl: GameController }) {
  const [value, setValue] = useState('')
  const [hist, setHist] = useState(-1)
  const input = useRef<HTMLInputElement>(null)
  const waiting = ctl.waiting.value
  const s = ctl.state.value

  useEffect(() => { if (waiting) input.current?.focus() }, [waiting])

  // A game waiting for a single key: any key goes straight through.
  useEffect(() => {
    if (waiting?.type !== 'char') return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return
      const map: Record<string, string> = { Enter: 'return', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'escape', Backspace: 'delete' }
      const k = map[e.key] || (e.key.length === 1 ? e.key : null)
      if (k) { e.preventDefault(); ctl.key(k) }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [waiting])

  const send = (cmd: string) => { ctl.submit(cmd); setValue(''); setHist(-1) }
  const onKeyDown = (e: KeyboardEvent) => {
    const h = ctl.history
    if (e.key === 'ArrowUp' && h.length) {
      e.preventDefault(); const i = hist < 0 ? h.length - 1 : Math.max(0, hist - 1); setHist(i); setValue(h[i])
    } else if (e.key === 'ArrowDown' && hist >= 0) {
      e.preventDefault(); const i = hist + 1; if (i >= h.length) { setHist(-1); setValue('') } else { setHist(i); setValue(h[i]) }
    }
  }

  // Suggestions from memory: the exits you can see, plus the staples.
  const ORDER = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw', 'u', 'd', 'in', 'out', 'land']
  const exits = (s?.exits || []).filter(e => e.to && (e.passable || e.kind === 'door'))
    .sort((a, b) => ORDER.indexOf(a.dir) - ORDER.indexOf(b.dir))
  const chips = [...exits.map(e => DIR_WORD[e.dir] || e.dir), 'look', 'inventory']

  if (waiting?.type === 'char') {
    return <div class="cmdbar cmdbar-key"><button class="key-prompt" onClick={() => ctl.key('return')}>Press any key to continue</button></div>
  }
  return (
    <div class="cmdbar">
      <div class="chips">
        {chips.map(c => <button class="chip" key={c} disabled={!waiting} onClick={() => send(c)}>{c}</button>)}
      </div>
      <form class="cmd-form" onSubmit={e => { e.preventDefault(); send(value) }}>
        <span class="cmd-prompt">›</span>
        <input ref={input} class="cmd-input" value={value} disabled={!waiting} autocomplete="off" autocapitalize="off"
          spellcheck={false} placeholder="What do you do?" aria-label="Command"
          onInput={e => setValue((e.target as HTMLInputElement).value)} onKeyDown={onKeyDown} />
        <button class="cmd-send" type="submit" disabled={!waiting} title="Send (Enter)"><Icon name="enter" /></button>
      </form>
    </div>
  )
}
