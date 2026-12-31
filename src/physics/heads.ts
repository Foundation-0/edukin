/**
 * Dandelion heads. A seed lets go when the air it feels beats its hold. Holds differ from seed to seed, and
 * the easy ones have already gone in the wind of the hour, so the hold grows with the mean wind. That is why
 * an ordinary gust thins a head by a few seeds and a gust front takes most of them.
 *
 * A head that has been picked is looser (declared game rule): it uses the base hold, so a full breath always
 * empties it. Detachment speeds are unverified. A damp head never lets go; the caller checks that.
 */
import { hashStr } from './num'

/** Seeds on a head growing in the ground. */
export const HEAD_SEEDS = 11
/** Seeds on a head held in the hand. */
export const HELD_SEEDS = 13
/** Picture rule: once this many seeds have gone, the rest go together and the head is drawn bare. */
export const HEAD_BARE_AT = 7

/** The lowest hold any seed has, m/s. */
const BASE_HOLD = 3.2
/** Hold as a multiple of the mean wind of the hour. */
const HOLD_PER_WIND = 1.3
/** How far the firmest seed's hold is above the loosest, as a share. */
const HOLD_SPREAD = 0.5

/** The air speed, m/s, that seed `i` of head `key` can stand before it lets go. */
export function holdOf(key: string, i: number, meanWind: number, held?: boolean): number {
  const base = held ? BASE_HOLD : Math.max(BASE_HOLD, HOLD_PER_WIND * meanWind)
  return base * (1 + HOLD_SPREAD * hashStr(key + ':' + i))
}

/** Indices of seeds that let go now. `mask` has a bit set for each seed already gone. */
export function lettingGo(
  key: string,
  mask: number,
  total: number,
  felt: number,
  meanWind: number,
  held?: boolean,
): number[] {
  const out: number[] = []
  for (let i = 0; i < total; i++) {
    if (mask & (1 << i)) continue
    if (holdOf(key, i, meanWind, held) < felt) out.push(i)
  }
  return out
}
