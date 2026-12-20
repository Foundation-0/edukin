/**
 * Dandelion clocks: where they stand, what state each head is in, and how a seed that lands becomes a plant.
 *
 * True to the plant:
 * - A head ripens into a ball of seeds, each hanging under its own parachute of fine hairs (the pappus).
 * - The parachutes fold shut in damp air, so a wet clock keeps its seeds for a drier, windier hour.
 *   Source: Seale et al., "Environmental morphing enables informed dispersal of the dandelion diaspore",
 *   eLife 11:e81962 (2022).
 * - Flower heads close at night and in dull, wet weather, and open again in sunshine.
 * - Dandelions do best on open, trodden ground such as path edges and short grass.
 *   Source: RHS, "Dandelion" (https://www.rhs.org.uk/weeds/dandelion).
 *
 * Sped up for play (noted in docs/science.md): a head that has lost its seeds is followed by another the same
 * day, and a seed grows into a flowering plant in two valley days. A real plant takes a couple of months.
 */
import { river, riverWidth, water, type Point } from '../land'
import { placeAt } from '../curiosity/geography'
import { trailDistance } from '../living/specimens'
import type { Specimen } from '../living/types'
import type { Clock, Head, Play, Sown } from './types'

/** Day of year the dandelion's season starts and ends (the taxon's own flowering window: March to October). */
export const SEASON: readonly [number, number] = [59, 303]
/** Game minutes before a plant that lost its seeds shows a ripe head again. */
export const REGROW = 360
/**
 * Ages in game minutes at which a sown plant grows up: the seed lies a while, then two seed leaves, a rosette, a
 * flower, a clock. Far quicker than life (see docs/science.md).
 */
export const GROWS = { sprout: 50, rosette: 300, flower: 1440, clock: 2880 } as const
/** The most plants the player's seeds can add to the valley, and the room each needs. */
export const SOWN_MAX = 160
export const SOWN_ROOM = 13
/** How near the hero's feet must come to brush a clock and set its seeds off. */
export const BRUSH = 8

