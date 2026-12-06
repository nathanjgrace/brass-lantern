// Where you are. Three parts placed by the shell: the picture and the things here go in
// the left column; the room's name and the game's own description head the story column.
import { useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import { evaluate, type Thing } from '../pack/state.ts'
import { ArtTile, look } from './Art.tsx'

export function LocationArt({ ctl }: { ctl: GameController }) {
  const s = ctl.state.value
  const loc = ctl.location.value
  const [failed, setFailed] = useState<string[]>([])
  if (!s || !loc) return null
  const info = s.roomInfo
  const region = info?.region ? ctl.pack.regions?.[info.region] : undefined
  // The picture: a state of the room first (rug moved, door open), then the room's own, then by name.
  const variant = info?.variants?.find(v => evaluate(v.when, ctl.story.z, ctl.idx, ctl.tracker))
  // A room with no checked picture of its own borrows its region's; with neither, it shows none.
  // (No guessing from the room's name: a wrong picture is worse than no picture.)
  const regionArt = region?.art || ctl.pack.regions?.[regionOfName(ctl, loc.name) || '']?.art
  // If the picture for a state is not made yet, the room's ordinary picture stands in.
  const art = [variant?.art, info?.art, ctl.pack.nameArt?.[loc.name], regionArt].map(a => ctl.artUrl(a)).find(a => a && !failed.includes(a))
  if (!art) return null
  return (
    <div class="loc-art" key={`${loc.room}-${art}`}>
      <img src={art} alt="" onError={() => setFailed(f => [...f, art])} />
    </div>
  )
}

/** The region id for a room the game names at run time (matched through the pack's name table). */
function regionOfName(ctl: GameController, name: string): string | undefined {
  const label = ctl.pack.nameRegion?.[name]
  return label ? Object.entries(ctl.pack.regions || {}).find(([, r]) => r.name === label)?.[0] : undefined
}

export function RoomHeader({ ctl }: { ctl: GameController }) {
  const s = ctl.state.value
  const loc = ctl.location.value
  if (!s || !loc) return null
  const region = s.roomInfo?.region ? ctl.pack.regions?.[s.roomInfo.region] : undefined
  const regionName = region?.name || ctl.pack.nameRegion?.[loc.name]
  return (
    <header class="room">
      <div class="room-inner">
        <div class="room-head">
          <h1 key={loc.room}>{loc.name}</h1>
          {regionName && <span class="room-region">{regionName}</span>}
        </div>
        <div class="room-desc" key={`${loc.room}-d`}>
          {loc.paras.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      </div>
    </header>
  )
}

export function HerePanel({ ctl }: { ctl: GameController }) {
  const things = (ctl.state.value?.here || []).filter(h => h.kind !== 'creature')
  if (!things.length) return null
  return (
    <section class="panel herepanel">
      <header class="panel-head"><h3 class="label">Here</h3></header>
      <ul class="here">{things.map(t => <HereItem ctl={ctl} t={t} key={t.obj} />)}</ul>
    </section>
  )
}

function HereItem({ ctl, t }: { ctl: GameController; t: Thing }) {
  const l = look(ctl, t.info, t.name)
  const inside = t.contents.map(c => look(ctl, c.info, c.name).title.toLowerCase())
  return (
    <li>
      <button class="inv-btn" onClick={() => ctl.insert(t.name)} title={`Type "${t.name}"`}>
        <ArtTile src={l.art} name={l.title} kind={t.kind} size="sm" />
        <span class="inv-text">
          <span class="inv-name">{l.title}</span>
          {(t.open !== undefined || inside.length > 0) && (
            <span class="inv-tags">{t.open !== undefined ? (t.open ? 'open' : 'closed') : ''}{inside.length ? `${t.open !== undefined ? ' · ' : ''}holds ${inside.join(', ')}` : ''}</span>
          )}
        </span>
      </button>
    </li>
  )
}
