import { useEffect, useRef } from 'preact/hooks'
import type { GameController, Entry } from './controller.ts'

export function Transcript({ ctl }: { ctl: GameController }) {
  const entries = ctl.entries.value
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [entries.length])
  return (
    <div class="transcript" role="log" aria-live="polite">
      <div class="transcript-inner">
        {entries.map((e, i) => <Turn e={e} key={e.id} first={i === 0} latest={i === entries.length - 1} />)}
        <div ref={end} />
      </div>
    </div>
  )
}

function Turn({ e, first, latest }: { e: Entry; first: boolean; latest: boolean }) {
  return (
    <article class={`turn ${latest ? 'turn-latest' : ''} ${first ? 'turn-first' : ''}`}>
      {e.command !== undefined && <div class="cmd"><span class="cmd-caret">›</span>{e.command || <em>(enter)</em>}</div>}
      {e.paras.map((p, i) =>
        p.heading
          ? <h3 class="room-heading" key={i}>{p.text}</h3>
          : <p class={`para style-${p.style}`} key={i}>{p.text}</p>)}
      {e.scoreDelta ? <div class={`score-note ${e.scoreDelta < 0 ? 'neg' : ''}`}>{e.scoreDelta > 0 ? '+' : ''}{e.scoreDelta} points</div> : null}
    </article>
  )
}
