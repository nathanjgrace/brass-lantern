import { useEffect, useState } from 'preact/hooks'
import type { GameController, SaveMeta } from './controller.ts'
import { Lantern } from './Lantern.tsx'
import { DisplaySettings } from './Menu.tsx'

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000)
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString()
}

export function TitleScreen({ ctl, auto, onNew, onLoad }: { ctl: GameController; auto: SaveMeta | null; onNew: () => void; onLoad: (key: string) => void }) {
  const [list, setList] = useState<SaveMeta[] | null>(null)
  const [confirmNew, setConfirmNew] = useState(false)
  useEffect(() => { ctl.listSaves().then(l => setList(l.filter(s => !s.auto))) }, [])
  const pack = ctl.pack
  return (
    <div class="title">
      <div class="title-card">
        <Lantern size={84} />
        <div class="title-kicker">Brass Lantern presents</div>
        <h1 class="title-name">{pack.title}</h1>
        {pack.subtitle && <p class="title-sub">{pack.subtitle}</p>}
        <div class="title-actions">
          {auto && (
            <button class="tbtn tbtn-primary" onClick={() => onLoad(auto.key)}>
              <span>Continue</span>
              <small>{auto.room}{auto.moves !== undefined ? ` · move ${auto.moves}` : ''} · {ago(auto.when)}</small>
            </button>
          )}
          {!confirmNew
            ? <button class={`tbtn ${auto ? '' : 'tbtn-primary'}`} onClick={() => (auto ? setConfirmNew(true) : onNew())}><span>New game</span></button>
            : <div class="tconfirm"><span>Start over? Your autosave will be replaced once you play.</span>
                <button class="tbtn tbtn-small" onClick={onNew}>Start a new game</button>
                <button class="tbtn tbtn-small tbtn-quiet" onClick={() => setConfirmNew(false)}>Cancel</button></div>}
        </div>
        {list && list.length > 0 && (
          <div class="title-saves">
            <h2 class="label">Saved games</h2>
            <ul>
              {list.map(s => (
                <li key={s.key}><button class="save-row" onClick={() => onLoad(s.key)}>
                  <b>{s.name}</b><span>{s.room}{s.moves !== undefined ? ` · move ${s.moves}` : ''}{s.score !== undefined ? ` · ${s.score} pts` : ''} · {ago(s.when)}</span>
                </button></li>
              ))}
            </ul>
          </div>
        )}
        <div class="title-display">
          <h2 class="label">How it looks</h2>
          <DisplaySettings />
        </div>
      </div>
      <p class="title-foot">The original story file, running unmodified. {pack.story.licence ? `Story: ${pack.story.licence}.` : ''}</p>
    </div>
  )
}
