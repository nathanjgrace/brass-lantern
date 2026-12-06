import { useEffect, useRef } from 'preact/hooks'
import type { GameController, Entry } from './controller.ts'

const STYLE: Record<string, string> = { emphasized: 'em', subheader: 'strong', alert: 'strong em', preformatted: 'mono', user1: 'mono strong', user2: 'mono em', note: 'mono strong em' }

export function Transcript({ ctl }: { ctl: GameController }) {
  const entries = ctl.entries.value
  const scroller = useRef<HTMLDivElement>(null)
  const lastId = entries.length ? entries[entries.length - 1].id : 0
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    // Show the newest turn from its first line; if it is taller than the view, the reader scrolls on.
    const turn = el.querySelector('.turn-latest') as HTMLElement | null
    const bottom = el.scrollHeight - el.clientHeight
    const top = turn ? Math.min(bottom, turn.offsetTop - 12) : bottom
    el.scrollTo({ top: Math.max(el.scrollTop, top), behavior: 'smooth' })
  }, [lastId])
  const last = entries[entries.length - 1]
  const question = last?.prompt && last.prompt !== '>' ? last.prompt.replace(/\s*>$/, '') : null
  return (
    <div class="stream" ref={scroller} role="log" aria-live="polite">
      <div class="stream-inner">
        {entries.map((e, i) => <Turn e={e} key={e.id} latest={i === entries.length - 1} />)}
        {question && <p class="question">{question}</p>}
      </div>
    </div>
  )
}

function Turn({ e, latest }: { e: Entry; latest: boolean }) {
  return (
    <article class={`turn ${latest ? 'turn-latest' : ''}`}>
      {e.command !== undefined && <div class="cmd"><span class="cmd-caret">›</span>{e.command || <em>(enter)</em>}</div>}
      {e.paras.map((p, i) => p.heading
        ? <h3 class="room-heading" key={i}>{p.text}</h3>
        : <p class={`para ${STYLE[p.style] || ''}`} key={i}>{p.spans ? p.spans.map((x, k) => STYLE[x.style] ? <span class={STYLE[x.style]} key={k}>{x.t}</span> : x.t) : p.text}</p>)}
      {e.moved && <div class="moved"><span>{e.moved.name}</span></div>}
      {e.scoreDelta ? <div class={`score-note ${e.scoreDelta < 0 ? 'neg' : ''}`}>{e.scoreDelta > 0 ? '+' : ''}{e.scoreDelta} points</div> : null}
      {e.note && <p class="aside">{e.note}</p>}
    </article>
  )
}
