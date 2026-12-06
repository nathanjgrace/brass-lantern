// The map, drawn the way players have always drawn these games by hand: a box per room
// with its name inside, and a line for each exit that leaves the box on the side you walk
// out of and arrives on the side you walk in from. Crooked passages curve, one-way
// passages carry an arrowhead, and an exit that returns to the same room loops.
// Only rooms you have stood in are drawn; everything else is simply not there yet.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import { decodeExits, type Exit } from '../pack/exits.ts'
import { chart } from '../pack/nativemap.ts'
import { settings } from './store.ts'
import { Icon } from './Icon.tsx'

const U = 56, BW = 92, BH = 34         // pixels per map unit; room box size
const OPP: Record<string, string> = { n: 's', s: 'n', e: 'w', w: 'e', ne: 'sw', sw: 'ne', nw: 'se', se: 'nw', u: 'd', d: 'u', in: 'out', out: 'in' }
// Where on the box an exit leaves, and which way it heads.
const PORT: Record<string, { p: [number, number]; v: [number, number]; tag?: string }> = {
  n: { p: [0, -BH / 2], v: [0, -1] }, s: { p: [0, BH / 2], v: [0, 1] },
  e: { p: [BW / 2, 0], v: [1, 0] }, w: { p: [-BW / 2, 0], v: [-1, 0] },
  ne: { p: [BW / 2, -BH / 2], v: [0.7, -0.7] }, nw: { p: [-BW / 2, -BH / 2], v: [-0.7, -0.7] },
  se: { p: [BW / 2, BH / 2], v: [0.7, 0.7] }, sw: { p: [-BW / 2, BH / 2], v: [-0.7, 0.7] },
  u: { p: [BW / 4, -BH / 2], v: [0.35, -0.94], tag: 'up' }, d: { p: [-BW / 4, BH / 2], v: [-0.35, 0.94], tag: 'down' },
  in: { p: [BW / 2, BH / 4], v: [0.94, 0.35], tag: 'in' }, out: { p: [-BW / 2, BH / 4], v: [-0.94, 0.35], tag: 'out' },
  land: { p: [0, BH / 2], v: [0, 1] },
}

type Node = { room: number; x: number; y: number; name: string; current: boolean; up?: boolean; down?: boolean; ghost?: boolean }
// One cell of the game's own map, in pixels: a room is three cells across, so boxes just clear each other.
const KX = 27, KY = 16
type Link = { key: string; a: Node; da: string; b?: Node; db?: string; kind: 'pair' | 'oneway' | 'loop' | 'stub'; door?: boolean; shut?: boolean; away?: string; straight?: boolean }

/** Exits worth drawing or offering: never reveal a conditional exit that is still shut. */
export const showable = (e: Exit) => e.kind !== 'conditional' || e.passable

function wrapName(name: string): string[] {
  const words = name.split(' ')
  const lines: string[] = ['']
  for (const w of words) {
    const cur = lines[lines.length - 1]
    if (!cur) lines[lines.length - 1] = w
    else if ((cur + ' ' + w).length <= 15) lines[lines.length - 1] = cur + ' ' + w
    else lines.push(w)
  }
  if (lines.length > 2) { lines.length = 2; lines[1] = lines[1].slice(0, 13) + '…' }
  return lines.map(l => (l.length > 16 ? l.slice(0, 15) + '…' : l))
}

