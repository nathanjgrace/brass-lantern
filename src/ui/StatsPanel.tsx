import type { GameController } from './controller.ts'

/** Player statistics read from memory (Beyond Zork's EN ST DX IQ CM LK AC XP). */
export function StatsPanel({ ctl }: { ctl: GameController }) {
  const stats = ctl.state.value?.stats || []
  if (!stats.length) return null
  return (
    <section class="statsheet">
      <header class="panel-head"><h3 class="panel-label">Character</h3></header>
      <div class="statsheet-grid">
        {stats.map(s => {
          const pct = s.max ? Math.max(0, Math.min(100, (100 * s.value) / s.max)) : undefined
          return (
            <div class="sheet-stat" key={s.id} title={s.label}>
              <div class="sheet-top"><span class="sheet-id">{s.label}</span><span class="sheet-val">{s.value}{s.max !== undefined && s.max !== s.value ? <small>/{s.max}</small> : null}</span></div>
              {pct !== undefined && <div class="stat-bar"><div class="stat-fill sheet-fill" style={{ width: `${pct}%` }} /></div>}
            </div>
          )
        })}
      </div>
    </section>
  )
}
