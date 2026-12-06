import { useEffect, useRef, useState } from 'preact/hooks'
import type { GameController, SaveMeta } from './controller.ts'
import { Icon } from './Icon.tsx'

const when = (t: number) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: any }) {
  return (
    <div class="scrim" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div class="dialog" role="dialog" aria-label={title}>
        <header class="dialog-head"><h2>{title}</h2><button class="iconbtn" onClick={onClose} title="Close (Esc)"><Icon name="close" /></button></header>
        {children}
      </div>
    </div>
  )
}

function SaveList({ ctl, onPick, refresh }: { ctl: GameController; onPick: (s: SaveMeta) => void; refresh: number }) {
  const [list, setList] = useState<SaveMeta[] | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => { ctl.listSaves().then(setList) }, [refresh, tick])
  if (!list) return <p class="muted">Looking…</p>
  if (!list.length) return <p class="empty">No saved games yet.</p>
  return (
    <ul class="save-list">
      {list.map(s => (
        <li key={s.key}>
          <button class="save-row" onClick={() => onPick(s)}>
            <b>{s.auto ? 'Autosave' : s.name}</b>
            <span>{s.room}{s.moves !== undefined ? ` · move ${s.moves}` : ''}{s.score !== undefined ? ` · ${s.score} points` : ''}{s.hints ? ` · ${s.hints} hint${s.hints === 1 ? '' : 's'}` : ''} · {when(s.when)}</span>
          </button>
          {!s.auto && <button class="iconbtn" title="Delete this save" onClick={async () => { await ctl.deleteSave(s.key); setTick(t => t + 1) }}><Icon name="close" /></button>}
        </li>
      ))}
    </ul>
  )
}

export function SaveDialog({ ctl, onClose }: { ctl: GameController; onClose: () => void }) {
  const s = ctl.state.value
  const [name, setName] = useState(`${ctl.location.value?.name || 'Save'}${s?.moves !== undefined ? `, move ${s.moves}` : ''}`)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { input.current?.select() }, [])
  const save = async () => { await ctl.saveGame(name.trim() || 'Save'); onClose() }
  return (
    <Dialog title="Save game" onClose={onClose}>
      <form class="dialog-form" onSubmit={e => { e.preventDefault(); void save() }}>
        <input ref={input} class="field" value={name} onInput={e => setName((e.target as HTMLInputElement).value)} aria-label="Name for this save" />
        <button class="btn btn-primary" type="submit">Save</button>
      </form>
      <p class="dialog-note">Saves are kept in this browser. The game also autosaves every turn.</p>
    </Dialog>
  )
}

export function LoadDialog({ ctl, onClose }: { ctl: GameController; onClose: () => void }) {
  return (
    <Dialog title="Load game" onClose={onClose}>
      <SaveList ctl={ctl} refresh={0} onPick={async s => { await ctl.loadGame(s.key); onClose() }} />
    </Dialog>
  )
}

/** The game itself asked for a file (the player typed SAVE, RESTORE or SCRIPT). */
export function FileDialog({ ctl }: { ctl: GameController }) {
  const p = ctl.filePrompt.value!
  const writing = p.filemode !== 'read'
  const [name, setName] = useState('save')
  const files = writing ? [] : ctl.gameFiles()
  return (
    <Dialog title={writing ? 'Save: name this file' : 'Restore: choose a file'} onClose={() => ctl.answerFile(null)}>
      {writing ? (
        <form class="dialog-form" onSubmit={e => { e.preventDefault(); ctl.answerFile(name.trim() || 'save') }}>
          <input class="field" value={name} onInput={e => setName((e.target as HTMLInputElement).value)} autofocus aria-label="File name" />
          <button class="btn btn-primary" type="submit">Save</button>
        </form>
      ) : files.length ? (
        <ul class="save-list">{files.map(f => <li key={f}><button class="save-row" onClick={() => ctl.answerFile(f)}><b>{f}</b></button></li>)}</ul>
      ) : <p class="empty">You haven't saved with the game's own SAVE command yet. Saves made from the menu are under Menu, Load game.</p>}
      <p class="dialog-note">This is the game's own {writing ? 'SAVE' : 'RESTORE'} command. The menu's Save and Load do the same job with less typing.</p>
    </Dialog>
  )
}

export function ConfirmDialog({ title, body, yes, onYes, onNo }: { title: string; body: string; yes: string; onYes: () => void; onNo: () => void }) {
  return (
    <Dialog title={title} onClose={onNo}>
      <p class="dialog-body">{body}</p>
      <div class="dialog-actions"><button class="btn" onClick={onNo}>Cancel</button><button class="btn btn-primary" onClick={onYes}>{yes}</button></div>
    </Dialog>
  )
}
