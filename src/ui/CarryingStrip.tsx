import type { GameController } from './controller.ts'
import { ArtTile, look } from './Art.tsx'

/** A glanceable row of what you carry; the full inventory opens from here. */
export function CarryingStrip({ ctl, onOpen }: { ctl: GameController; onOpen: () => void }) {
  const inv = ctl.state.value?.inventory || []
  return (
    <section class="carrying">
      <header class="panel-head">
        <h3 class="panel-label">Carrying</h3>
        <button class="link" onClick={onOpen}>Open inventory</button>
      </header>
      {inv.length === 0
        ? <p class="carrying-empty">Empty-handed.</p>
        : <ul class="carrying-row">
            {inv.map(t => {
              const l = look(ctl, t.info, t.name)
              return <li key={t.obj} title={l.title}><button class="carry-btn" onClick={onOpen}><ArtTile src={l.art} name={l.title} kind={t.kind} size="sm" /></button></li>
            })}
          </ul>}
    </section>
  )
}
