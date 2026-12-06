import { useEffect, useRef, useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import { settings } from './store.ts'
import { Icon } from './Icon.tsx'

export function Prompt({ ctl }: { ctl: GameController }) {
  const [hist, setHist] = useState(-1)
  const [shownOn, setShownOn] = useState(-1)
  const input = useRef<HTMLInputElement>(null)
  const waiting = ctl.waiting.value
  const s = ctl.state.value
  const value = ctl.draft.value
  const over = ctl.phase.value === 'over'

  useEffect(() => { if (waiting) input.current?.focus() }, [waiting])
  useEffect(() => { input.current?.focus() }, [value])

  const send = (cmd: string) => { ctl.draft.value = ''; setHist(-1); ctl.submit(cmd) }
  const onKeyDown = (e: KeyboardEvent) => {
    const h = ctl.history
    if (e.key === 'ArrowUp' && h.length) {
      e.preventDefault(); const i = hist < 0 ? h.length - 1 : Math.max(0, hist - 1); setHist(i); ctl.draft.value = h[i]
    } else if (e.key === 'ArrowDown' && hist >= 0) {
      e.preventDefault(); const i = hist + 1
      if (i >= h.length) { setHist(-1); ctl.draft.value = '' } else { setHist(i); ctl.draft.value = h[i] }
    }
  }

  if (over) return <div class="prompt prompt-over">The story has ended. Use the menu to restart or load a saved game.</div>
  if (waiting?.type === 'char') {
    return <div class="prompt"><button class="key-prompt" onClick={() => ctl.key('return')}>Press any key to continue</button></div>
  }
  const assist = settings.value.suggestions && s
  const showing = assist && shownOn === s!.turn
  return (
    <div class="prompt"><div class="prompt-inner">
      <form class="prompt-form" onSubmit={e => { e.preventDefault(); send(value) }}>
        <span class="prompt-caret">›</span>
        <input ref={input} class="prompt-input" value={value} disabled={!waiting} autocomplete="off" autocapitalize="off"
          spellcheck={false} placeholder="What do you do?" aria-label="Command"
          onInput={e => { ctl.draft.value = (e.target as HTMLInputElement).value }} onKeyDown={onKeyDown} />
        <button class="prompt-send" type="submit" disabled={!waiting} title="Send (Enter)"><Icon name="enter" /></button>
      </form>
      {assist && !showing && (
        <button class="assist-open" onClick={() => setShownOn(s!.turn)}>Show things to try here <span>counts as a hint</span></button>
      )}
      {showing && (
        <div class="assist">
          {ctl.suggestions(true).map(g => (
            <div class="assist-group" key={g.group}>
              <h4>{g.group}</h4>
              <ul>{g.items.map(c => <li key={c}><button onClick={() => send(c)}>{c}</button></li>)}</ul>
            </div>
          ))}
        </div>
      )}
    </div></div>
  )
}
