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
  /** Scene recipe for the scene kit when there is no finished art (see src/ui/scene). */
  scene?: SceneRecipe
  /** One line of flavour for the scene card, written fresh (never the game's own text). */
  caption?: string
  /** Pictures for particular states of the room (the rug moved, the door open); first match wins. */
  variants?: { when: Condition; art: string }[]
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
  /**
   * Where the current room's description comes from. 'look' (default): a LOOK run on a
   * throwaway copy of the machine each turn, so it is always current and costs no move.
   * 'box': the game draws its own description window (Beyond Zork's enhanced mode).
   */
  description?: { source: 'look' | 'box'; command?: string }
  /**
   * Name what you carry as the game's own inventory listing does (names change as you learn
   * what things are). The command is run on a throwaway copy each turn; `source` says where
   * the game prints the listing ('box': its own window, as Beyond Zork does).
   */
  inventory?: { command: string; source?: 'text' | 'box' }
  /** Whether the map may draw exits the player has not tried yet. Off unless the game itself shows them. */
  map?: {
    showUnexploredExits?: boolean
    /** 'native': follow the game's own map data (Beyond Zork), so the layout always matches the game's. */
    source?: 'planned' | 'native'
    upProp?: number; downProp?: number
  }
  /** Glyph bitmaps for font 3 (8 bytes per glyph, keyed by character code), if the game uses it. */
  font3?: string
  memory: {
    player: number
    /** Where the room's displayed name comes from when its object name is a placeholder: the game's own status line. */
    roomNameFrom?: 'status'
    /** True once the story proper has begun (after title screens and character setup). Default: always. */
    started?: Condition
    location: Source
    score?: Source
    maxScore?: number
    moves?: Source
    roomsParent: number
    exits: ExitSpec
    attrs: {
      visited?: number; open?: number; container?: number; creature?: number; takeable?: number
      scenery?: number; invisible?: number; lightSource?: number; lit?: number; weapon?: number
      worn?: number; wielded?: number
    }
    /** Objects that hold things not physically present (global scenery). */
    ignoreParents?: number[]
    /** Extra numbers for the top bar (Beyond Zork's zorkmids). */
    /** Counters shown in the bar; `carried` ones (money) show with what you carry instead. */
    meters?: { label: string; source: Source; carried?: boolean }[]
    /** Player stats (Beyond Zork), each with an optional maximum. */
    stats?: { id: string; label: string; source: Source; max?: Source }[]
  }
  regions?: Record<string, { name: string; tint?: string; scene?: SceneRecipe; art?: string }>
  layers?: Record<string, { name: string; decor?: Decor[] }>
  rooms: Record<string, RoomInfo>
  objects: Record<string, ObjectInfo>
  hints?: { sections: HintSection[] }
  /** Map sheet names for rooms the game names only when it generates them, by displayed name. */
  nameRegion?: Record<string, string>
  /** Pictures for rooms the game names only when it generates them, by displayed name. */
  nameArt?: Record<string, string>
  /** The game's printed matter, for the player to browse (the manual, the lore booklet). */
  documents?: { title: string; file: string; note?: string }[]
  /** Where artwork lives, relative to the pack. */
  artBase?: string
}

/** A scene drawn from the kit: a backdrop, layered scenery and props, tinted by time of day. */
export type SceneRecipe = {
  backdrop: string
  /** Kit pieces, back to front. A bare name, or a placed piece. */
  items?: (string | { use: string; x?: number; y?: number; s?: number; flip?: boolean })[]
  sky?: 'dawn' | 'day' | 'dusk' | 'night' | 'storm' | 'none'
  seed?: number
}

export type Decor = { type: 'house' | 'river' | 'label'; x: number; y: number; w?: number; h?: number; text?: string; points?: number[][] }
