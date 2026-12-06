// The menu: game actions (save, load, undo, restart, title) and how the game looks.
import { useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import type { Overlay } from './GameShell.tsx'
import { settings, setSetting } from './store.ts'
import { SYSTEMS, systemById } from './systems.ts'
import { Icon } from './Icon.tsx'

function Seg<T extends string>({ value, options, onPick }: { value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return <div class="seg">{options.map(([v, label]) => <button class={v === value ? 'on' : ''} onClick={() => onPick(v)} key={v}>{label}</button>)}</div>
}

/** Display choices, shared by the menu and the title screen. */
export function DisplaySettings() {
  const s = settings.value
  const sys = systemById(s.system)
  return (
    <div class="display-settings">
      <div class="row">
        <span class="row-label">Display</span>
        <Seg value={s.display} options={[['modern', 'Modern'], ['classic', 'Original']]} onPick={v => setSetting('display', v)} />
      </div>
      {s.display === 'modern' ? (
        <div class="row">
          <span class="row-label">Theme</span>
          <Seg value={s.theme} options={[['auto', 'Auto'], ['dark', 'Dark'], ['light', 'Light']]} onPick={v => setSetting('theme', v)} />
        </div>
      ) : <>
        <div class="row row-top">
          <span class="row-label">Machine</span>
          <div class="systems">
            {SYSTEMS.map(m => (
              <button class={`system ${m.id === s.system ? 'on' : ''}`} onClick={() => setSetting('system', m.id)} key={m.id}>
                <span class="system-year">{m.year}</span><span class="system-name">{m.name}</span>
              </button>
            ))}
          </div>
        </div>
        <p class="row-note">{sys.note}{sys.fidelity !== 'exact' ? ' The typeface is a stand-in for the real one.' : ''} Some games adapt to the machine they start on: restart to see it.</p>
        <label class="row check"><input type="checkbox" checked={s.scanlines} onChange={e => setSetting('scanlines', (e.target as HTMLInputElement).checked)} /><span>Scan lines and screen glow</span></label>
      </>}
    </div>
  )
}

export function Menu({ ctl, open, onClose, go }: { ctl: GameController; open: boolean; onClose: () => void; go: (o: Overlay) => void }) {
  const s = settings.value
  const [confirmAssist, setConfirmAssist] = useState(false)
  ctl.state.value
  const playing = ctl.phase.value === 'play'
  const act = (fn: () => void) => () => { onClose(); fn() }
  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([ctl.transcript()], { type: 'text/plain' }))
    a.download = `${ctl.pack.id}-transcript.txt`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const mapDefault = ctl.pack.map?.showUnexploredExits ?? false
  return (
    <aside class={`sheet sheet-menu ${open ? 'sheet-open' : ''}`} aria-hidden={!open}>
      <header class="sheet-head">
        <h2>Menu</h2>
        <button class="iconbtn" onClick={onClose} title="Close (Esc)"><Icon name="close" /></button>
      </header>

      <h3 class="label">Game</h3>
      <ul class="menu-list">
        <li><button disabled={!playing} onClick={() => go('save')}><span>Save game…</span><kbd>Ctrl S</kbd></button></li>
        <li><button onClick={() => go('load')}><span>Load game…</span><kbd>Ctrl O</kbd></button></li>
        <li><button disabled={!ctl.canUndo.value} onClick={act(() => ctl.undo())}><span>Take back last turn</span><kbd>Ctrl Z</kbd></button></li>
        <li><button onClick={() => go('restart')}><span>Restart the story</span></button></li>
        <li><button onClick={() => go('title')}><span>Title screen</span></button></li>
      </ul>

      <h3 class="label">How it looks</h3>
      <DisplaySettings />
      {s.display === 'modern' && (
        <div class="row">
          <span class="row-label">Text size</span>
          <Seg value={String(s.textScale)} options={[['0.9', 'Small'], ['1', 'Medium'], ['1.12', 'Large'], ['1.25', 'Larger']]} onPick={v => setSetting('textScale', +v)} />
        </div>
      )}

      <label class="row check">
        <input type="checkbox" checked={s.sound} onChange={e => setSetting('sound', (e.target as HTMLInputElement).checked)} />
        <span>Sound<small>The game's own beeps and boops, in the voice of the machine you chose.</small></span>
      </label>

      <h3 class="label">Help while you play</h3>
      <label class="row check">
        <input type="checkbox" checked={s.suggestions} onChange={e => {
          const on = (e.target as HTMLInputElement).checked
          if (on) setConfirmAssist(true); else setSetting('suggestions', false)
        }} />
        <span>Suggested commands<small>Off by default so nothing is given away. Each time you open the list it counts as a hint.</small></span>
      </label>
      {confirmAssist && (
        <div class="inline-confirm">
          <p>Suggestions show the ways you can go and what you can do with the things around you, straight from the game's memory. They can spoil puzzles, and every list you open is added to your hint count.</p>
          <button class="btn btn-primary" onClick={() => { setSetting('suggestions', true); setConfirmAssist(false) }}>Turn suggestions on</button>
          <button class="btn" onClick={() => setConfirmAssist(false)}>Keep them off</button>
        </div>
      )}
      <label class="row check">
        <input type="checkbox" checked={s.mapExits ?? mapDefault} onChange={e => setSetting('mapExits', (e.target as HTMLInputElement).checked)} />
        <span>Show exits I haven't tried on the map<small>{mapDefault ? 'This game draws them on its own map, so they are on.' : 'Off by default: some exits are meant to be found.'}</small></span>
      </label>

      {(ctl.pack.documents?.length || 0) > 0 && <>
        <h3 class="label">In the box</h3>
        <ul class="menu-list">
          {ctl.pack.documents!.map((d, i) => <li key={d.file}><button onClick={() => go(`doc:${i}` as Overlay)}><span>{d.title}</span></button></li>)}
        </ul>
      </>}

      <h3 class="label">This play-through</h3>
      <p class="tally">Hints used so far: <b>{ctl.hintsUsed()}</b></p>
      <ul class="menu-list">
        <li><button onClick={download}><span>Download the transcript</span></button></li>
      </ul>

      <p class="credits">
        Brass Lantern runs the original story file, unmodified, on the ifvms Z-machine by Dannii Willis with Andrew Plotkin's Glk library.
        {ctl.pack.story.licence ? ` ${ctl.pack.title}: ${ctl.pack.story.licence}.` : ''} Pictures were generated with Pollinations.ai from descriptions written for this project. Period typefaces: IBM VGA from the Ultimate Oldschool PC Font Pack (VileR, CC BY-SA 4.0), Print Char 21 and Pet Me 64 (Kreative Korporation), Topaz a1200 (TrueSchool Ascii), and VT323 from Google Fonts.
      </p>
    </aside>
  )
}
