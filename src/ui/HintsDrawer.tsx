import { useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import { Icon } from './Icon.tsx'

export function HintsDrawer({ ctl, open, onClose }: { ctl: GameController; open: boolean; onClose: () => void }) {
  ctl.state.value                                       // re-render every turn
  ctl.revealed.value
  const qs = open ? ctl.hintQuestions() : []
  const live = qs.filter(h => !h.done), solved = qs.filter(h => h.done)
  const [openQ, setOpenQ] = useState<string | null>(null)
  const used = ctl.hintsUsed()

  const renderQ = (h: (typeof qs)[number]) => {
    const n = ctl.revealed.value[h.q.id] || 0
    const isOpen = openQ === h.q.id
    return (
      <li key={h.q.id} class={`hint-q ${h.done ? 'hint-done' : ''} ${isOpen ? 'hint-open' : ''}`}>
        <button class="hint-q-btn" onClick={() => setOpenQ(isOpen ? null : h.q.id)}>
          {h.done && <Icon name="check" />}<span>{h.q.q}</span><span class="hint-count">{n}/{h.q.clues.length}</span>
        </button>
        {isOpen && (
          <div class="hint-clues">
            {Array.from({ length: n }, (_, i) => <p class="hint-clue" key={i}><span class="hint-num">{i + 1}</span>{ctl.clue(h.q, i)}</p>)}
            {n < h.q.clues.length
              ? <button class="btn btn-reveal" onClick={() => ctl.reveal(h.q)}><Icon name="eye" /> {n === 0 ? 'Show the first hint' : 'Show a stronger hint'}</button>
              : <p class="muted small">That's every hint for this one.</p>}
          </div>
        )}
      </li>
    )
  }
  return (
    <aside class={`sheet ${open ? 'sheet-open' : ''}`} aria-hidden={!open}>
      <header class="sheet-head">
        <h2>Hints</h2>
        <button class="iconbtn" onClick={onClose} title="Close (Esc)"><Icon name="close" /></button>
      </header>
      <p class="sheet-note">Questions appear once their puzzle is in front of you. Each hint is a little stronger than the last, and each one you open is counted.</p>
      {live.length === 0 && <p class="empty">Nothing to ask about yet. Explore a little.</p>}
      <ul class="hint-list">{live.map(renderQ)}</ul>
      {solved.length > 0 && <>
        <h3 class="label hint-solved-label">Solved</h3>
        <ul class="hint-list">{solved.map(renderQ)}</ul>
      </>}
      <p class="tally">Hints used so far: <b>{used}</b></p>
    </aside>
  )
}
