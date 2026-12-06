import type { GameController } from './controller.ts'
import type { Overlay } from './GameShell.tsx'
import { Icon } from './Icon.tsx'

export function TopBar({ ctl, overlay, toggle }: { ctl: GameController; overlay: Overlay; toggle: (o: Overlay) => void }) {
  const s = ctl.state.value
  const pack = ctl.pack
  const delta = ctl.lastScoreDelta.value
  const playing = ctl.phase.value === 'play'
  const open = playing ? ctl.hintQuestions().filter(h => h.active && !h.done).length : 0
  return (
    <header class="bar">
      <div class="brand">
        <span class="brand-title">{pack.title}</span>
        {pack.subtitle && <span class="brand-sub">{pack.subtitle}</span>}
      </div>
      <div class="meters">
        {playing && s?.meters.filter(m => !m.carried).map(m => (
          <div class="meter" key={m.label}>
            <span class="meter-label">{m.label}</span>
            <span class="meter-value">{m.value}{m.max ? <small>/{m.max}</small> : null}</span>
            {m.label === 'Score' && delta && <span key={delta.key} class={`meter-delta ${delta.n < 0 ? 'neg' : ''}`}>{delta.n > 0 ? '+' : ''}{delta.n}</span>}
          </div>
        ))}
      </div>
      <nav class="bar-actions">
        {playing && (pack.hints?.sections.length || 0) > 0 && (
          <button class={`btn ${overlay === 'hints' ? 'on' : ''}`} onClick={() => toggle('hints')} title="Hints (Alt+H)">
            <Icon name="hint" /> Hints {open > 0 && <span class="badge">{open}</span>}
          </button>
        )}
        <button class={`btn ${overlay === 'menu' ? 'on' : ''}`} onClick={() => toggle('menu')} title="Menu"><Icon name="menu" /> Menu</button>
      </nav>
    </header>
  )
}
