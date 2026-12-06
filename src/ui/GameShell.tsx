// The frame around a running game: picks the modern or classic display, owns the overlays
// (menu, hints, save and load, full map), and keeps the keyboard pointed at the prompt.
import { useEffect, useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import { settings } from './store.ts'
import { systemById, INLINE } from './systems.ts'
import { ClassicScreen } from './ClassicScreen.tsx'
import { TopBar } from './TopBar.tsx'
import { LocationArt, RoomHeader, HerePanel } from './LocationPanel.tsx'
import { Transcript } from './Transcript.tsx'
import { Prompt } from './Prompt.tsx'
import { MapPanel } from './MapPanel.tsx'
import { InventoryPanel, CharacterPanel, EncounterPanel } from './SidePanels.tsx'
import { HintsDrawer } from './HintsDrawer.tsx'
import { Menu } from './Menu.tsx'
import { SaveDialog, LoadDialog, FileDialog, ConfirmDialog } from './Dialogs.tsx'
import { Icon } from './Icon.tsx'

export type Overlay = null | 'menu' | 'hints' | 'map' | 'save' | 'load' | 'restart' | 'title' | `doc:${number}`

const KEYS: Record<string, string> = { Enter: 'return', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'escape', Backspace: 'delete' }
const INTERACTIVE = 'button, a, input, textarea, select, summary, [role="button"], .dialog, .sheet, .map'

export function GameShell({ ctl, onTitle }: { ctl: GameController; onTitle: () => void }) {
  const [overlay, setOverlay] = useState<Overlay>(null)
  const set = settings.value
  const s = ctl.state.value
  const phase = ctl.phase.value
  const waiting = ctl.waiting.value
  const asked = ctl.ask.value
  useEffect(() => { if (asked) { setOverlay(asked); ctl.ask.value = null } }, [asked])
  const toggle = (o: Overlay) => setOverlay(cur => (cur === o ? null : o))
  const classic = set.display === 'classic'

  useEffect(() => {
    const focusPrompt = () => (document.querySelector('.prompt-input, .c-input') as HTMLInputElement | null)?.focus()
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'Escape') { if (overlay || ctl.filePrompt.value) { e.preventDefault(); setOverlay(null); return } }
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); setOverlay('save'); return }
      if (mod && e.key.toLowerCase() === 'o') { e.preventDefault(); setOverlay('load'); return }
      if (mod && e.key.toLowerCase() === 'z' && !ctl.draft.value) { e.preventDefault(); ctl.undo(); return }
      if (e.altKey && e.key.toLowerCase() === 'h') { e.preventDefault(); toggle('hints'); return }
      if (e.altKey && e.key.toLowerCase() === 'm') { e.preventDefault(); toggle('map'); return }
      if (overlay || ctl.filePrompt.value || mod || e.altKey) return
      const t = e.target as HTMLElement
      // The game wants a single key: send it straight through.
      if (ctl.waiting.value?.type === 'char') {
        if (t.closest('button')) return
        const k = KEYS[e.key] || (e.key.length === 1 ? e.key : null)
        if (k) { e.preventDefault(); ctl.key(k) }
        return
      }
      // Typing anywhere goes to the prompt.
      if (!t.closest('input, textarea, select') && (e.key.length === 1 || e.key === 'Backspace')) focusPrompt()
    }
    // Clicking anywhere that is not itself a control puts the cursor back in the prompt.
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest(INTERACTIVE)) return
      if (getSelection()?.toString()) return
      focusPrompt()
    }
    // A side sheet (menu, hints) goes away as soon as you touch anything outside it.
    const onDown = (e: MouseEvent) => {
      if ((overlay === 'menu' || overlay === 'hints') && !(e.target as HTMLElement).closest('.sheet, .bar .btn, .classic-menu')) setOverlay(null)
    }
    addEventListener('mousedown', onDown)
    addEventListener('keydown', onKey)
    addEventListener('click', onClick)
    return () => { removeEventListener('keydown', onKey); removeEventListener('click', onClick); removeEventListener('mousedown', onDown) }
  }, [overlay])

  const overlays = <>
    <HintsDrawer ctl={ctl} open={overlay === 'hints'} onClose={() => setOverlay(null)} />
    <Menu ctl={ctl} open={overlay === 'menu'} onClose={() => setOverlay(null)} go={setOverlay} />
    {overlay === 'save' && <SaveDialog ctl={ctl} onClose={() => setOverlay(null)} />}
    {overlay === 'load' && <LoadDialog ctl={ctl} onClose={() => setOverlay(null)} />}
    {overlay === 'restart' && <ConfirmDialog title="Start the story over?" body="Your place is kept in the autosave until you make your first move, and in any saves you have made."
      yes="Restart" onYes={() => { setOverlay(null); ctl.start() }} onNo={() => setOverlay(null)} />}
    {overlay === 'title' && <ConfirmDialog title="Leave the game?" body="Your place is autosaved; Continue on the title screen brings you back here."
      yes="Go to title screen" onYes={() => { setOverlay(null); onTitle() }} onNo={() => setOverlay(null)} />}
    {ctl.filePrompt.value && <FileDialog ctl={ctl} />}
    {typeof overlay === 'string' && overlay.startsWith('doc:') && (() => {
      const d = ctl.pack.documents?.[+overlay.slice(4)]
      if (!d) return null
      const url = ctl.fileUrl(d.file)
      return (
        <div class="scrim" onClick={e => { if (e.target === e.currentTarget) setOverlay(null) }}>
          <div class="dialog docview" role="dialog" aria-label={d.title}>
            <header class="dialog-head"><h2>{d.title}</h2>
              <a class="btn" href={url} target="_blank" rel="noopener">Open in a new tab</a>
              <button class="iconbtn" onClick={() => setOverlay(null)} title="Close (Esc)"><Icon name="close" /></button>
            </header>
            {d.note && <p class="dialog-note docnote">{d.note}</p>}
            <iframe class="docframe" src={url} title={d.title} />
          </div>
        </div>
      )
    })()}
    {overlay === 'map' && !classic && (
      <div class="scrim" onClick={e => { if (e.target === e.currentTarget) setOverlay(null) }}>
        <div class="map-callout"><MapPanel ctl={ctl} expanded onExpand={() => setOverlay(null)} /></div>
      </div>
    )}
    {ctl.error.value && <div class="toast toast-error">{ctl.error.value}</div>}
  </>

  if (classic) {
    return (
      <div class="shell shell-classic">
        <ClassicScreen ctl={ctl} system={systemById(set.system)} />
        <button class="classic-menu" onClick={() => toggle('menu')} title="Menu"><Icon name="menu" /></button>
        {overlays}
      </div>
    )
  }

  // The game has taken over the screen (title pages, character set-up): show its own display.
  if (phase === 'pregame' || !s) {
    return (
      <div class="shell shell-modern shell-pregame">
        <TopBar ctl={ctl} overlay={overlay} toggle={toggle} />
        <div class="pregame"><div class="pregame-card"><ClassicScreen ctl={ctl} system={INLINE} inline /></div>
          {waiting?.type === 'char' && (
            <div class="pregame-keys">
              <span>The game is waiting for a key: arrow keys to choose, Return to accept.</span>
              {[['up', '↑'], ['down', '↓'], ['left', '←'], ['right', '→'], ['return', 'Return']].map(([k, label]) =>
                <button class="btn" tabIndex={-1} onMouseDown={e => e.preventDefault()} onClick={() => ctl.key(k)} key={k}>{label}</button>)}
            </div>
          )}</div>
        {overlays}
      </div>
    )
  }

  return (
    <div class="shell shell-modern">
      <TopBar ctl={ctl} overlay={overlay} toggle={toggle} />
      <aside class="left">
        <LocationArt ctl={ctl} />
        <HerePanel ctl={ctl} />
        <InventoryPanel ctl={ctl} />
      </aside>
      <main class="stage">
        <RoomHeader ctl={ctl} />
        <Transcript ctl={ctl} />
        <Prompt ctl={ctl} />
      </main>
      <aside class="side">
        <MapPanel ctl={ctl} expanded={false} onExpand={() => toggle('map')} />
        {s.creatures.length > 0 && <EncounterPanel ctl={ctl} />}
        <CharacterPanel ctl={ctl} />
      </aside>
      {overlays}
    </div>
  )
}
