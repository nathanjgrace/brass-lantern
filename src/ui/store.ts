// Small persistent stores. Settings and hint progress are tiny and synchronous
// (localStorage); saved games are large and go to IndexedDB.
import { signal, effect } from '@preact/signals'

export type Settings = {
  /** 'modern': the enriched interface. 'classic': only what the original game drew. */
  display: 'modern' | 'classic'
  /** Which machine the classic display imitates. */
  system: string
  theme: 'auto' | 'dark' | 'light'
  /** Suggested commands are off unless the player turns them on; each use counts as a hint. */
  suggestions: boolean
  /** Draw exits the player has not tried on the map. null = the pack's default. */
  mapExits: boolean | null
  /** Scan lines and phosphor glow in the original display. Off unless the player asks for them. */
  scanlines: boolean
  textScale: number
  /** The game's own beeps and boops. */
  sound: boolean
}

const DEFAULTS: Settings = { display: 'modern', system: 'amiga', theme: 'auto', suggestions: false, mapExits: null, scanlines: false, textScale: 1, sound: true }

function load<T>(key: string, fallback: T): T {
  try { const s = localStorage.getItem(key); return s ? { ...fallback, ...JSON.parse(s) } : fallback } catch { return fallback }
}
export function saveLocal(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }
export function loadLocal<T>(key: string, fallback: T): T {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback } catch { return fallback }
}

export const settings = signal<Settings>(load('bl:settings', DEFAULTS))
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) { settings.value = { ...settings.value, [k]: v } }
effect(() => saveLocal('bl:settings', settings.value))

// ---- IndexedDB key-value store for saved games --------------------------------
let dbp: Promise<IDBDatabase> | null = null
function db(): Promise<IDBDatabase> {
  if (!dbp) dbp = new Promise((resolve, reject) => {
    const r = indexedDB.open('brass-lantern', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('saves')
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
  return dbp
}
function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(d => new Promise<T>((resolve, reject) => {
    const req = fn(d.transaction('saves', mode).objectStore('saves'))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }))
}
export const saves = {
  get: <T,>(key: string) => tx<T | undefined>('readonly', s => s.get(key)).catch(() => undefined),
  set: (key: string, v: unknown) => tx('readwrite', s => s.put(v, key)).then(() => true, () => false),
  del: (key: string) => tx('readwrite', s => s.delete(key)).then(() => true, () => false),
  keys: (prefix: string) => tx<IDBValidKey[]>('readonly', s => s.getAllKeys())
    .then(k => k.map(String).filter(x => x.startsWith(prefix)), () => [] as string[]),
}
