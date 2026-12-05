import type { GameController } from './controller.ts'
import { ArtTile, look } from './Art.tsx'

export function CreaturePanel({ ctl }: { ctl: GameController }) {
  const s = ctl.state.value
  if (!s) return null
  const weaponAttr = ctl.pack.memory.attrs.weapon
  const z = ctl.story.z
  const weapons = weaponAttr === undefined ? [] : s.inventory.filter(i => z.attr(i.obj, weaponAttr))
  return (
    <section class="creatures">
      {s.creatures.map(c => {
        const l = look(ctl, c.info, c.name)
        return (
          <article class="creature" key={c.obj}>
            <ArtTile src={l.art} name={l.title} kind="creature" size="lg" />
            <div class="creature-body">
              <div class="creature-kicker">Encounter</div>
              <h3 class="creature-name">{l.title}</h3>
              {l.caption && <p class="creature-caption">{l.caption}</p>}
              {c.stats.map(st => {
                const pct = st.max ? Math.max(0, Math.min(100, (100 * st.value) / st.max)) : 100
                return (
                  <div class="stat" title={st.hint} key={st.label}>
                    <div class="stat-row"><span>{st.label}</span><span class="stat-num">{st.value}{st.max ? ` / ${st.max}` : ''}</span></div>
                    <div class="stat-bar"><div class="stat-fill" style={{ width: `${pct}%` }} /></div>
                  </div>
                )
              })}
              <div class="creature-actions">
                {weapons.map(w => <button class="chip chip-danger" onClick={() => ctl.submit(`attack ${c.name} with ${w.name}`)}>Attack with {w.name}</button>)}
                <button class="chip" onClick={() => ctl.submit(`examine ${c.name}`)}>Examine</button>
              </div>
            </div>
          </article>
        )
      })}
    </section>
  )
}
