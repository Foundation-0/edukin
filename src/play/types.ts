/**
 * Play in the valley: the things the player does with their hands and their kin, in the world itself, with no card
 * in between. The wind carries dandelion seeds, a shy kin chases them, and what the player works out shows in what
 * they can then do. See docs/play.md.
 *
 * Everything in this folder but `view.ts` is rules only (no drawing, no page), so it runs in the node tests.
 */
import type { Point } from '../land'
import type { ShowId } from '../physics/shows'

/** What play keeps in the save. Restored strictly by `restorePlay`: a damaged record never costs the save. */
export interface Play {
  /** Dandelion clocks that have been blown: the clock's key and the game minute it lost its seeds. */
  blown: Record<string, number>
  /** Plants that grew from seeds the player set flying: where, and the game minute the seed landed. */
  sown: Sown[]
  /** First times, by id (see `FIRSTS`), with the game minute. They fill the sketch page of the field book. */
  firsts: Record<string, number>
  /** How far the shy meadow Spriglet has come to trust the player, 0 to 1. Absent once it has joined. */
  trust?: number
  /** Where the shy Spriglet is hiding now, so a reload finds it where it was. */
  den?: Point
  /** The kin has already hopped at a clock to ask for a seed. It does that once. */
  nudged?: boolean
  /** The key of the dandelion head the hero holds up now, so a reload finds it still in their hand. */
  held?: string
  /** Counts the player never sees as numbers, only as what follows from them: seeds caught, boats raced. */
  tally: Record<string, number>
  /** The real clock (ms) when the player was last here, so a child who has been away comes back to a new morning. */
  left?: number
  /** The kin's own small experiments that the child has explained. Those are not offered again. */
  shown?: ShowId[]
  /**
   * Ideas the child explained that a kin has since used by itself, with the child looking on: `kin:idea`, and the game
   * minute of the first time (see `habits.ts`).
   */
  habits?: Record<string, number>
}

export interface Sown extends Point {
  /** Game minute the seed landed. */
  t: number
}

/** A dandelion head that can hold seeds: on a wild plant, in a patch, or on a plant the player's seeds started. */
export interface Clock extends Point {
  key: string
  /** The patch specimen it stands in, if it is part of one. */
  patch?: string
  /** For a sown plant: the minute its seed landed. */
  sown?: number
}

/**
 * What a head looks like now.
 * - `none`: no head (out of season, or a plant too young): only the rosette of leaves.
 * - `seed`: a seed lying where it came down.
 * - `seedling`: two seed leaves, a little later.
 * - `flower`: yellow and open; `shut`: a flower closed for the night or for dull weather.
 * - `clock`: a ripe ball of seeds, each under its open parachute.
 * - `damp`: a clock with its parachutes folded, because the air is wet. It will not fly.
 * - `bare`: the bald stalk after the seeds have gone.
 */
export type Head = 'none' | 'seed' | 'seedling' | 'flower' | 'shut' | 'clock' | 'damp' | 'bare'

/** A seed in the air. `h` is its height above the ground in drawn units; it lands when `h` reaches 0. */
export interface Seed extends Point {
  h: number
  vx: number
  vy: number
  age: number
  /** Its own number, for the wobble of its flight and to tell seeds apart. */
  n: number
  /**
   * Who set it flying. Only the player's seeds win a shy kin's trust. A 'show' seed is one the companion lets go to
   * see what happens: nobody chases it, it never takes root, and it is no first time of the child's.
   */
  by: 'hero' | 'gust' | 'kin' | 'show'
  /** The show, or the part of one, that it belongs to. Written on every fact about it. */
  tag?: string
  /** What follows is only for the flight and is never saved. Its speed up or down, drawn units a second. */
  vh?: number
  /** Its own fall speed as a share of the usual one. */
  fall?: number
  /** Where it was let go. */
  ox?: number
  oy?: number
  /** The lowest it has been, and the most height it has gained above that. */
  lo?: number
  up?: number
  /** It has been seen to rise (the view sets this once it has written that down). */
  rose?: boolean
  /** The wind speed it has felt, m/s, summed over time. Over `age` it is the mean of the flight. */
  sum?: number
}

/** A seed lying on the water. Its speed over the water is only for the float and is never saved. */
export interface Floater extends Point {
  age: number
  by: Seed['by']
  tag?: string
  n: number
  /** Drawn units a second. */
  vx?: number
  vy?: number
}

/** Where a seed came down. */
export interface Landing extends Point {
  seed: Seed
  on: Ground
}

/** What is under a point, as far as a falling seed cares. */
export type Ground = 'grass' | 'path' | 'water' | 'hard'