/** A small steady hash to a number from 0 up to 1. */
export function hash(a: number, b = 0, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

/** Places whose ground is grass that dandelions like. The heath is too sour and the old wood too dark. */
const GRASSY = new Set(['sunleaf-meadow', 'willow-banks', 'amber-orchard'])
const CELL = 64

/**
 * Every wild clock in the valley: a few in each dandelion patch, and single plants scattered over the grass,
 * thickest along the path edges. `open` says whether a spot is free ground (not a wall, a trunk or water).
 */
export function wildClocks(specimens: readonly Specimen[], open: (x: number, y: number) => boolean): Clock[] {
  const out: Clock[] = []
  for (const s of specimens) {
    if (s.taxon !== 'dandelion') continue
    const n = Math.min(4, Math.max(1, Math.round((s.patch?.count ?? 6) / 5)))
    for (let i = 0; i < n; i++) {
      const x = Math.round(s.x + (hash(s.seed, i, 1) - 0.5) * 50),
        y = Math.round(s.y - 2 - hash(s.seed, i, 2) * 12)
      out.push({ key: `p:${s.id}:${i}`, x, y, patch: s.id })
    }
  }
  for (let cy = -14; cy <= 14; cy++)
    for (let cx = -19; cx <= 19; cx++) {
      const x = Math.round(cx * CELL + (hash(cx, cy, 11) - 0.5) * (CELL - 14)),
        y = Math.round(cy * CELL + (hash(cx, cy, 12) - 0.5) * (CELL - 14))
      if (!GRASSY.has(placeAt({ x, y }))) continue
      const path = trailDistance(x, y, 80)
      // Not on the bare path itself, and not in the river or on its bank.
      if (path < 30 || water(x, y) || Math.abs(x - river(y)) < riverWidth(y) + 10) continue
      if (hash(cx, cy, 13) > (path < 72 ? 0.9 : 0.5)) continue
      if (!open(x, y)) continue
      if (out.some((c) => Math.abs(c.x - x) < 12 && Math.abs(c.y - y) < 9)) continue
      out.push({ key: `w:${cx}:${cy}`, x, y })
    }
  return out
}

/** The clock a sown plant carries. Its key holds where and when the seed landed, so it survives reordering. */
export const sownClock = (s: Sown): Clock => ({
  key: `o:${s.t}:${Math.round(s.x)}:${Math.round(s.y)}`,
  x: s.x,
  y: s.y,
  sown: s.t,
})

/** What the valley's air is doing to a dandelion head now. */
export interface Air {
  /** Day of the year, 0 to 364. */
  dayOfYear: number
  /** The Sun is up and the sky is not dull, so flowers stand open. */
  bright: boolean
  /** Rain, fog or dew: the parachutes are folded. */
  damp: boolean
}

export const inSeason = (dayOfYear: number) => dayOfYear >= SEASON[0] && dayOfYear <= SEASON[1]

/** What a clock's head looks like at game minute `t`. */
export function headOf(c: Clock, play: Pick<Play, 'blown'>, t: number, air: Air): Head {
  if (c.sown !== undefined) {
    const age = t - c.sown
    if (age < GROWS.sprout) return 'seed'
    if (age < GROWS.rosette) return 'seedling'
    if (!inSeason(air.dayOfYear) || age < GROWS.flower) return 'none'
    if (age < GROWS.clock) return air.bright ? 'flower' : 'shut'
  } else if (!inSeason(air.dayOfYear)) return 'none'
  const blown = play.blown[c.key]
  if (blown !== undefined && t - blown < REGROW) return 'bare'
  return air.damp ? 'damp' : 'clock'
}

/** Whether a seed that lands at `p` takes root: on grass, with room round it, while the valley has room. */
export function takesRoot(p: Point, play: Pick<Play, 'sown'>, wild: readonly Clock[]): boolean {
  if (play.sown.length >= SOWN_MAX) return false
  const near = (c: Point) => Math.abs(c.x - p.x) < SOWN_ROOM && Math.abs(c.y - p.y) < SOWN_ROOM
  return !play.sown.some(near) && !wild.some(near)
}

/** Forgets clocks that have long since grown back, so the record stays small. */
export function tidyBlown(play: Play, t: number) {
  for (const k of Object.keys(play.blown)) if (t - play.blown[k] >= REGROW) delete play.blown[k]
}

/** The game minute to record when a gust takes some of a clock's seeds: it grows back in half the time. */
export const gustStamp = (t: number) => Math.max(0, t - Math.round(REGROW / 2))

/**
 * Which ripe clock a gust lifts seeds off. With someone to enjoy them it is the one best placed upwind of them, in
 * line with them. At the opening of a new game it must be a real clock lying upwind of the den (30 to 200 units
 * along the wind, and no more than 70 across it): if there is none, nothing is lifted. Seeds never come out of
 * thin air. `cands` are ripe clocks already.
 */
export function chooseGust(
  cands: readonly Clock[],
  o: { audience?: Point; dir: Point; opening: boolean; hero: Point; rand: () => number },
): Clock | undefined {
  let best: Clock | undefined,
    score = -Infinity
  for (const c of cands) {
    if (Math.hypot(c.x - o.hero.x, c.y - o.hero.y) < 40) continue
    let v = o.rand() * 30
    if (o.audience) {
      // How far upwind of the audience it stands, and how nearly in line.
      const along = (o.audience.x - c.x) * o.dir.x + (o.audience.y - c.y) * o.dir.y,
        across = Math.abs(-(o.audience.x - c.x) * o.dir.y + (o.audience.y - c.y) * o.dir.x)
      if (o.opening && !(along > 30 && along < 200 && across < 70)) continue
      v += (along > 40 && along < 170 ? 80 : 0) - across
    } else if (o.opening) continue
    if (v > score) {
      score = v
      best = c
    }
  }
  return best
}
