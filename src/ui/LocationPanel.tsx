// Where you are: the picture, the room's name, and the game's own description of it, kept
// current every turn. This is the one place the room is named and described.
import { useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import { evaluate } from '../pack/state.ts'
import type { Thing } from '../pack/state.ts'
import { ArtTile, look } from './Art.tsx'
import { SceneArt, guessRecipe } from './scene/SceneArt.tsx'

export function LocationPanel({ ctl }: { ctl: GameController }) {
  const s = ctl.state.value
  const loc = ctl.location.value
  if (!s || !loc) return null
  const info = s.roomInfo
  const region = info?.region ? ctl.pack.regions?.[info.region] : undefined
  // The picture: a state of the room first (rug moved, door open), then the room's own, then by name.
  const variant = info?.variants?.find(v => evaluate(v.when, ctl.story.z, ctl.idx, ctl.tracker))
  const art = ctl.artUrl(variant?.art || info?.art || ctl.pack.nameArt?.[loc.name])
  const [failed, setFailed] = useState<string | null>(null)
  const recipe = info?.scene || region?.scene || guessRecipe(loc.name)
  const things = s.here.filter(h => h.kind !== 'creature')
  return (
    <section class="location">
      <div class="loc-art" key={`${loc.room}-${art || ''}`}>
        {art && failed !== art ? <img src={art} alt="" onError={() => setFailed(art)} /> : <SceneArt recipe={recipe} seed={loc.room} />}
      </div>
      <div class="loc-text">
        <header class="loc-head">
          <h1 key={loc.room}>{loc.name}</h1>
          {region && <span class="loc-region">{region.name}</span>}
        </header>
        <div class="loc-desc" key={`${loc.room}-d`}>
          {loc.paras.length ? loc.paras.map((p, i) => <p key={i}>{p}</p>) : <p class="muted">…</p>}
        </div>
        {things.length > 0 && (
          <ul class="here">
            {things.map(t => <HereItem ctl={ctl} t={t} key={t.obj} />)}
          </ul>
        )}
      </div>
    </section>
  )
}

function HereItem({ ctl, t }: { ctl: GameController; t: Thing }) {
  const l = look(ctl, t.info, t.name)
  const inside = t.contents.map(c => look(ctl, c.info, c.name).title.toLowerCase())
  return (
    <li>
      <button class="here-item" onClick={() => ctl.insert(t.name)} title={`Type "${t.name}"`}>
        <ArtTile src={l.art} name={l.title} kind={t.kind} size="sm" />
        <span class="here-text">
          <span class="here-name">{l.title}</span>
          {(t.open !== undefined || inside.length > 0) && (
            <span class="here-sub">{t.open !== undefined ? (t.open ? 'open' : 'closed') : ''}{inside.length ? `${t.open !== undefined ? ' · ' : ''}holds ${inside.join(', ')}` : ''}</span>
          )}
        </span>
      </button>
    </li>
  )
}
