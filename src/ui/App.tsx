import { useEffect, useState } from 'preact/hooks'
import type { Pack } from '../pack/types.ts'
import { GameController, type SaveMeta } from './controller.ts'
import { GameShell } from './GameShell.tsx'
import { TitleScreen } from './TitleScreen.tsx'
import { settings } from './store.ts'

// Which game to load: ?game=zork1 (default). Bundled stories ship with the site; private
// packs and story files are only reachable through the dev server (/local/...).
function params() {
  const q = new URLSearchParams(location.search)
  return { game: q.get('game') || 'zork1', script: q.get('script'), autostart: q.has('script') || q.has('start') }
}

export function App() {
  const [ctl, setCtl] = useState<GameController | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [auto, setAuto] = useState<SaveMeta | null>(null)

  // Theme: explicit choice, or follow the system.
  const theme = settings.value.theme
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: light)')
    const apply = () => { document.documentElement.dataset.theme = theme === 'auto' ? (mq.matches ? 'light' : 'dark') : theme }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  useEffect(() => { document.documentElement.style.setProperty('--scale', String(settings.value.textScale)) }, [settings.value.textScale])

  useEffect(() => {
    const { game, script, autostart } = params()
    ;(async () => {
      const base = import.meta.env.BASE_URL
      let packBase = `${base}packs/${game}/`
      let packRes = await fetch(`${packBase}pack.json`)
      if (!packRes.ok || !packRes.headers.get('content-type')?.includes('json')) {
        packBase = `${base}local/packs/${game}/`
        packRes = await fetch(`${packBase}pack.json`)
      }
      if (!packRes.ok) throw new Error(`No pack for "${game}"`)
      const pack: Pack = await packRes.json()
      const storyUrl = pack.story.source === 'bundled' ? `${base}stories/${pack.story.file}` : `${base}local/stories/${pack.story.file}`
      const storyRes = await fetch(storyUrl)
      if (!storyRes.ok) throw new Error(`Story file ${pack.story.file} not found`)
      const bytes = new Uint8Array(await storyRes.arrayBuffer())
      const c = new GameController(pack, bytes, packBase)
      if (pack.font3) { try { c.font3 = await (await fetch(`${packBase}${pack.font3}`)).json() } catch { /* fall back to Unicode shapes */ } }
      ;(window as any).mif = c                     // for debugging and scripted screenshots
      document.title = `${pack.title} · Brass Lantern`
      setAuto((await c.listSaves()).find(s => s.auto) || null)
      setCtl(c)
      if (autostart) {
        c.start(); setPlaying(true)
        // ?script=cmd1;cmd2 plays commands on load (screenshots, tests).
        const cmds = script ? script.split(';') : []
        const step = () => {
          if (!cmds.length) { if (c.waiting.value) (window as any).mifScriptDone = true; else setTimeout(step, 30); return }
          if (c.waiting.value) c.submit(cmds.shift()!)
          setTimeout(step, 30)
        }
        setTimeout(step, 50)
      }
    })().catch(e => setErr(String(e.message || e)))
  }, [])

  if (err) return <div class="boot boot-error"><h1>Could not start</h1><p>{err}</p></div>
  if (!ctl) return <div class="boot"><div class="boot-mark">◆</div><p>Loading…</p></div>
  if (!playing) {
    return <TitleScreen ctl={ctl} auto={auto}
      onNew={() => { ctl.start(); setPlaying(true) }}
      onLoad={async key => { if (await ctl.loadGame(key)) setPlaying(true) }} />
  }
  return <GameShell ctl={ctl} onTitle={async () => { setAuto((await ctl.listSaves()).find(s => s.auto) || null); setPlaying(false) }} />
}
