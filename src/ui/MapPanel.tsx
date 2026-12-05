import { useMemo, useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import { decodeExits, type Exit } from '../pack/exits.ts'
import { Icon } from './Icon.tsx'

const U = 58                       // pixels per map unit
const DIR_WORD: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast',
  nw: 'northwest', se: 'southeast', sw: 'southwest', u: 'up', d: 'down', in: 'in', out: 'out', land: 'land' }

type Node = { room: number; x: number; y: number; name: string; visited: boolean; current: boolean; up?: boolean; down?: boolean }
type Edge = { a: number; b: number; door?: boolean; closed?: boolean; fog: boolean }

/** Exits worth drawing or offering: never reveal a conditional exit that is still shut. */
export const showable = (e: Exit) => e.kind !== 'conditional' || e.passable

export function MapPanel({ ctl, expanded, onExpand }: { ctl: GameController; expanded: boolean; onExpand: () => void }) {
  const s = ctl.state.value
  const pack = ctl.pack
  const here = s?.room ?? 0
  const hereLayer = pack.rooms[here]?.map?.layer
  const [pickedLayer, setPickedLayer] = useState<string | null>(null)
  const layer = (expanded && pickedLayer) || hereLayer

  const { nodes, edges, layersSeen } = useMemo(() => {
    const nodes = new Map<number, Node>()
    const edges: Edge[] = []
    const layersSeen = new Set<string>()
    if (!s) return { nodes: [] as Node[], edges, layersSeen }
    const z = ctl.story.z
    const vAttr = pack.memory.attrs.visited
    const visited = (r: number) => s.visited.has(r) || (vAttr !== undefined && z.attr(r, vAttr))
    for (const [k, info] of Object.entries(pack.rooms)) {
      const r = +k
      if (!info.map || !visited(r)) continue
      layersSeen.add(info.map.layer)
      if (info.map.layer !== layer) continue
      const node: Node = nodes.get(r) || { room: r, x: info.map.x, y: info.map.y, name: info.title || info.name, visited: true, current: r === here }
      node.visited = true
      node.current = r === here
      nodes.set(r, node)
      for (const e of decodeExits(z, r, pack.memory.exits)) {
        if (!e.to || !showable(e)) continue
        const dest = pack.rooms[e.to]
        if (e.dir === 'u') node.up = true
        if (e.dir === 'd') node.down = true
        if (!dest?.map || dest.map.layer !== layer) continue
        if (!nodes.has(e.to)) nodes.set(e.to, { room: e.to, x: dest.map.x, y: dest.map.y, name: dest.title || dest.name, visited: false, current: false })
        if (!edges.some(x => (x.a === r && x.b === e.to) || (x.a === e.to && x.b === r)))
          edges.push({ a: r, b: e.to, door: e.kind === 'door', closed: e.kind === 'door' && !e.passable, fog: !visited(e.to) })
      }
    }
    // A room reached by an exit from a visited room but not yet visited stays a fog marker.
    for (const n of nodes.values()) if (!visited(n.room)) n.visited = false
    return { nodes: [...nodes.values()], edges, layersSeen }
  }, [s?.turn, layer])

  const cur = nodes.find(n => n.current)
  const byId = new Map(nodes.map(n => [n.room, n]))
  const layerInfo = layer ? pack.layers?.[layer] : undefined

  // Viewport: the mini map follows the player; the callout fits everything known.
  let vb: [number, number, number, number]
  if (expanded && nodes.length) {
    const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y)
    const minX = Math.min(...xs) - 1.6, maxX = Math.max(...xs) + 1.6, minY = Math.min(...ys) - 1.4, maxY = Math.max(...ys) + 1.4
    const w = Math.max(maxX - minX, 10), h = Math.max(maxY - minY, 6.5)
    vb = [((minX + maxX) / 2 - w / 2) * U, ((minY + maxY) / 2 - h / 2) * U, w * U, h * U]
  } else {
    const w = 5.6, h = 4.24
    vb = [-w / 2 * U, -h / 2 * U, w * U, h * U]
  }
  const shift = !expanded && cur ? `translate(${-cur.x * U}px, ${-cur.y * U}px)` : 'none'
  const visitedNodes = nodes.filter(n => n.visited)

  return (
    <section class={`mappanel ${expanded ? 'mappanel-expanded' : ''}`}>
      <header class="panel-head">
        <h3 class="panel-label">Map <span class="panel-sub">{layerInfo?.name || ''}</span></h3>
        {expanded && layersSeen.size > 1 && (
          <div class="tabs">
            {[...layersSeen].map(l => <button class={`tab ${l === layer ? 'on' : ''}`} onClick={() => setPickedLayer(l)}>{pack.layers?.[l]?.name || l}</button>)}
          </div>
        )}
        <button class="btn btn-icon" onClick={onExpand} title={expanded ? 'Close map (Esc)' : 'Open full map (Alt+M)'}>
          <Icon name={expanded ? 'close' : 'expand'} />
        </button>
      </header>
      <div class="map-wrap">
        <svg class="map" viewBox={vb.join(' ')} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map of explored rooms">
          <defs>
            <radialGradient id="hole">
              <stop offset="0%" stop-color="#000" />
              <stop offset="55%" stop-color="#000" />
              <stop offset="100%" stop-color="#fff" />
            </radialGradient>
            <filter id="fogtex" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="7" />
              <feColorMatrix values="0 0 0 0 0.05  0 0 0 0 0.06  0 0 0 0 0.09  0 0 0 1.4 -0.25" />
            </filter>
            <mask id={`fogmask-${expanded ? 'x' : 'm'}`}>
              <rect x="-5000" y="-5000" width="10000" height="10000" fill="#fff" />
              {visitedNodes.map(n => <circle cx={n.x * U} cy={n.y * U} r={U * 1.45} fill="url(#hole)" />)}
            </mask>
          </defs>
          <g class="map-world" style={{ transform: shift }}>
            {(layerInfo?.decor || []).map((d, i) => d.type === 'house'
              ? <g class="decor-house" key={i}>
                  <rect x={(d.x - (d.w || 1) / 2) * U} y={(d.y - (d.h || 1) / 2) * U} width={(d.w || 1) * U} height={(d.h || 1) * U} rx="6" />
                  <path d={`M${(d.x - (d.w || 1) / 2) * U} ${(d.y - (d.h || 1) / 2) * U} L${d.x * U} ${(d.y - (d.h || 1) / 2 - 0.45) * U} L${(d.x + (d.w || 1) / 2) * U} ${(d.y - (d.h || 1) / 2) * U}`} />
                </g>
              : null)}
            {edges.filter(e => !e.fog).map(e => {
              const a = byId.get(e.a)!, b = byId.get(e.b)!
              return <line class={`edge ${e.fog ? 'edge-fog' : ''} ${e.door ? 'edge-door' : ''} ${e.closed ? 'edge-closed' : ''}`}
                x1={a.x * U} y1={a.y * U} x2={b.x * U} y2={b.y * U} />
            })}
            {nodes.filter(n => n.visited).map(n => (
              <g class={`node ${n.visited ? 'node-visited' : 'node-fog'} ${n.current ? 'node-current' : ''}`}
                style={{ transform: `translate(${n.x * U}px, ${n.y * U}px)` }} key={n.room}>
                {n.current && <circle class="node-pulse" r="17" />}
                <rect x="-11" y="-11" width="22" height="22" rx="6" />
                {!n.visited && <text class="node-q" y="4.5">?</text>}
                {n.up && <text class="node-ud" x="10" y="-9">▲</text>}
                {n.down && <text class="node-ud" x="10" y="17">▼</text>}
                {n.visited && <text class="node-label" y="26">{n.name}</text>}
              </g>
            ))}
            <rect class="fog" x="-5000" y="-5000" width="10000" height="10000" mask={`url(#fogmask-${expanded ? 'x' : 'm'})`} />
            <rect class="fog-tex" x="-5000" y="-5000" width="10000" height="10000" filter="url(#fogtex)" mask={`url(#fogmask-${expanded ? 'x' : 'm'})`} />
            <g class="ghosts">
            {edges.filter(e => e.fog).map(e => {
              const a = byId.get(e.a)!, b = byId.get(e.b)!
              return <line class={`edge ${e.fog ? 'edge-fog' : ''} ${e.door ? 'edge-door' : ''} ${e.closed ? 'edge-closed' : ''}`}
                x1={a.x * U} y1={a.y * U} x2={b.x * U} y2={b.y * U} />
            })}
            {nodes.filter(n => !n.visited).map(n => (
              <g class={`node ${n.visited ? 'node-visited' : 'node-fog'} ${n.current ? 'node-current' : ''}`}
                style={{ transform: `translate(${n.x * U}px, ${n.y * U}px)` }} key={n.room}>
                {n.current && <circle class="node-pulse" r="17" />}
                <rect x="-11" y="-11" width="22" height="22" rx="6" />
                {!n.visited && <text class="node-q" y="4.5">?</text>}
                {n.up && <text class="node-ud" x="10" y="-9">▲</text>}
                {n.down && <text class="node-ud" x="10" y="17">▼</text>}
                {n.visited && <text class="node-label" y="26">{n.name}</text>}
              </g>
            ))}
            </g>
            {cur && <g class="player" style={{ transform: `translate(${cur.x * U}px, ${cur.y * U}px)` }}>
              <circle r="5.5" />
            </g>}
          </g>
        </svg>
      </div>
      {!expanded && <Compass ctl={ctl} />}
    </section>
  )
}

