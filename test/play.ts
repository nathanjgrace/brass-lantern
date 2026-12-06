// Test helper: run a story headlessly through the same Story class the browser uses.
import { readFileSync } from 'node:fs'
import { Story, type Snapshot } from '../src/engine/story.ts'
import type { ZMem } from '../src/zmachine/zmem.ts'

export type Turn = { text: string; z: ZMem; input: string }

/** Play `commands` in order; resolves with one Turn per input request (the first is the opening). */
export function play(storyPath: string, commands: string[], opts: { cols?: number; snapshot?: Snapshot; onSnap?: (s: Snapshot | null) => void; bytes?: Uint8Array } = {}): Promise<{ turns: Turn[]; story: Story }> {
  return new Promise((resolve, reject) => {
    const queue = commands.slice()
    const turns: Turn[] = []
    let buf = ''
    const story: Story = new Story(opts.bytes || new Uint8Array(readFileSync(storyPath)), {
      text: (_w, paras, _clear) => { for (const p of paras) buf += (p.append ? '' : '\n') + p.runs.map(r => r.text).join('') },
      error: m => reject(new Error(m)),
      turn: (req, z, snap) => {
        opts.onSnap?.(snap)
        turns.push({ text: buf, z, input: req.type }); buf = ''
        const next = queue.shift()
        if (next === undefined) return resolve({ turns, story })
        setImmediate(() => (req.type === 'char' ? story.key(next) : story.send(next)))
      },
    }, { cols: opts.cols ?? 100, snapshot: opts.snapshot, ephemeral: true })
  })
}
