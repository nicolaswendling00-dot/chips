import { retrouver } from './donnees'
let ctx: AudioContext | undefined
function note(f: number, d = 0, dur = .12, type: OscillatorType = 'triangle') {
  if (!retrouver('son', true)) return
  try {
    ctx ??= new AudioContext()
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + d
    o.type = type; o.frequency.value = f
    g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + dur)
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur)
  } catch { /* pas de son sur cet appareil */ }
}
export const sons = {
  bon: (p: number) => [0, 4, 7, 12, 16].slice(0, p).forEach((n, i) => note(392 * 2 ** (n / 12), i * .07)),
  non: () => note(140, 0, .16, 'square'),
  tic: () => note(900, 0, .05),
  depart: () => { note(523); note(784, .12, .2) },
  fin: () => [0, 4, 7, 12].forEach((n, i) => note(330 * 2 ** (n / 12), i * .1, .25)),
  chips: () => { note(220, 0, .2, 'sawtooth'); note(208, .1, .25, 'sawtooth') },
}
