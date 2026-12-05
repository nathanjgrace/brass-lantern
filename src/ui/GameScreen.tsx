import { useEffect, useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import { TopBar } from './TopBar.tsx'
import { ScenePanel } from './ScenePanel.tsx'
import { Transcript } from './Transcript.tsx'
import { CommandBar } from './CommandBar.tsx'
import { MapPanel } from './MapPanel.tsx'
import { CreaturePanel } from './CreaturePanel.tsx'
import { InventoryFlyout } from './InventoryFlyout.tsx'
import { HintsDrawer } from './HintsDrawer.tsx'
import { CarryingStrip } from './CarryingStrip.tsx'
import { StatsPanel } from './StatsPanel.tsx'

export type Overlay = null | 'inventory' | 'hints' | 'map'

export function GameScreen({ ctl }: { ctl: GameController }) {
  const [overlay, setOverlay] = useState<Overlay>(null)
  const s = ctl.state.value
  const toggle = (o: Overlay) => setOverlay(cur => (cur === o ? null : o))

  // Keyboard: Esc closes overlays; Alt+I / Alt+H / Alt+M open them without stealing typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOverlay(null)
      if (e.altKey && e.key.toLowerCase() === 'i') { e.preventDefault(); toggle('inventory') }
      if (e.altKey && e.key.toLowerCase() === 'h') { e.preventDefault(); toggle('hints') }
      if (e.altKey && e.key.toLowerCase() === 'm') { e.preventDefault(); toggle('map') }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  return (
    <div class={`game ${overlay ? 'has-overlay' : ''}`}>
      <TopBar ctl={ctl} overlay={overlay} toggle={toggle} />
      <aside class="col col-scene">
        <ScenePanel ctl={ctl} />
      </aside>
      <main class="col col-story">
        <Transcript ctl={ctl} />
        <CommandBar ctl={ctl} />
      </main>
      <aside class="col col-map">
        <StatsPanel ctl={ctl} />
        <MapPanel ctl={ctl} expanded={false} onExpand={() => toggle('map')} />
        {s && s.creatures.length > 0 && <CreaturePanel ctl={ctl} />}
        <CarryingStrip ctl={ctl} onOpen={() => toggle('inventory')} />
      </aside>
      <InventoryFlyout ctl={ctl} open={overlay === 'inventory'} onClose={() => setOverlay(null)} />
      <HintsDrawer ctl={ctl} open={overlay === 'hints'} onClose={() => setOverlay(null)} />
      {overlay === 'map' && (
        <div class="map-callout" onClick={e => { if (e.target === e.currentTarget) setOverlay(null) }}>
          <div class="map-callout-card">
            <MapPanel ctl={ctl} expanded onExpand={() => setOverlay(null)} />
          </div>
        </div>
      )}
      {ctl.error.value && <div class="toast toast-error">{ctl.error.value}</div>}
    </div>
  )
}
