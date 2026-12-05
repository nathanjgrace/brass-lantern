// The data pack: everything the interface knows about one game that the story file does
// not say itself. See docs/DATA-PACK.md for the format and the reasoning.
import type { ExitSpec } from './exits.ts'

/** A place to read a number from memory. */
export type Source =
  | { global: number; signed?: boolean }
  | { addr: number | string; size?: 1 | 2; signed?: boolean }
  | { prop: number; obj?: string | number; signed?: boolean }
  | { const: number }

export type Condition =
  | { all: Condition[] } | { any: Condition[] } | { not: Condition }
  | { here: string | string[] }                 // player is in this room
  | { visited: string }                         // room visited (game's own bit, or seen by the app)
  | { seen: string }                            // object has been in view
  | { carrying: string }                        // object is held, at any depth
  | { in: [string, string] }                    // object's direct parent
  | { within: [string, string] }                // object inside container at any depth
  | { attr: [string, number] } | { open: string }
  | { value: Source; op: Op; to: number }       // compare a number from memory
  | { score: [Op, number] } | { moves: [Op, number] }
  | { flag: string }                            // an app-side flag set by a hint or event

export type Op = '==' | '!=' | '<' | '<=' | '>' | '>='

export type RoomInfo = {
  id: string
  name: string
  /** Display name when it differs from the game's short name. */
  title?: string
  region?: string
  map?: { x: number; y: number; layer: string } | null
  art?: string
  /** One line of flavour for the scene card, written fresh (never the game's own text). */
  caption?: string
  /** Layout came from tools/bootstrap-pack.ts and has not been curated. */
  auto?: boolean
  dark?: boolean
}

export type ObjectKind = 'item' | 'treasure' | 'creature' | 'scenery' | 'door' | 'container' | 'vehicle'

export type ObjectInfo = {
  id: string
  name: string
  title?: string
  kind: ObjectKind
  art?: string
  caption?: string
  /** For creatures: stats to show live. */
  stats?: { label: string; source: Source; max?: number | Source; hint?: string }[]
  /** Art or caption variants chosen by condition, first match wins. */
  variants?: { when: Condition; art?: string; caption?: string; title?: string }[]
  /** Hide from panels (scenery the game never lists). */
  hidden?: boolean
}

export type HintQuestion = {
  id: string
  q: string
  /** The puzzle is in play: show the question. */
  when: Condition
  /** The puzzle is solved: the question dims and moves to the bottom. */
  done?: Condition
  /** Graduated clues, vaguest first. Stored rot13 in the file so a casual look spoils nothing. */
  clues: string[]
}

export type HintSection = { id: string; title: string; questions: HintQuestion[] }

export type Pack = {
  format: 'mif-pack/1'
  id: string
  title: string
  subtitle?: string
  story: {
    file?: string
    source: 'bundled' | 'player-supplied'
    release: number
    serial: string
    licence?: string
    /** Lines typed or keys pressed before play starts (e.g. Beyond Zork's character setup). */
    startup?: string[]
  }
  screen?: { cols?: number; rows?: number }
  memory: {
    player: number
    location: Source
    score?: Source
    maxScore?: number
    moves?: Source
    roomsParent: number
    exits: ExitSpec
    attrs: {
      visited?: number; open?: number; container?: number; creature?: number; takeable?: number
      scenery?: number; invisible?: number; lightSource?: number; lit?: number; weapon?: number
    }
    /** Objects that hold things not physically present (global scenery). */
    ignoreParents?: number[]
    /** Player stats (Beyond Zork), each with an optional maximum. */
    stats?: { id: string; label: string; source: Source; max?: Source }[]
  }
  regions?: Record<string, { name: string; tint?: string }>
  layers?: Record<string, { name: string; decor?: Decor[] }>
  rooms: Record<string, RoomInfo>
  objects: Record<string, ObjectInfo>
  hints?: { sections: HintSection[] }
  /** Where artwork lives, relative to the pack. */
  artBase?: string
}

export type Decor = { type: 'house' | 'river' | 'label'; x: number; y: number; w?: number; h?: number; text?: string; points?: number[][] }