function Compass({ ctl }: { ctl: GameController }) {
  const s = ctl.state.value
  const exits = new Map((s?.exits || []).filter(showable).map(e => [e.dir, e]))
  const waiting = !!ctl.waiting.value
  const b = (dir: string, label: string, cls = '') => {
    const e = exits.get(dir)
    const state = !e ? 'none' : e.kind === 'blocked' ? 'blocked' : e.kind === 'special' ? 'special' : e.kind === 'door' && !e.passable ? 'shut' : 'open'
    return (
      <button class={`compass-btn ${cls} cx-${state}`} disabled={!e || !waiting} key={dir}
        title={e ? `${DIR_WORD[dir]}${state === 'shut' ? ' (closed door)' : state === 'blocked' ? ' (blocked)' : ''}` : undefined}
        onClick={() => ctl.submit(DIR_WORD[dir])}>
        {label}{state === 'shut' && <span class="cx-mark"><Icon name="door" size={10} /></span>}
      </button>
    )
  }
  return (
    <div class="compass">
      <div class="compass-rose">
        {b('nw', 'NW')}{b('n', 'N')}{b('ne', 'NE')}
        {b('w', 'W')}<div class="compass-hub" />{b('e', 'E')}
        {b('sw', 'SW')}{b('s', 'S')}{b('se', 'SE')}
      </div>
      <div class="compass-extra">
        {b('u', 'Up', 'wide')}{b('d', 'Down', 'wide')}{b('in', 'In', 'wide')}{b('out', 'Out', 'wide')}
      </div>
    </div>
  )
}
