// Exit decoding: turn a room's direction properties into exits. Formats differ by compiler
// and game, so the pack names the format; each decoder reads memory only.
import type { ZMem } from '../zmachine/zmem.ts'

export type Exit = {
  dir: string
  /** Destination room object, or 0 when the exit only prints a message or runs code. */
  to: number
  kind: 'open' | 'door' | 'conditional' | 'blocked' | 'special'
  /** For doors: the door object. For conditional exits: the global that opens it. */
  door?: number
  flag?: number
  /** Whether the player can pass right now, as far as memory says. */
  passable: boolean
}

export type ExitSpec = {
  format: 'zil-v3' | 'bz-table'
  /** Property number -> direction id (n, ne, e, se, s, sw, w, nw, u, d, in, out, land). */
  props: Record<string, string>
  /** Attribute that marks a door open (ZIL OPENBIT). */
  openAttr?: number
}

export function decodeExits(z: ZMem, room: number, spec: ExitSpec): Exit[] {
  const out: Exit[] = []
  const props = z.propList(room)
  for (const [numStr, dir] of Object.entries(spec.props)) {
    const p = props.get(+numStr)
    if (!p) continue
    const [a, len] = p
    if (spec.format === 'bz-table') {
      // Beyond Zork: a word pointing to a table whose first byte is the exit type.
      if (len !== 2) continue
      const t = z.w(a)
      if (!t) continue
      // Type in the high byte: 1 none, 2 plain, 3 plain with a message, 4 run by code,
      // 5 door, 6 refusal message, 7 one-way, 8 shadow, 9 refusal by code.
      const type = z.b(t)
      if (type === 2 || type === 3 || type === 7) {
        const to = z.w(t + 2)
        if (to) out.push({ dir, to, kind: 'open', passable: true })
      } else if (type === 5) {
        const to = z.w(t + 2), door = z.w(t + 4)
        const open = spec.openAttr !== undefined && door ? z.attr(door, spec.openAttr) : true
        if (to) out.push({ dir, to, kind: 'door', door, passable: open })
      } else if (type === 4) out.push({ dir, to: 0, kind: 'special', passable: false })
      continue
    }
    // ZIL v3 exits: sizes 1 UEXIT, 2 NEXIT, 3 FEXIT, 4 CEXIT, 5 DEXIT.
    const v3 = true
    const obj = (at: number) => (v3 ? z.b(at) : z.w(at))
    const os = v3 ? 1 : 2                               // size of an object number
    if (len === os) {                                   // UEXIT: plain
      out.push({ dir, to: obj(a), kind: 'open', passable: true })
    } else if (len === 2 && v3) {                       // NEXIT: message only
      out.push({ dir, to: 0, kind: 'blocked', passable: false })
    } else if (len === 3 && v3) {                       // FEXIT: routine decides
      out.push({ dir, to: 0, kind: 'special', passable: false })
    } else if (len === os + 3) {                        // CEXIT: room, flag global, message
      const to = obj(a), flag = z.b(a + os)
      out.push({ dir, to, kind: 'conditional', flag, passable: z.glob(flag - 16) !== 0 })
    } else if (len === 2 * os + 3 || len === 2 * os + 2) { // DEXIT: room, door, message
      const to = obj(a), door = obj(a + os)
      const open = spec.openAttr !== undefined ? z.attr(door, spec.openAttr) : true
      out.push({ dir, to, kind: 'door', door, passable: open })
    } else {
      out.push({ dir, to: 0, kind: 'special', passable: false })
    }
  }
  return out
}
