import type { GameController } from './controller.ts'
import type { Thing } from '../pack/state.ts'
import { ArtTile, look } from './Art.tsx'

export function ScenePanel({ ctl }: { ctl: GameController }) {
  const s = ctl.state.value
  if (!s) return null
  const info = s.roomInfo
  const region = info?.region ? ctl.pack.regions?.[info.region] : undefined
  const art = ctl.artUrl(info?.art)
  const items = s.here.filter(h => h.kind !== 'creature')
  return (
    <div class="scene">
      <div class="scene-art" key={s.room} style={{ '--tint': region?.tint || '#888' }}>
        {art ? <img src={art} alt="" /> : <div class="scene-art-empty"><span>{info?.title || s.roomName}</span></div>}
        <div class="scene-art-shade" />
        <div class="scene-title">
          {region && <div class="scene-region">{region.name}</div>}
          <h2>{info?.title || s.roomName}</h2>
        </div>
      </div>
      {info?.caption && <p class="scene-caption">{info.caption}</p>}
      <section class="here">
        <h3 class="panel-label">You see</h3>
        {items.length === 0 && <p class="muted">Nothing you could pick out.</p>}
        <ul class="here-list">
          {items.map(t => <HereItem ctl={ctl} t={t} key={t.obj} />)}
        </ul>
      </section>
    </div>
  )
}

function HereItem({ ctl, t }: { ctl: GameController; t: Thing }) {
  const l = look(ctl, t.info, t.name)
  const verb = t.kind === 'item' || t.kind === 'treasure' ? 'take' : 'examine'
  return (
    <li class={`here-item kind-${t.kind}`}>
      <button class="here-btn" onClick={() => ctl.submit(`${verb} ${t.name}`)} title={`${verb} ${t.name}`}>
        <ArtTile src={l.art} name={l.title} kind={t.kind} size="sm" />
        <span class="here-text">
          <span class="here-name">{l.title}</span>
          {t.open !== undefined && <span class="here-state">{t.open ? 'open' : 'closed'}</span>}
          {t.contents.length > 0 && <span class="here-sub">holds {t.contents.map(c => c.name).join(', ')}</span>}
        </span>
      </button>
    </li>
  )
}
