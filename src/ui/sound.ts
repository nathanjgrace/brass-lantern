// The Z-machine's two built-in sounds: 1 is a high beep, 2 a low boop. Each machine made
// them its own way, so each look gets its own voice: a square-wave PC speaker, the Apple's
// click-buzz, the softer tones of the Amiga and Macintosh, a terminal bell.
import { settings } from './store.ts'

type Voice = { wave: OscillatorType; hi: number; lo: number; ms: number; gain: number }
const VOICES: Record<string, Voice> = {
  pdp10: { wave: 'square', hi: 2000, lo: 1000, ms: 180, gain: 0.05 },      // VT100 bell
  trs80: { wave: 'square', hi: 1400, lo: 500, ms: 120, gain: 0.05 },
  apple2: { wave: 'square', hi: 1000, lo: 500, ms: 100, gain: 0.06 },      // the 1 kHz speaker beep
  atari800: { wave: 'square', hi: 1250, lo: 420, ms: 140, gain: 0.05 },
  c64: { wave: 'triangle', hi: 1320, lo: 330, ms: 170, gain: 0.12 },
  ibmpc: { wave: 'square', hi: 800, lo: 330, ms: 160, gain: 0.05 },        // PC speaker
  mac: { wave: 'sine', hi: 1000, lo: 420, ms: 160, gain: 0.14 },
  atarist: { wave: 'square', hi: 1100, lo: 380, ms: 140, gain: 0.04 },
  amiga: { wave: 'triangle', hi: 1050, lo: 262, ms: 200, gain: 0.16 },
  unix: { wave: 'sine', hi: 880, lo: 440, ms: 120, gain: 0.1 },
  modern: { wave: 'sine', hi: 880, lo: 330, ms: 150, gain: 0.08 },
}

let ctx: AudioContext | null = null

/** Play Z-machine sound 1 (beep) or 2 (boop). Other numbers are sampled sounds we do not have. */
export function playSound(number: number) {
  const s = settings.value
  if (!s.sound || (number !== 1 && number !== 2)) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const v = VOICES[s.display === 'classic' ? s.system : 'modern'] || VOICES.modern
    const t = ctx.currentTime
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = v.wave
    osc.frequency.value = number === 1 ? v.hi : v.lo
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(v.gain, t + 0.008)
    gain.gain.setValueAtTime(v.gain, t + v.ms / 1000 - 0.02)
    gain.gain.linearRampToValueAtTime(0, t + v.ms / 1000)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t); osc.stop(t + v.ms / 1000 + 0.02)
  } catch { /* no audio available */ }
}
