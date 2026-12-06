import { useState } from 'preact/hooks'
import type { GameController } from './controller.ts'
import type { ObjectInfo } from '../pack/types.ts'
import { evaluate } from '../pack/state.ts'

/** Pick an object's art, title and caption, honouring variants whose condition holds. */
export function look(ctl: GameController, info: ObjectInfo | undefined, fallbackName: string) {
  let art = info?.art, caption = info?.caption, title = info?.title || cap(info?.name || fallbackName)
  for (const v of info?.variants || []) {
    if (evaluate(v.when, ctl.story.z, ctl.idx, ctl.tracker)) {
      art = v.art ?? art; caption = v.caption ?? caption; title = v.title ?? title
      break
    }
  }
  return { art: ctl.artUrl(art), caption, title }
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Artwork, or a monogram tile in the same style when the pack has none (or it fails to load). */
export function ArtTile({ src, name, kind, size = 'md' }: { src?: string; name: string; kind: string; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' }) {
  const [failed, setFailed] = useState<string | null>(null)
  if (src && failed !== src) return <div class={`art art-${size} art-${kind}`}><img src={src} alt="" draggable={false} onError={() => setFailed(src)} /></div>
  const letter = name.replace(/^(a|an|the|small|brass|large|pair of)\s+/i, '').charAt(0).toUpperCase()
  return <div class={`art art-${size} art-${kind} art-placeholder`}><span>{letter}</span></div>
}
