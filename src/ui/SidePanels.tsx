// The always-visible column beside the story: what you carry, who you are, and what you face.
import type { GameController } from './controller.ts'
import type { Thing } from '../pack/state.ts'
import { ArtTile, look } from './Art.tsx'

export function InventoryPanel({ ctl }: { ctl: GameController }) {
  const inv = ctl.state.value?.inventory || []
  return (
    <section class="panel inventory">
      <header class="panel-head"><h3 class="label">Carrying</h3><span class="count">{inv.length || ''}</span></header>
      {inv.length === 0
        ? <p class="empty">Nothing.</p>
        : <ul class="inv-list">{inv.map(t => <InvItem ctl={ctl} t={t} depth={0} key={t.obj} />)}</ul>}
    </section>
  )
}

function InvItem({ ctl, t, depth }: { ctl: GameController; t: Thing; depth: number }) {
  const l = look(ctl, t.info, t.name)
  const tags = [t.worn && 'worn', t.wielded && 'wielded', t.lit && 'lit', t.open !== undefined && (t.open ? 'open' : 'closed')].filter(Boolean) as string[]
  return (
    <li class={`inv-item depth-${depth}`}>
      <button class="inv-btn" onClick={() => ctl.insert(t.name)} title={l.caption || `Type "${t.name}"`}>
        <ArtTile src={l.art} name={l.title} kind={t.kind} size={depth ? 'xs' : 'sm'} />
        <span class="inv-text">
          <span class="inv-name">{l.title}</span>
          {tags.length > 0 && <span class="inv-tags">{tags.join(' · ')}</span>}
        </span>
      </button>
      {t.contents.length > 0 && <ul class="inv-list inv-nested">{t.contents.map(c => <InvItem ctl={ctl} t={c} depth={depth + 1} key={c.obj} />)}</ul>}
    </li>
  )
}

/** Player statistics read from memory (Beyond Zork's endurance, strength and the rest). */
export function CharacterPanel({ ctl }: { ctl: GameController }) {
  const stats = ctl.state.value?.stats || []
  if (!stats.length) return null
  return (
    <section class="panel character">
      <header class="panel-head"><h3 class="label">Character</h3></header>
      <div class="stat-grid">
        {stats.map(s => {
          const pct = s.max ? Math.max(0, Math.min(100, (100 * s.value) / s.max)) : undefined
          return (
            <div class="cstat" key={s.id}>
              <div class="cstat-top"><span>{s.label}</span><b>{s.value}{s.max !== undefined && s.max !== s.value ? <small>/{s.max}</small> : null}</b></div>
              {pct !== undefined && <div class="meterbar"><i style={{ width: `${pct}%` }} /></div>}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function EncounterPanel({ ctl }: { ctl: GameController }) {
  const s = ctl.state.value
  if (!s) return null
  return (
    <section class="panel encounter">
      {s.creatures.map(c => {
        const l = look(ctl, c.info, c.name)
        return (
          <article class="creature" key={c.obj}>
            <ArtTile src={l.art} name={l.title} kind="creature" size="lg" />
            <div class="creature-body">
              <div class="label label-danger">Here with you</div>
              <button class="creature-name" onClick={() => ctl.insert(c.name)}>{l.title}</button>
              {l.caption && <p class="creature-caption">{l.caption}</p>}
              {c.stats.map(st => {
                const pct = st.max ? Math.max(0, Math.min(100, (100 * st.value) / st.max)) : 100
                return (
                  <div class="cstat" title={st.hint} key={st.label}>
                    <div class="cstat-top"><span>{st.label}</span><b>{st.value}{st.max ? <small>/{st.max}</small> : null}</b></div>
                    <div class="meterbar meterbar-danger"><i style={{ width: `${pct}%` }} /></div>
                  </div>
                )
              })}
            </div>
          </article>
        )
      })}
    </section>
  )
}
