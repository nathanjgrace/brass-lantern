// layout: plan a game's map offline. Reads a layout config (which rooms belong to which
// sheet, and any hand-fixed positions), plans every sheet with src/pack/layout.ts, and
// writes { room: { id, name, map } } for the pack builder plus an SVG preview per sheet.
//   node tools/layout.ts tools/zork1-layout.json private/rooms-draft.json [preview-dir]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { ZMem } from '../src/zmachine/zmem.ts'
import { decodeExits } from '../src/pack/exits.ts'
import { planLayout, layoutScore, type LEdge, type Cell } from '../src/pack/layout.ts'

type Sheet = { name: string; rooms: number[] | 'rest'; root?: number; fixed?: Record<string, [number, number]>; seed?: number; effort?: number }
const [cfgFile, outFile, previewDir] = process.argv.slice(2)
const cfg = JSON.parse(readFileSync(cfgFile, 'utf8')) as { story: string; roomsParent: number; exits: any; cell: [number, number]; skip?: number[]; sheets: Record<string, Sheet> }
const z = new ZMem(new Uint8Array(readFileSync(cfg.story)))
const all = z.children(cfg.roomsParent).filter(r => !(cfg.skip || []).includes(r))
const claimed = new Set<number>()
for (const s of Object.values(cfg.sheets)) if (s.rooms !== 'rest') for (const r of s.rooms) claimed.add(r)

const slug = (s: string) => s.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const out: Record<string, any> = {}
for (const r of all) {
  let id = slug(z.name(r))
  if (all.filter(q => slug(z.name(q)) === id).length > 1) id = `${id}-${r}`
  out[r] = { id, name: z.name(r), map: null }
}

const [CW, CH] = cfg.cell
for (const [layer, s] of Object.entries(cfg.sheets)) {
  const rooms = s.rooms === 'rest' ? all.filter(r => !claimed.has(r)) : s.rooms.filter(r => all.includes(r))
  if (s.rooms !== 'rest') for (const r of s.rooms) if (!all.includes(r)) console.error(`  ${layer}: room ${r} is not a room`)
  const edges: LEdge[] = []
  for (const r of rooms) for (const e of decodeExits(z, r, cfg.exits)) if (e.to && rooms.includes(e.to)) edges.push({ a: r, b: e.to, dir: e.dir })
  const fixed = new Map<number, Cell>(Object.entries(s.fixed || {}).map(([k, v]) => [+k, { x: v[0], y: v[1] }]))
  // Try a few seeds and keep the cleanest drawing.
  let best: Map<number, Cell> | null = null, bestScore = Infinity, bestParts = { crossings: 0, through: 0, bent: 0 }
  for (let t = 0; t < 6; t++) {
    const pos = planLayout(rooms, edges, { fixed, root: s.root ?? rooms[0], seed: (s.seed ?? 1) + t * 101, effort: s.effort ?? 1 })
    const sc = layoutScore(pos, edges)
    const total = sc.crossings * 3 + sc.through * 8 + sc.bent
    if (total < bestScore) { best = pos; bestScore = total; bestParts = sc }
  }
  const xs = [...best!.values()].map(c => c.x), ys = [...best!.values()].map(c => c.y)
  const ox = fixed.size ? 0 : Math.min(...xs), oy = fixed.size ? 0 : Math.min(...ys)
  for (const [r, c] of best!) out[r].map = { x: +((c.x - ox) * CW).toFixed(2), y: +((c.y - oy) * CH).toFixed(2), layer }
  console.error(`${layer}: ${rooms.length} rooms, ${edges.length} exits; crossings ${bestParts.crossings}, lines through rooms ${bestParts.through}, bent ${bestParts.bent}`)
  if (previewDir) {
    mkdirSync(previewDir, { recursive: true })
    const U = 56, W = (Math.max(...xs) - Math.min(...xs) + 2) * CW * U, H = (Math.max(...ys) - Math.min(...ys) + 2) * CH * U
    const px = (r: number) => (best!.get(r)!.x - Math.min(...xs) + 1) * CW * U, py = (r: number) => (best!.get(r)!.y - Math.min(...ys) + 1) * CH * U
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" style="background:#12161f;font:600 10px sans-serif">`
    for (const e of edges) svg += `<line x1="${px(e.a)}" y1="${py(e.a)}" x2="${px(e.b)}" y2="${py(e.b)}" stroke="#6f7c98" stroke-width="1.5"/>`
    for (const r of rooms) svg += `<rect x="${px(r) - 46}" y="${py(r) - 17}" width="92" height="34" rx="5" fill="#1d2433" stroke="#6f7c98"/><text x="${px(r)}" y="${py(r) + 4}" fill="#ddd" text-anchor="middle">${z.name(r).slice(0, 16)} ${r}</text>`
    writeFileSync(`${previewDir}/${layer}.svg`, svg + '</svg>')
  }
}
const unplaced = all.filter(r => !out[r].map)
if (unplaced.length) console.error(`unplaced: ${unplaced.map(r => `${r} ${z.name(r)}`).join(', ')}`)
writeFileSync(outFile, JSON.stringify(out, null, 1))
