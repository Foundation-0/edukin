/**
 * The law of the singing crystals, and nothing else: no picture, no clock, no dice.
 * Same stone, same thickness: a bar held at one end sounds at 196 (84 / free)² Hz, where free is the length that can move. Half as long, four times as fast.
 * A hanging crystal is one weight that swings in its own time. Small pushes build up in it only when they come in that same time, so equal lengths answer each other.
 * For the eye all swinging is shown 130 times slower than it sounds.
 */
export const TALL = 84, LOWEST = 196, SLOW = 130, Q = 6, ENOUGH = 0.4, LONG = 0.8, FADE = 2.5, HUSH = 0.25, HAND = 0.25, TAP = 0.6, LEAST = 24
export const pitch = (free: number) => LOWEST * (TALL / free) ** 2
/** One on the floor. free: how much of it moves; push: how strongly it sounds, 0 to 1; turn: where it is in its swing. */
export interface Voice { length: number; free: number; push: number; turn: number; state: 'quiet' | 'touched' | 'rings' | 'hushes'; t: number; hand: number }
/** One that hangs. x, v: its swing, 1 is the size of the push; swing: part of the widest it can do, 0 to 1; kept: seconds above enough. */
export interface Answer { length: number; x: number; v: number; swing: number; kept: number; lit: boolean }
const DT = 1 / 1000, TAU = Math.PI * 2
export function makeSong(floor: readonly number[], hang: readonly number[]) {
  const voices: Voice[] = floor.map((length) => ({ length, free: length, push: 0, turn: 0, state: 'quiet', t: 0, hand: 0 }))
  const answers: Answer[] = hang.map((length) => ({ length, x: 0, v: 0, swing: 0, kept: 0, lit: false }))
  let left = 0
  const tick = (woken: number[]) => {
    let force = 0
    for (const s of voices) {
      if (s.state === 'quiet') continue; s.t += DT
      if (s.state === 'touched') { s.push = 1; s.free = s.t < HAND ? s.length : Math.min(s.length, Math.max(LEAST, s.length - s.hand)) }
      else if (s.state === 'rings') s.push = Math.exp(-s.t / FADE); else s.push = Math.exp(-s.t / HUSH)
      if (s.push < 0.01) { s.push = 0; s.state = 'quiet'; s.free = s.length; continue }
      s.turn = (s.turn + (TAU * pitch(s.free) * DT) / SLOW) % TAU; force += s.push * Math.sin(s.turn)
    }
    answers.forEach((a, i) => {
      const w = (TAU * pitch(a.length)) / SLOW; a.v += (w * w * force - (w / Q) * a.v - w * w * a.x) * DT; a.x += a.v * DT; a.swing = Math.hypot(a.x, a.v / w) / Q
      if (a.swing >= ENOUGH) { a.kept += DT; if (a.kept >= LONG && !a.lit) { a.lit = true; woken.push(i) } } else a.kept = 0
    })
  }
  return {
    voices, answers,
    /** A finger comes: the whole crystal sounds at once, from root to tip. hand: how high above the root it lies. */
    touch(i: number, hand: number) { const s = voices[i]; for (const o of voices) if (o !== s && o.state === 'touched') this.lift(voices.indexOf(o)); s.state = 'touched'; s.t = 0; s.hand = hand; s.free = s.length; s.push = 1 },
    /** It stays, and may slide: after a quarter of a second only what is above it can move. */
    slide(i: number, hand: number) { voices[i].hand = hand },
    /** It goes. Before six tenths of a second it was only a slow tap, and the whole crystal rings on. */
    lift(i: number) { const s = voices[i]; if (s.state !== 'touched') return; const tap = s.t < TAP; s.state = tap ? 'rings' : 'hushes'; s.t = 0; if (tap) s.free = s.length },
    /** Whether a hand lies on it now. */
    held: (i: number) => voices[i].state === 'touched' && voices[i].t >= HAND,
    /** A hanging one is touched itself: it gives a small swing, too small to light it. */
    pluck(j: number) { const a = answers[j], w = (TAU * pitch(a.length)) / SLOW; if (a.swing < 0.24) { a.v = w * Q * 0.24; a.x = 0 } },
    /** Time goes on. Gives the numbers of those that have just lit. */
    step(dt: number): number[] { const woken: number[] = []; left += Math.min(dt, 0.25); while (left >= DT) { left -= DT; tick(woken) } return woken },
  }
}
export type Song = ReturnType<typeof makeSong>
