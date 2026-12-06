import { useEffect, useState } from 'preact/hooks'
import type { Pack } from '../pack/types.ts'
import { GameController } from './controller.ts'
import { GameScreen } from './GameScreen.tsx'

// Which game to load: ?game=zork1 (default). Story files come from the pack's story.file,
// served from /local/stories in development until the hosting decision is made.
function params() {
  const q = new URLSearchParams(location.search)
  return { game: q.get('game') || 'zork1', script: q.get('script') }
}

export function App() {
  const [ctl, setCtl] = useState<GameController | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    const { game, script } = params()
    ;(async () => {
      const base = import.meta.env.BASE_URL
      // Public packs ship with the site; private ones (Beyond Zork) only exist on the dev server.
      let packRes = await fetch(`${base}packs/${game}/pack.json`)
      if (!packRes.ok || !packRes.headers.get('content-type')?.includes('json')) packRes = await fetch(`${base}local/packs/${game}/pack.json`)
      if (!packRes.ok) throw new Error(`No pack for "${game}"`)
      const pack: Pack = await packRes.json()
      // Bundled stories (MIT Zork) ship with the site; others come from the dev server for now.
      const storyUrl = pack.story.source === 'bundled' ? `${base}stories/${pack.story.file}` : `${base}local/stories/${pack.story.file}`
      const storyRes = await fetch(storyUrl)
      if (!storyRes.ok) throw new Error(`Story file ${pack.story.file} not found`)
      const bytes = new Uint8Array(await storyRes.arrayBuffer())
      const c = new GameController(pack, bytes)
      ;(window as any).mif = c                     // for debugging and scripted screenshots
      setCtl(c)
      // ?script=cmd1;cmd2 plays commands on load (screenshots, tests).
      if (script) {
        const cmds = script.split(';')
        const step = () => {
          if (!cmds.length) { if (c.waiting.value) (window as any).mifScriptDone = true; else setTimeout(step, 30); return }
          if (c.waiting.value) { c.submit(cmds.shift()!); setTimeout(step, 30) } else setTimeout(step, 30)
        }
        setTimeout(step, 50)
      }
    })().catch(e => setErr(String(e.message || e)))
  }, [])

  if (err) return <div class="boot boot-error"><h1>Could not start</h1><p>{err}</p></div>
  if (!ctl) return <div class="boot"><div class="boot-mark">◆</div><p>Loading…</p></div>
  return <GameScreen ctl={ctl} />
}