export function MapPanel({ ctl, expanded, onExpand }: { ctl: GameController; expanded: boolean; onExpand: () => void }) {
  const s = ctl.state.value
  const pack = ctl.pack
  const here = s?.room ?? 0
  const hereLayer = ctl.roomPos(here)?.layer
  const [pickedLayer, setPickedLayer] = useState<string | null>(null)
  const [pan, setPan] = useState<{ x: number; y: number; k: number }>({ x: 0, y: 0, k: 1 })
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const native = pack.map?.source === 'native'
  const layer = native ? 'native' : (expanded && pickedLayer) || hereLayer
  const stubs = settings.value.mapExits ?? pack.map?.showUnexploredExits ?? false

  const { nodes, links, layers } = useMemo(() => {
    const nodes = new Map<number, Node>()
    const links: Link[] = []
    const layers = new Set<string>()
    if (!s || !ctl.story) return { nodes: [] as Node[], links, layers }
    const z = ctl.story.z
    if (native) {
      // The game's own map: same data, same walk, so the same picture, drawn our way.
      const ex = pack.memory.exits
      const prop = (d: string) => +(Object.entries(ex.props).find(([, v]) => v === d)?.[0] || 0)
      const nm = chart(z, here, { dirProps: ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'].map(prop), upProp: pack.map!.upProp ?? prop('u'),
        downProp: pack.map!.downProp ?? prop('d'), roomsParent: pack.memory.roomsParent, visitedAttr: pack.memory.attrs.visited!,
        openAttr: ex.openAttr!, litAttr: pack.memory.attrs.lit }, ctl.tracker.edges, stubs)
      for (const n of nm.nodes) {
        const name = n.visited ? ctl.roomName(n.room) : ''
        nodes.set(n.room, { room: n.room, x: n.x * KX, y: n.y * KY, name: name === 'foo' ? '' : name, current: n.room === here, up: n.up, down: n.down, ghost: !n.visited })
      }
      for (const l of nm.links) {
        const a = nodes.get(l.a)!, b = l.b !== undefined ? nodes.get(l.b) : undefined
        links.push({ key: `${l.a}${l.dir}`, a, da: l.dir, b, db: b ? OPP[l.dir] : undefined, kind: b ? 'pair' : 'stub', door: l.kind === 'shut', shut: l.kind === 'shut', straight: true })
      }
      return { nodes: [...nodes.values()], links, layers }
    }
    const vAttr = pack.memory.attrs.visited
    const visited = (r: number) => s.visited.has(r) || (vAttr !== undefined && !!pack.rooms[r] && z.attr(r, vAttr))
    const rooms = new Set<number>([...s.visited, ...Object.keys(pack.rooms).map(Number).filter(visited)])
    for (const r of rooms) {
      const p = ctl.roomPos(r)
      if (!p) continue
      layers.add(p.layer)
      if (p.layer !== layer) continue
      nodes.set(r, { room: r, x: p.x * U, y: p.y * U, name: ctl.roomName(r), current: r === here })
    }
    // Every exit of every drawn room, from memory plus what the player has discovered by walking.
    const exits = new Map<number, Exit[]>()
    for (const r of nodes.keys()) {
      let list = decodeExits(z, r, pack.memory.exits).filter(e => e.to && showable(e))
      // Up, down, in and out often repeat a compass exit to the same place; draw the passage once.
      const soft = (d: string) => d === 'in' || d === 'out' || d === 'u' || d === 'd'
      list = list.filter(e => !soft(e.dir) || !list.some(o => o !== e && o.to === e.to && !soft(o.dir)))
      for (const le of ctl.tracker.edges) if (le.from === r && !list.some(e => e.dir === le.dir)) list.push({ dir: le.dir, to: le.to, kind: 'open', passable: true })
      exits.set(r, list)
    }
    const used = new Set<string>()
    const use = (r: number, d: string) => used.add(`${r}:${d}`)
    const free = (r: number, d: string) => !used.has(`${r}:${d}`)
    // Pass 1: exits whose way back is the exact opposite. Pass 2: any other way back. Then one-way.
    for (const pass of [1, 2, 3]) for (const [r, list] of exits) for (const e of list) {
      if (!free(r, e.dir) || !PORT[e.dir]) continue
      const a = nodes.get(r)!
      const door = e.kind === 'door', shut = door && !e.passable
      if (e.to === r) { use(r, e.dir); links.push({ key: `${r}${e.dir}`, a, da: e.dir, kind: 'loop' }); continue }
      const b = nodes.get(e.to)
      if (!b) {
        if (pass < 3) continue
        use(r, e.dir)
        const far = rooms.has(e.to) ? ctl.roomPos(e.to) : null
        const away = far && far.layer !== layer ? ctl.layerName(far.layer) || undefined : undefined
        if (rooms.has(e.to) || stubs) links.push({ key: `${r}${e.dir}`, a, da: e.dir, kind: 'stub', door, shut, away })
        continue
      }
      const back = (exits.get(e.to) || []).filter(x => x.to === r && free(e.to, x.dir) && PORT[x.dir])
      const exact = back.find(x => x.dir === OPP[e.dir])
      const pick = pass === 1 ? exact : pass === 2 ? back[0] : undefined
      if (pick) { use(r, e.dir); use(e.to, pick.dir); links.push({ key: `${r}${e.dir}`, a, da: e.dir, b, db: pick.dir, kind: 'pair', door, shut }) }
      else if (pass === 3) { use(r, e.dir); links.push({ key: `${r}${e.dir}`, a, da: e.dir, b, kind: 'oneway', door, shut }) }
    }
    return { nodes: [...nodes.values()], links, layers }
  }, [s?.turn, s?.room, layer, stubs, Object.keys(ctl.tracker.pos).length, ctl.tracker.edges.length])

  const cur = nodes.find(n => n.current)
  const hereInfo = pack.rooms[here]
  const layerName = native
    ? pack.regions?.[hereInfo?.region || '']?.name || pack.nameRegion?.[ctl.roomName(here)] || undefined
    : layer ? ctl.layerName(layer) : undefined
  // Walking somewhere brings the small map back to you.
  useEffect(() => { if (!expanded) setPan(p => ({ x: 0, y: 0, k: p.k })) }, [here])

  // Viewport: the small map follows you; the large one fits everything and can be dragged and zoomed.
  let vb: number[]
  if (expanded && nodes.length) {
    const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y)
    const minX = Math.min(...xs) - BW, maxX = Math.max(...xs) + BW, minY = Math.min(...ys) - BH * 1.6, maxY = Math.max(...ys) + BH * 1.6
    const w = Math.max(maxX - minX, 620) / pan.k, h = Math.max(maxY - minY, 380) / pan.k
    vb = [(minX + maxX) / 2 - w / 2 - pan.x, (minY + maxY) / 2 - h / 2 - pan.y, w, h]
  } else { const w = 380 / pan.k, h = 256 / pan.k; vb = [-w / 2 - pan.x, -h / 2 - pan.y, w, h] }
  const shift = !expanded && cur ? `translate(${-cur.x}px, ${-cur.y}px)` : 'none'

  const onDown = (e: PointerEvent) => { { drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; (e.currentTarget as Element).setPointerCapture(e.pointerId) } }
  const onMove = (e: PointerEvent) => {
    const d = drag.current; if (!d) return
    const el = e.currentTarget as SVGSVGElement
    const scale = vb[2] / el.clientWidth
    setPan(p => ({ ...p, x: d.px + (e.clientX - d.x) * scale, y: d.py + (e.clientY - d.y) * scale }))
  }
  const onWheel = (e: WheelEvent) => { e.preventDefault(); setPan(p => ({ ...p, k: Math.max(0.5, Math.min(3, p.k * (e.deltaY < 0 ? 1.12 : 0.89))) })) }

  return (
    <section class={`panel mappanel ${expanded ? 'mappanel-expanded' : ''}`}>
      <header class="panel-head">
        <h3 class="label">Map{layerName ? <span class="label-sub">{layerName}</span> : null}</h3>
        {expanded && layers.size > 1 && (
          <div class="tabs">{[...layers].map(l => <button class={`tab ${l === layer ? 'on' : ''}`} onClick={() => { setPickedLayer(l); setPan({ x: 0, y: 0, k: 1 }) }}>{ctl.layerName(l) || 'Map'}</button>)}</div>
        )}
        {(pan.x !== 0 || pan.y !== 0 || pan.k !== 1) && <button class="iconbtn" onClick={() => setPan({ x: 0, y: 0, k: 1 })} title="Centre the map"><Icon name="centre" /></button>}
        <button class="iconbtn" onClick={onExpand} title={expanded ? 'Close (Esc)' : 'Open the full map (Alt+M)'}><Icon name={expanded ? 'close' : 'expand'} /></button>
      </header>
      <div class="map-wrap">
        <svg class="map" viewBox={vb.join(' ')} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map of the rooms you have visited"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => { drag.current = null }} onWheel={onWheel}>
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M1 1.5 L9 5 L1 8.5 Z" class="arrowhead" />
            </marker>
            <filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
          <g class="map-world" style={{ transform: shift }}><g filter="url(#ink)">
            {(layer && pack.layers?.[layer]?.decor || []).map((d, i) => d.type === 'house'
              ? <g class="decor" key={i}>
                  <rect x={(d.x - (d.w || 1) / 2) * U} y={(d.y - (d.h || 1) / 2) * U} width={(d.w || 1) * U} height={(d.h || 1) * U} rx="4" />
                  <path d={`M${(d.x - (d.w || 1) / 2) * U - 8} ${(d.y - (d.h || 1) / 2) * U} L${d.x * U} ${(d.y - (d.h || 1) / 2) * U - 26} L${(d.x + (d.w || 1) / 2) * U + 8} ${(d.y - (d.h || 1) / 2) * U}`} />
                </g>
              : null)}
            {links.map(l => <LinkPath l={l} key={l.key} />)}
            {nodes.map(n => {
              const lines = wrapName(n.name)
              return (
                <g class={`room ${n.current ? 'room-here' : ''} ${n.ghost ? 'room-ghost' : ''}`} transform={`translate(${n.x} ${n.y})`} key={n.room}>
                  <rect x={-BW / 2} y={-BH / 2} width={BW} height={BH} rx="1.5" />
                  {n.current && <rect class="room-inner" x={-BW / 2 + 3} y={-BH / 2 + 3} width={BW - 6} height={BH - 6} rx="1" />}
                  {lines.map((t, i) => <text y={(i - (lines.length - 1) / 2) * 11 + 3.5} key={i}>{t}</text>)}
                  {n.up && <text class="room-ud" x={BW / 2 - 7} y={-BH / 2 + 9}>▲</text>}
                  {n.down && <text class="room-ud" x={BW / 2 - 7} y={BH / 2 - 3}>▼</text>}
                </g>
              )
            })}
          </g></g>
        </svg>
        <Compass />
        {!nodes.length && <p class="map-empty">Nowhere to chart yet.</p>}
      </div>
    </section>
  )
}

