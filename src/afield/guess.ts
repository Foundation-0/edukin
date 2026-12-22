// "Which one is warmer?" The one guess in Afield, and it is made with the feet: two rocks sit in one Sun, a dark
// one and a pale one, Cindrift asks which is warmer, and the rock the child walks to and hugs first is the answer.
// Nothing here says right or wrong. The rocks do, once both have been hugged. Rules only: no drawing.
import type { Air, Rock } from './game'

export type Shade = 'dark' | 'pale'
export interface Guess {
  dark: Rock
  pale: Rock
  /** The one hugged first: that is the guess. */
  first?: Shade
  /** What each was when Cindrift first touched it, degrees C. */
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
  /** How near the hero comes before Cindrift asks, and how far and how long away ends it. */
  ASK_WITHIN = 120,
  LEFT = 190,
  LEFT_FOR = 20,
  /** A hug has to last this long before the kin can say what it feels, seconds. */
  FEEL = 1.2

export const shadeOf = (r: Rock): Shade | undefined =>
  r.body.dark >= DARK ? 'dark' : r.body.dark <= PALE ? 'pale' : undefined
/** True when enough Sun is getting through for dark and pale to differ. */
export const sunny = (air: Air) => air.sun * air.clear > 0.25

/** The nearest dark and pale rock that stand together in one Sun and now differ enough to feel. */
export function sunPair(rocks: readonly Rock[], air: Air, at: { x: number; z: number }, within = Infinity) {
  if (!sunny(air)) return undefined
  const lit = rocks.filter((r) => !r.body.shaded && r.fed === undefined && r.body.wet <= 0),
    pales = lit.filter((r) => shadeOf(r) === 'pale')
  let best: { dark: Rock; pale: Rock; x: number; z: number; far: number } | undefined
  for (const dark of lit) {
    if (shadeOf(dark) !== 'dark') continue
    for (const pale of pales) {
      if (Math.hypot(dark.x - pale.x, dark.z - pale.z) > TOGETHER) continue
      if (dark.body.temp - pale.body.temp < APART) continue
      const x = (dark.x + pale.x) / 2,
        z = (dark.z + pale.z) / 2,
        far = Math.hypot(x - at.x, z - at.z)
      if (far <= within && far < (best?.far ?? Infinity)) best = { dark, pale, x, z, far }
    }
  }
  return best
}

export const newGuess = (p: { dark: Rock; pale: Rock }): Guess => ({
  dark: p.dark,
  pale: p.pale,
  felt: {},
  away: 0,
})
/** Which of the two a rock is, if it is either. */
export const sideOf = (q: Guess | undefined, r: Rock): Shade | undefined =>
  r === q?.dark ? 'dark' : r === q?.pale ? 'pale' : undefined
