import type { GameController } from './controller.ts'
import type { Thing } from '../pack/state.ts'
import { ArtTile, look } from './Art.tsx'
import { Icon } from './Icon.tsx'

export function InventoryFlyout({ ctl, open, onClose }: { ctl: GameController; open: boolean; onClose: () => void }) {
  const s = ctl.state.value
  const inv = s?.inventory || []
  return (
    <aside class={`flyout ${open ? 'flyout-open' : ''}`} aria-hidden={!open}>
      <header class="flyout-head">
        <h2>Inventory</h2>
        <span class="muted">{inv.length} {inv.length === 1 ? 'thing' : 'things'}</span>
        <button class="btn btn-icon" onClick={onClose} title="Close (Esc)"><Icon name="close" /></button>
      </header>
      {inv.length === 0 && <p class="flyout-empty">Your hands are empty.</p>}
      <ul class="inv-grid">
        {inv.map(t => <InvCard ctl={ctl} t={t} key={t.obj} />)}
      </ul>
    </aside>
  )
}

function InvCard({ ctl, t }: { ctl: GameController; t: Thing }) {
  const l = look(ctl, t.info, t.name)
  const acts = ['examine', 'drop']
  if (t.open !== undefined) acts.push(t.open ? 'close' : 'open')
  if (t.lit !== undefined) acts.push(t.lit ? 'turn off' : 'turn on')
  return (
    <li class={`inv-card kind-${t.kind}`}>
      <ArtTile src={l.art} name={l.title} kind={t.kind} size="md" />
      <div class="inv-body">
        <div class="inv-title">{l.title}{t.lit && <span class="pill pill-warm">lit</span>}{t.open !== undefined && <span class="pill">{t.open ? 'open' : 'closed'}</span>}</div>
        {l.caption && <p class="inv-caption">{l.caption}</p>}
        {t.contents.length > 0 && <div class="inv-contents">Inside: {t.contents.map(c => c.name).join(', ')}</div>}
        <div class="inv-actions">
          {acts.map(a => <button class="chip" onClick={() => ctl.submit(`${a} ${t.name}`)}>{a}</button>)}
        </div>
      </div>
    </li>
  )
}