/** A compass rose in the corner, as a chart ought to have. */
function Compass() {
  return (
    <svg class="map-compass" viewBox="-30 -34 60 66" aria-hidden="true">
      <circle r="17" /><circle r="13.5" class="thin" />
      {[0, 90, 180, 270].map(a => <path key={a} class="pt" transform={`rotate(${a})`} d="M0 -24 L3.6 -3.6 L0 0 L-3.6 -3.6 Z" />)}
      {[45, 135, 225, 315].map(a => <path key={a} class="pt pt-minor" transform={`rotate(${a})`} d="M0 -14 L2.4 -2.4 L0 0 L-2.4 -2.4 Z" />)}
      <text y="-26">N</text>
    </svg>
  )
}

function LinkPath({ l }: { l: Link }) {
  const pa = PORT[l.da]
  const a0: [number, number] = [l.a.x + pa.p[0], l.a.y + pa.p[1]]
  const tagAt = (p: [number, number], v: [number, number], text: string) =>
    text.length <= 2
      // A direction letter sits beside the line, just off the room's edge.
      ? <text class="link-tag" x={p[0] + v[0] * 11 - v[1] * 7} y={p[1] + v[1] * 11 + v[0] * 7 + 3} text-anchor="middle">{text}</text>
      : <text class="link-tag" x={p[0] + v[0] * 9 + (v[0] >= 0 ? 4 : -4)} y={p[1] + v[1] * 9 + 3} text-anchor={v[0] >= 0 ? 'start' : 'end'}>{text}</text>

  if (l.kind === 'stub') {
    const end: [number, number] = [a0[0] + pa.v[0] * 15, a0[1] + pa.v[1] * 15]
    return <g class={`link link-stub ${l.shut ? 'link-shut' : ''}`}>
      <path d={`M${a0[0]} ${a0[1]} L${end[0]} ${end[1]}`} />
      <circle cx={end[0]} cy={end[1]} r="1.8" />
      {(pa.tag || l.away) && tagAt(end, pa.v, l.away ? `to ${l.away}` : pa.tag!)}
    </g>
  }
  if (l.kind === 'loop') {
    const [vx, vy] = pa.v, px = -vy, py = vx
    const c1 = [a0[0] + vx * 30 + px * 16, a0[1] + vy * 30 + py * 16], c2 = [a0[0] + vx * 30 - px * 16, a0[1] + vy * 30 - py * 16]
    return <path class="link link-loop" d={`M${a0[0] + px * 4} ${a0[1] + py * 4} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${a0[0] - px * 4} ${a0[1] - py * 4}`} marker-end="url(#arrow)" />
  }
  const b = l.b!
  // Each end leaves from the side its exit names, unless the other room lies the opposite
  // way (these maps are not Euclidean). Then it leaves from the side that faces the room
  // and carries the direction as a small letter, as hand-drawn maps do.
  const facing = (from: Node, to: Node, prefer?: string) => {
    let best = 'n', score = -Infinity
    for (const d of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const p = PORT[d]
      const dx = to.x - (from.x + p.p[0]), dy = to.y - (from.y + p.p[1])
      const len = Math.hypot(dx, dy) || 1
      const sc = (dx * p.v[0] + dy * p.v[1]) / len + (d === prefer ? 0.2 : 0)
      if (sc > score) { score = sc; best = d }
    }
    return best
  }
  const end = (from: Node, to: Node, dir: string | undefined, fallback?: string): { port: string; tag?: string } => {
    if (!dir) return { port: facing(from, to, fallback) }
    const p = PORT[dir]
    if (!p.tag) {
      const dx = to.x - (from.x + p.p[0]), dy = to.y - (from.y + p.p[1])
      if ((dx * p.v[0] + dy * p.v[1]) / (Math.hypot(dx, dy) || 1) > 0.25) return { port: dir }
      return { port: facing(from, to), tag: dir }
    }
    return { port: facing(from, to), tag: p.tag }
  }
  const ea = end(l.a, b, l.da), eb = end(b, l.a, l.db, OPP[l.da])
  const qa = PORT[ea.port], pb = PORT[eb.port]
  const a1: [number, number] = [l.a.x + qa.p[0], l.a.y + qa.p[1]]
  const b0: [number, number] = [b.x + pb.p[0], b.y + pb.p[1]]
  const dist = Math.hypot(b0[0] - a1[0], b0[1] - a1[1])
  const k = Math.max(12, Math.min(70, dist * 0.42))
  const c1 = [a1[0] + qa.v[0] * k, a1[1] + qa.v[1] * k], c2 = [b0[0] + pb.v[0] * k, b0[1] + pb.v[1] * k]
  // The game's own layout is true to the compass, so its passages are straight lines.
  const d = l.straight ? `M${a1[0]} ${a1[1]} L${b0[0]} ${b0[1]}` : `M${a1[0]} ${a1[1]} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${b0[0]} ${b0[1]}`
  // Midpoint of the curve, for the door mark.
  const mx = (a1[0] + 3 * c1[0] + 3 * c2[0] + b0[0]) / 8, my = (a1[1] + 3 * c1[1] + 3 * c2[1] + b0[1]) / 8
  const tx = b0[0] + c2[0] - c1[0] - a1[0], ty = b0[1] + c2[1] - c1[1] - a1[1]
  const ang = (Math.atan2(ty, tx) * 180) / Math.PI
  return (
    <g class={`link ${l.kind === 'oneway' ? 'link-oneway' : ''} ${l.shut ? 'link-shut' : ''}`}>
      <path d={d} marker-end={l.kind === 'oneway' ? 'url(#arrow)' : undefined} />
      {l.door && <rect class="door" x={-2} y={-6} width="4" height="12" rx="1" transform={`translate(${mx} ${my}) rotate(${ang})`} />}
      {ea.tag && tagAt(a1, qa.v, ea.tag)}
      {eb.tag && tagAt(b0, pb.v, eb.tag)}
    </g>
  )
}
