/**
 * The fixed physics step. A drawn frame can be any length, but physics only ever advances in whole steps of
 * `H` seconds, on a sim clock of `tick * H`. That keeps every run repeatable.
 */
import { H, MAX_STEPS } from './units'

export interface Stepper {
  /** Real seconds waiting to be turned into steps. */
  acc: number
  /** Whole steps run so far. */
  tick: number
  /** Steps the latest frame ran. */
  last: number
}

/**
 * A frame this close to `H` counts as one step, so a 59.94 Hz screen never beats against the 60 Hz step.
 * A game choice: 2 ms takes in screens from about 54 to 68 Hz and a little timer jitter. It must stay narrow.
 * A wider band would also catch 50, 72 and 75 Hz screens, and their world would then run slow or fast,
 * because every frame would count as one sixtieth of a second whatever its real length.
 */
const SNAP = 0.002

export function stepper(): Stepper {
  return { acc: 0, tick: 0, last: 0 }
}

/** How many H steps to run for this frame (0..MAX_STEPS). Advances tick. */
export function advance(s: Stepper, real: number): number {
  let n: number
  if (!(real > 0)) {
    // No time passed (or a broken clock reading): nothing to run.
    n = 0
  } else if (Math.abs(real - H) < SNAP) {
    // Vsync snap: exactly one step, and the waiting time is left alone.
    n = 1
  } else {
    s.acc += real
    n = Math.min(MAX_STEPS, Math.floor(s.acc / H))
    s.acc -= n * H
    // Still more than a step waiting after the cap: drop the backlog. The world slows down rather than spiralling.
    if (s.acc > H) s.acc = 0
  }
  s.last = n
  s.tick += n
  return n
}

/** Sim seconds so far. */
export const simTime = (s: Stepper): number => s.tick * H
