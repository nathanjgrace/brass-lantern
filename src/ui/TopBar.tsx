import type { GameController } from './controller.ts'
import type { Overlay } from './GameScreen.tsx'
import { Icon } from './Icon.tsx'

export function TopBar({ ctl, overlay, toggle }: { ctl: GameController; overlay: Overlay; toggle: (o: Overlay) => void }) {
  const s = ctl.state.value
  const pack = ctl.pack
  const delta = ctl.lastScoreDelta.value
  const invCount = s ? s.inventory.length : 0
  const region = s?.roomInfo?.region ? pack.regions?.[s.roomInfo.region] : undefined
  const hintCount = s ? ctl.hintQuestions().filter(h => h.active && !h.done).length : 0
  return (
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark">◆</span>
        <span class="brand-title">{pack.title}</span>
        {pack.subtitle && <span class="brand-sub">{pack.subtitle}</span>}
      </div>
      <div class="where">
        {s && <>
          <span class="where-room">{s.roomInfo?.title || s.roomName}</span>
          {region && <span class="where-region" style={{ '--tint': region.tint }}>{region.name}</span>}
        </>}
      </div>
      <div class="meters">
        {s?.score !== undefined && (
          <div class="meter">
            <span class="meter-label">Score</span>
            <span class="meter-value">{s.score}{pack.memory.maxScore ? <small>/{pack.memory.maxScore}</small> : null}</span>
            {delta && <span key={delta.key} class={`meter-delta ${delta.n < 0 ? 'neg' : ''}`}>{delta.n > 0 ? '+' : ''}{delta.n}</span>}
          </div>
        )}
        {s?.moves !== undefined && (
          <div class="meter"><span class="meter-label">Moves</span><span class="meter-value">{s.moves}</span></div>
        )}
      </div>
      <nav class="actions">
        <button class={`btn ${overlay === 'inventory' ? 'on' : ''}`} onClick={() => toggle('inventory')} title="Inventory (Alt+I)">
          <Icon name="pack" /> Inventory {invCount > 0 && <span class="badge">{invCount}</span>}
        </button>
        <button class={`btn ${overlay === 'hints' ? 'on' : ''}`} onClick={() => toggle('hints')} title="Hints (Alt+H)">
          <Icon name="hint" /> Hints {hintCount > 0 && <span class="badge badge-soft">{hintCount}</span>}
        </button>
        <button class="btn btn-icon" title="Menu"><Icon name="menu" /></button>
      </nav>
    </header>
  )
}
