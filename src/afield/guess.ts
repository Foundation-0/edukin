// The guess about two rocks, on Afield's ground, where a place is `x` and `z`. The rules are in src/close/.
import { pairOf, type Guess as AnyGuess } from '../close/guess'
import type { Air, Rock } from './game'

export * from '../close/guess'
export type Guess = AnyGuess<Rock>

/** The nearest dark and pale rock that stand together in one Sun and now differ enough to feel. */
export function sunPair(rocks: readonly Rock[], air: Air, at: { x: number; z: number }, within = Infinity) {
  const p = pairOf(rocks, air, (r) => [r.x, r.z], [at.x, at.z], within)
  return p && { dark: p.dark, pale: p.pale, x: p.mid[0], z: p.mid[1], far: p.far }
}
