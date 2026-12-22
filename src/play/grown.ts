/**
 * What grew while the child was away. A night's sleep, or a real day between two visits, moves the valley's clock, and
 * plants that came up from seeds go on growing. The nearest one that changed is worth getting up for: the goal pill
 * asks about it, and the kin runs that way (see cheer.ts). Pure rules, and nothing here is saved.
 */
import { GROWS, inSeason, sownClock } from './clocks'
import type { Point } from '../land'
import type { Play, Sown } from './types'

/** How far a sown plant has come: a seed on the ground, two seed leaves, a rosette, a flower, a ball of seeds. */
export type Stage = 0 | 1 | 2 | 3 | 4
export function stageOf(s: Sown, t: number, dayOfYear: number): Stage {
  const age = t - s.t
  if (age < GROWS.sprout) return 0
  if (age < GROWS.rosette) return 1
  // Out of season a dandelion keeps to its leaves.
  if (age < GROWS.flower || !inSeason(dayOfYear)) return 2
  return age < GROWS.clock ? 3 : 4
}

export interface Grown {
  at: Point
  stage: 1 | 2 | 3 | 4
}
/** Farther than this is not a morning walk (world units; two to the metre). */
export const MORNING_WALK = 700

/** The nearest sown plant that looks different at `to` from how it looked at `from`, or undefined. */
export function grewBetween(play: Pick<Play, 'sown' | 'blown'>, from: number, to: number, day: (t: number) => number, hero: Point): Grown | undefined {
  let best: Grown | undefined,
    near = MORNING_WALK
  for (const s of play.sown) {
    const stage = stageOf(s, to, day(to))
    if (stage === 0 || stage <= stageOf(s, from, day(from))) continue
    // Its seeds have been blown already: the child has been there.
    if (play.blown[sownClock(s).key] !== undefined) continue
    const d = Math.hypot(s.x - hero.x, s.y - hero.y)
    if (d < near) (near = d), (best = { at: { x: s.x, y: s.y }, stage })
  }
  return best
}

let waiting: Grown | undefined
/** The plant that grew in the night, until the child has been to see it. */
export const overnight = () => waiting
export function noteOvernight(found: Grown | undefined): void {
  waiting = found
}

/** Real time away after which the child comes back to a new morning. */
export const AWAY_MS = 5 * 3600 * 1000
/** Whether someone who was last here at `left` (ms, from the save) has been away long enough. A clock set back counts as no time. */
export const beenAway = (left: number | undefined, now: number) => left !== undefined && now - left >= AWAY_MS
