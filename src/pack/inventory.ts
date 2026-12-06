// What the game calls each thing you carry, right now. Games rename things as you learn
// about them (a "gray potion" becomes what it turned out to be), and those names live in
// the game's code, not its object table. So the interface asks the game for its inventory
// on a throwaway copy and gives each object the phrase the game used for it.
import type { Thing } from './state.ts'

const WORDS = (s: string) => s.toLowerCase().match(/[a-z0-9'-]+/g) || []
const ARTICLE = /^(?:an?|the|some|your|a pair of)\s+/i

/** The noun phrases of an inventory listing, in the order the game gave them. */
export function inventoryPhrases(lines: string[]): string[] {
  const out: string[] = []
  for (const line of lines) for (const sentence of line.split(/(?<=[.!?:])\s+/)) {
    let s = sentence.trim().replace(/[.!?:]+$/, '')
    const verb = s.match(/\b(?:carrying|holding|wearing|wielding|contains?)\b\s*/i) || s.match(/\b(?:has|have|is|are)\b\s*/i)
    if (verb) s = s.slice(verb.index! + verb[0].length)
    for (const part of s.split(/\s*,\s*(?:and\s+)?|\s+and\s+/)) {
      const phrase = part.trim().replace(ARTICLE, '')
      if (phrase) out.push(phrase)
    }
  }
  return out
}

/** Give each thing the game's current phrase for it (`shown`), matching by shared words, then by order. */
export function nameInventory(lines: string[], things: Thing[]): void {
  const flat = (ts: Thing[]): Thing[] => ts.flatMap(t => [t, ...flat(t.contents)])
  const left = flat(things)
  for (const phrase of inventoryPhrases(lines)) {
    const words = new Set(WORDS(phrase.replace(/\(.*?\)/g, '')))
    let best = -1, score = 0
    left.forEach((t, i) => {
      const own = new Set([...WORDS(t.name), ...WORDS(t.info?.name || '')])
      const sc = [...own].filter(w => words.has(w)).length
      if (sc > score) { score = sc; best = i }
    })
    if (best < 0) continue
    left[best].shown = phrase.charAt(0).toUpperCase() + phrase.slice(1)
    left.splice(best, 1)
  }
}
