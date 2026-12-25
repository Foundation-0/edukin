// "Which one is warmer?" A guess that is made with the feet: two rocks sit in one Sun, a dark one and a pale one, a
// kin asks which is warmer, and the rock the child walks to and hugs first is the answer. Nothing here says right or
// wrong. The rocks do, once both have been hugged. Rules only: no drawing, and nothing about the map the rocks lie on.
import type { Body, Weather } from './rules'

/** A rock, as far as the guess cares. A game may use its own, with anything else on it. */
export interface Stone {
  body: Body
  /** Something else than the Sun warms it, such as a spring: then it is no part of the question. */
  fed?: number
}
/** A place on the ground: any two numbers, as long as they are map units and always the same two. */
export type Spot = readonly [number, number]

export type Shade = 'dark' | 'pale'
export interface Guess<S extends Stone = Stone> {
  dark: S
  pale: S
  /** The one hugged first: that is the guess. */
  first?: Shade
  /** What each was when the kin first touched it, degrees C. */
  felt: Partial<Record<Shade, number>>
  /** Seconds the hero has been far from both. */
  away: number
}

/** A rock at least this dark, or at most this pale, belongs to the question at all. */
export const DARK = 0.75,
  PALE = 0.45,
  /** The two have to differ by this much to be felt as different, and stand this close together. */
  APART = 6,
  TOGETHER = 110,
  /** How near the hero comes before the kin asks, and how far and how long away ends it. */
  ASK_WITHIN = 120,
  LEFT = 190,
  LEFT_FOR = 20,
  /** A hug has to last this long before the kin can say what it feels, seconds. */
  FEEL = 1.2

export const shadeOf = (r: Stone): Shade | undefined =>
  r.body.dark >= DARK ? 'dark' : r.body.dark <= PALE ? 'pale' : undefined
/** True when enough Sun is getting through for dark and pale to differ. */
export const sunny = (air: Weather) => air.sun * air.clear > 0.25

/**
 * The nearest dark and pale rock that stand together in one Sun and now differ enough to feel. `where` tells the place
 * of a rock, `at` is the hero's, and `mid` in the answer is the place between the two rocks.
 */
export function pairOf<S extends Stone>(rocks: readonly S[], air: Weather, where: (r: S) => Spot, at: Spot, within = Infinity) {
  if (!sunny(air)) return undefined
  const lit = rocks.filter((r) => !r.body.shaded && r.fed === undefined && r.body.wet <= 0),
    pales = lit.filter((r) => shadeOf(r) === 'pale')
  let best: { dark: S; pale: S; mid: Spot; far: number } | undefined
  for (const dark of lit) {
    if (shadeOf(dark) !== 'dark') continue
    const [ax, ay] = where(dark)
    for (const pale of pales) {
      const [bx, by] = where(pale)
      if (Math.hypot(ax - bx, ay - by) > TOGETHER) continue
      if (dark.body.temp - pale.body.temp < APART) continue
      const mid: Spot = [(ax + bx) / 2, (ay + by) / 2],
        far = Math.hypot(mid[0] - at[0], mid[1] - at[1])
      if (far <= within && far < (best?.far ?? Infinity)) best = { dark, pale, mid, far }
    }
  }
  return best
}

export const newGuess = <S extends Stone>(p: { dark: S; pale: S }): Guess<S> => ({
  dark: p.dark,
  pale: p.pale,
  felt: {},
  away: 0,
})
/** Which of the two a rock is, if it is either. */
export const sideOf = <S extends Stone>(q: Guess<S> | undefined, r: S): Shade | undefined =>
  r === q?.dark ? 'dark' : r === q?.pale ? 'pale' : undefined
