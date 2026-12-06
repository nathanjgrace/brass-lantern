// The always-visible column beside the story: what you carry, who you are, and what you face.
import { useEffect, useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import type { Thing } from '../pack/state.ts'
import { ArtTile, look } from './Art.tsx'
import { Icon } from './Icon.tsx'

const tagsOf = (t: Thing) => [t.lit && 'lit', t.open !== undefined && (t.open ? 'open' : 'closed')].filter(Boolean) as string[]

/** What you have, in three lists: in your hands to fight with, on your body, and carried. */
export function InventoryPanel({ ctl }: { ctl: GameController }) {
  const s = ctl.state.value
  const inv = s?.inventory || []
  const purse = (s?.meters || []).filter(m => m.carried)
  const [open, setOpen] = useState<number | null>(null)
  // The card follows the item: if it leaves your hands, the card closes.
  const flat = (ts: Thing[]): Thing[] => ts.flatMap(t => [t, ...flat(t.contents)])
  const shown = open !== null ? flat(inv).find(t => t.obj === open) : undefined
  const wielded = inv.filter(t => t.wielded), worn = inv.filter(t => t.worn && !t.wielded), carried = inv.filter(t => !t.worn && !t.wielded)
  const list = (ts: Thing[]) => <ul class="inv-list">{ts.map(t => <InvItem ctl={ctl} t={t} depth={0} key={t.obj} onOpen={setOpen} />)}</ul>
  return (
    <>
      <section class="panel inventory">
        <header class="panel-head"><h3 class="label">Carrying</h3><span class="count">{carried.length || ''}</span></header>
        {carried.length === 0 && purse.length === 0 ? <p class="empty">Nothing.</p> : list(carried)}
        {purse.map(m => <div class="purse" key={m.label}><span class="purse-coin" aria-hidden="true" /><span class="inv-name">{m.label}</span><b>{m.value}</b></div>)}
        {shown && <ItemCard ctl={ctl} t={shown} onClose={() => setOpen(null)} />}
      </section>
      {wielded.length > 0 && <section class="panel inventory"><header class="panel-head"><h3 class="label">Wielding</h3></header>{list(wielded)}</section>}
      {worn.length > 0 && <section class="panel inventory"><header class="panel-head"><h3 class="label">Wearing</h3><span class="count">{worn.length}</span></header>{list(worn)}</section>}
    </>
  )
}

function InvItem({ ctl, t, depth, onOpen }: { ctl: GameController; t: Thing; depth: number; onOpen: (obj: number) => void }) {
  const l = look(ctl, t.info, t.name)
  if (t.shown) l.title = t.shown
  const tags = tagsOf(t)
  return (
    <li class={`inv-item depth-${depth}`}>
      <button class="inv-btn" onClick={() => onOpen(t.obj)} title="Look closer">
        <ArtTile src={l.art} name={l.title} kind={t.kind} size={depth ? 'xs' : 'sm'} />
        <span class="inv-text">
          <span class="inv-name">{l.title}</span>
          {tags.length > 0 && <span class="inv-tags">{tags.join(' · ')}</span>}
        </span>
      </button>
      {t.contents.length > 0 && <ul class="inv-list inv-nested">{t.contents.map(c => <InvItem ctl={ctl} t={c} depth={depth + 1} key={c.obj} onOpen={onOpen} />)}</ul>}
    </li>
  )
}

/** A closer look at something you carry: the picture, large, and what the game says when you examine it. */
function ItemCard({ ctl, t, onClose }: { ctl: GameController; t: Thing; onClose: () => void }) {
  const l = look(ctl, t.info, t.name)
  if (t.shown) l.title = t.shown
  const turn = ctl.state.value?.turn
  const [text, setText] = useState<string[] | null>(null)
  useEffect(() => { setText(ctl.examine(t.name)) }, [t.obj, turn])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    // A click anywhere else puts the card away (clicking another item swaps to it).
    const onDown = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.itemcard, .inv-btn')) onClose() }
    addEventListener('keydown', onKey)
    addEventListener('mousedown', onDown)
    return () => { removeEventListener('keydown', onKey); removeEventListener('mousedown', onDown) }
  }, [])
  const tags = tagsOf(t)
  return (
    <div class="itemcard dialog" role="dialog" aria-label={l.title}>
      <button class="iconbtn itemcard-close" onClick={onClose} title="Close (Esc)"><Icon name="close" /></button>
      <ArtTile src={l.art} name={l.title} kind={t.kind} size="xl" />
      <h3>{l.title}</h3>
      {tags.length > 0 && <div class="inv-tags">{tags.join(' · ')}</div>}
      <div class="itemcard-text">
        {text === null ? <p class="muted">You can't take a closer look just now.</p> : text.map((p, i) => <p key={i}>{p}</p>)}
      </div>
      {t.contents.length > 0 && <p class="itemcard-holds">Holds: {t.contents.map(c => c.name).join(', ')}</p>}
      <button class="btn" onClick={() => { ctl.insert(t.name); onClose() }}>Use its name in a command</button>
    </div>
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
