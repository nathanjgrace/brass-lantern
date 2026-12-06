// A minimal non-streaming Dialog for glkapi.js: save files, transcripts and command scripts
// as byte arrays, kept in a Map and mirrored to localStorage when it is available.

type Ref = { filename: string; usage: string; gameid: string }

const PREFIX = 'mif:file:'
const key = (r: Ref) => `${PREFIX}${r.gameid}:${r.usage}:${r.filename}`

export function createDialog(ephemeral = false) {
  const mem = new Map<string, number[]>()
  const ls: Storage | null = ephemeral ? null : (() => { try { return globalThis.localStorage ?? null } catch { return null } })()
  const load = (k: string): number[] | null => {
    if (mem.has(k)) return mem.get(k)!
    try { const s = ls?.getItem(k); if (s) { const v = JSON.parse(s); mem.set(k, v); return v } } catch { /* no storage */ }
    return null
  }
  return {
    streaming: false,
    file_clean_fixed_name: (name: string) => name.replace(/[^\w.-]/g, '_') || 'file',
    file_construct_ref: (filename: string, usage: string, gameid = ''): Ref => ({ filename, usage, gameid }),
    file_construct_temp_ref: (usage: string): Ref => ({ filename: `_temp${Date.now()}`, usage, gameid: '' }),
    file_ref_exists: (ref: Ref) => load(key(ref)) !== null,
    file_read: (ref: Ref) => { const v = load(key(ref)); return v ? v.slice() : null },
    file_write: (ref: Ref, content: string | number[], israw?: boolean) => {
      const arr = typeof content === 'string' ? Array.from(content, c => c.charCodeAt(0)) : Array.from(content)
      void israw
      mem.set(key(ref), arr)
      try { ls?.setItem(key(ref), JSON.stringify(arr)) } catch { /* quota or private mode */ }
      return true
    },
    file_remove_ref: (ref: Ref) => { mem.delete(key(ref)); try { ls?.removeItem(key(ref)) } catch { /* */ } },
    /** Save files for a game, newest first. */
    list(gameid: string) {
      const out: string[] = []
      try { for (let i = 0; ls && i < ls.length; i++) { const k = ls.key(i)!; if (k.startsWith(`${PREFIX}${gameid}:save:`)) out.push(k.split(':').pop()!) } } catch { /* */ }
      for (const k of mem.keys()) if (k.startsWith(`${PREFIX}${gameid}:save:`)) out.push(k.split(':').pop()!)
      return [...new Set(out)]
    },
  }
}
