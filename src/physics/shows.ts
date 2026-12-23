/**
 * Kin shows: the planner.
 *
 * A show is a small experiment the kin runs with its own body in the live world, after the child's own play
 * has earned it. This file remembers what the child's play has earned (`earn`), decides WHICH show is due (`dueShow`)
 * and writes the body script for it (`planShow`, and `wrongPlan` for a wrong idea that a body can test). It moves
 * nothing itself: the play view walks the kin through the steps, and the bodies it drops write facts into the event
 * log with the step's tag. The words come later, from those facts, in `say.ts`.
 *
 * Everything here but `earn` is a pure function of what it is handed.
 *
 * Tags. A show's facts carry the show id as their tag, or the id plus part names after colons
 * (`show-lee:open`, `show-outside:far:out`). An `until` step names the bare id and counts every fact of the show, whatever its part
 * (see `tagged`). An `until` step for 'landed' is also satisfied by 'left', and one for 'floated' by
 * 'beached': the body is finished either way (see `settles`).
 *
 * A plan run twice writes the same tags twice. The runner hands `lineFor` only the facts of the current run
 * (those at or after the time the run began).
 */
import type { Fact, FactKind } from './log'
import type { Vec } from './num'

export type ShowId = 'show-downwind' | 'show-lee' | 'show-rise' | 'show-outside'

/** Every show, in the order they are offered. */
export const SHOW_IDS: readonly ShowId[] = ['show-downwind', 'show-lee', 'show-rise', 'show-outside']

export const isShowId = (x: unknown): x is ShowId =>
  typeof x === 'string' && (SHOW_IDS as readonly string[]).includes(x)

export interface ShowCtx {
  /** Sim seconds now. */
  t: number
  /** Sim second the companion joined, or null. */
  joinedAt: number | null
  /** Sim second the last show began. */
  lastShowAt: number
  /** Celebrating, moment, film, battle, ceremony, reveal, a seeded notice speaking. */
  busy: boolean
  hero: Vec
  /** The places in reach. A show whose place is missing is not offered. */
  near: {
    /** A ripe dandelion clock. */
    clock?: Vec
    /** A tree or rock that blocks the wind, with its radius. */
    /** `side` is which side of it the kin stands on for open wind (see `shelterSpots`). */
    obstacle?: Vec & { r: number; side?: 1 | -1 }
    /** A sun-warmed rock patch with rising air over it. */
    rock?: Vec
    /**
     * A full river bend: the centre of the channel there, its half width, the bend sign, and which bank the child
     * is on (-1 west, 1 east). The river winds, so a child upstream may be east of this spot and still on the west
     * bank. Without `side` the bank is read from where the hero is, as on a straight river.
     */
    bend?: { x: number; y: number; half: number; k: number; side?: 1 | -1 }
    /**
     * A bend where the child stands on the inside, so that the slow water is the water beside the near bank. Only
     * `wrongPlan` reads it, to act out "water is always quickest beside the near bank".
     */
    inner?: { x: number; y: number; half: number; k: number; side?: 1 | -1 }
  }
  /** Unit vector pointing downwind. */
  down: Vec
  /** Where the kin expects the clock's seeds to land. */
  guess?: Vec
}

/** Nothing new in the first seconds after the companion joins. */
export const SHOW_FIRST_AFTER = 60
/** At most one show in this many seconds. */
export const SHOW_GAP = 90
/** Standing still beside a wondering kin for this long opts in. */
export const SHOW_WAIT = 6
/** A wonder nobody answers fades after this long. */
export const SHOW_FORGET = 20

/** Hand height a seed is dropped from, in air units. */
const HAND = 16
/** Height a leaf is let go over the water: low, so that the wind does not take it before the river does. */
export const LEAF_H = 2
/** The side lanes the leaves ride, as a share of the half width (the reference lane of the water model). */
export const LANE = 0.6
/** How far outside the channel the kin stands on the bank. */
const BANK_OUT = 12
/**
 * How far down the river the leaves race, with the kin trotting beside them. The bends of this river are about
 * 50 units long. Over 80 units a leaf rides out of one bend into the next, where the quick side is the other
 * one, and the outside leaf wins only one race in five. Over 40 units it wins by a second or two on most bends.
 */
export const RACE = 40
/** The seed in the open is let go this far to the side of an obstacle's edge, clear of the whole of its wake. */
const OPEN_OUT = 40
/** And this far upwind of its middle, so that it flies past the obstacle in full view. */
const OPEN_UP = 10
/** The lee spot is at least this far downwind of an obstacle's centre. */
const LEE_MIN = 20
/** And never closer than this to its edge, so the kin stands just behind it, not inside it. */
const LEE_EDGE = 6
/** The grass seed is dropped this far across the wind from the rock. */
export const GRASS_OUT = 60
/** Where the kin runs when it has no landing guess: this far downwind of the clock. */
const GUESS_OUT = 60

/** True when this fact belongs to the show or show part named by `tag`. */
export function tagged(f: Fact, tag: string): boolean {
  return f.tag === tag || (f.tag !== undefined && f.tag.startsWith(tag + ':'))
}

/** True when a fact of kind `got` ends the wait of an `until` step that asked for `want`. */
export function settles(want: FactKind, got: FactKind): boolean {
  if (got === want) return true
  if (want === 'landed') return got === 'left'
  if (want === 'floated') return got === 'beached'
  return false
}

/**
 * What the child has already met, kept apart from the event log: the log holds only the newest facts, and on a windy
 * day the seeds the wind lets go push the child's own out of it within a minute or two.
 */
export interface Earned {
  /** Seeds of the child's that came down, and things that floated. Counted up to 2. */
  landed: number
  floated: number
  splashed: boolean
  rose: boolean
  /** The child let a seed go where something stood in the way of the wind. */
  lee: boolean
}
export const nothingEarned = (): Earned => ({ landed: 0, floated: 0, splashed: false, rose: false, lee: false })
/** Air slower than this share of the open wind is sheltered. */
const LEE_SHARE = 0.6

/** Takes one fact into account. Only facts the hero caused count. */
export function earn(e: Earned, f: Fact): void {
  if (f.by !== 'hero') return
  if (f.kind === 'landed' && f.what === 'seed') e.landed = Math.min(2, e.landed + 1)
  else if (f.kind === 'floated') e.floated = Math.min(2, e.floated + 1)
  else if (f.kind === 'splashed') e.splashed = true
  else if (f.kind === 'rose' && f.what === 'seed') e.rose = true
  else if (f.kind === 'released' && f.wind !== undefined && f.open !== undefined && f.wind < LEE_SHARE * f.open)
    e.lee = true
}
/** Has the child's own play earned this show? */
const earned: Record<ShowId, (e: Earned) => boolean> = {
  'show-downwind': (e) => e.landed >= 2,
  'show-lee': (e) => e.lee,
  'show-rise': (e) => e.rose,
  'show-outside': (e) => e.splashed || e.floated >= 2,
}

function placed(id: ShowId, ctx: ShowCtx): boolean {
  switch (id) {
    case 'show-downwind':
      return !!ctx.near.clock
    case 'show-lee':
      return !!ctx.near.obstacle
    case 'show-rise':
      return !!ctx.near.rock
    case 'show-outside':
      return !!ctx.near.bend
  }
}

/**
 * The one show that is due now, or null. A show is due when the kin is free, the pacing gaps have passed,
 * the child has not explained it yet, the child's own play has earned it, and its place is in reach.
 */
export function dueShow(has: Earned, done: readonly ShowId[], ctx: ShowCtx): ShowId | null {
  if (ctx.busy) return null
  if (ctx.joinedAt === null) return null
  if (!(ctx.t - ctx.joinedAt >= SHOW_FIRST_AFTER)) return null
  if (!(ctx.t - ctx.lastShowAt >= SHOW_GAP)) return null
  for (const id of SHOW_IDS) {
    if (done.includes(id)) continue
    // What the child has done is quick to look up. Finding a place may take some looking, so it comes second.
    if (earned[id](has) && placed(id, ctx)) return id
  }
  return null
}

export type ShowStep =
  | { do: 'go'; to: Vec }
  | { do: 'wait'; s: number }
  | { do: 'drop'; what: 'seed' | 'leaf'; at: Vec; h: number; tag: string }
  | { do: 'shake'; at: Vec; tag: string }
  | { do: 'point'; at: Vec }
  | { do: 'ears' }
  | { do: 'until'; fact: FactKind; tag: string; count: number; timeout: number }
  | { do: 'say' }

const sign = (v: number): 1 | -1 => (v < 0 ? -1 : 1)

/** The downwind direction as a unit vector, or null when the context gives no direction. */
function unit(v: Vec): Vec | null {
  const m = Math.hypot(v.x, v.y)
  if (!(m > 1e-9)) return null
  return { x: v.x / m, y: v.y / m }
}

/**
 * Where the kin stands by an obstacle, for the two halves of one fair test. `lee` is behind it: the shelter is deepest
 * right behind the obstacle and fades along its wake, and a low rock has a short wake, so it is as close behind the
 * edge as a body can stand. `open` is off to one side, where the wind goes by untouched. (Straight upwind would not
 * do: that seed would be blown into the wake as well, and the two would differ by little.)
 * `d` points downwind and is a unit vector. `side` is 1 for the side that is a quarter turn clockwise from it on the
 * screen, -1 for the other.
 */
export function shelterSpots(ob: Vec & { r: number }, d: Vec, side: 1 | -1): { open: Vec; lee: Vec } {
  const r = Math.max(0, ob.r),
    out = Math.max(LEE_MIN, r + LEE_EDGE),
    aside = side * (r + OPEN_OUT)
  return {
    lee: { x: ob.x + d.x * out, y: ob.y + d.y * out },
    open: { x: ob.x - d.x * OPEN_UP - d.y * aside, y: ob.y - d.y * OPEN_UP + d.x * aside },
  }
}
/** The side the open spot is on: the one that was picked with the obstacle, else the hero's. */
const openSide = (ob: Vec & { side?: 1 | -1 }, d: Vec, hero: Vec) =>
  ob.side ?? sign((hero.y - ob.y) * d.x - (hero.x - ob.x) * d.y)

/**
 * Two leaves on one bend, one in each side lane, and a trot beside them. The river runs toward +y, so
 * across the channel is the x axis. The kin stands on the hero's bank. The leaf in the lane on
 * the kin's side is tagged `:near` ("mine"), the other `:far`. The outer lane of the bend is dropped first,
 * and the tags gain a third part, `:out` for the leaf in the outer lane and `:in` for the other
 * (`show-outside:far:out`). The confirm line reads that part: only a win by the `:out` leaf is put down to the
 * outside of the bend.
 */
function leafRace(reach: { x: number; y: number; half: number; k: number; side?: 1 | -1 }, ctx: ShowCtx): ShowStep[] {
  const side = reach.side ?? sign(ctx.hero.x - reach.x)
  // Positive k curls the channel east, so the west lane (negative n) is the quick outside.
  const outer = -LANE * sign(reach.k)
  const part = (n: number) =>
    `show-outside:${sign(n) === side ? 'near' : 'far'}:${n === outer ? 'out' : 'in'}`
  const lane = (n: number): Vec => ({ x: reach.x + n * reach.half, y: reach.y })
  const bank = reach.x + side * (reach.half + BANK_OUT)
  return [
    { do: 'go', to: { x: bank, y: reach.y } },
    { do: 'drop', what: 'leaf', at: lane(outer), h: LEAF_H, tag: part(outer) },
    { do: 'drop', what: 'leaf', at: lane(-outer), h: LEAF_H, tag: part(-outer) },
    { do: 'go', to: { x: bank, y: reach.y + RACE } },
    { do: 'until', fact: 'floated', tag: 'show-outside', count: 2, timeout: 30 },
    { do: 'say' },
  ]
}

/** The body script for a show, or null when its place is not in reach. Every plan ends with 'say'. */
export function planShow(id: ShowId, ctx: ShowCtx): ShowStep[] | null {
  const d = unit(ctx.down)
  switch (id) {
    case 'show-downwind': {
      const clock = ctx.near.clock
      if (!clock) return null
      const guess = ctx.guess ?? (d ? { x: clock.x + d.x * GUESS_OUT, y: clock.y + d.y * GUESS_OUT } : clock)
      return [
        { do: 'go', to: { x: clock.x, y: clock.y } },
        { do: 'shake', at: { x: clock.x, y: clock.y }, tag: id },
        { do: 'go', to: { x: guess.x, y: guess.y } },
        { do: 'until', fact: 'landed', tag: id, count: 3, timeout: 20 },
        // The runner points at the measured landing when the log holds one; the guess is the stand-in.
        { do: 'point', at: { x: guess.x, y: guess.y } },
        { do: 'say' },
      ]
    }
    case 'show-lee': {
      const ob = ctx.near.obstacle
      if (!ob || !d) return null
      const { open, lee } = shelterSpots(ob, d, openSide(ob, d, ctx.hero))
      return [
        { do: 'go', to: open },
        { do: 'ears' },
        { do: 'drop', what: 'seed', at: open, h: HAND, tag: 'show-lee:open' },
        { do: 'go', to: lee },
        { do: 'ears' },
        { do: 'drop', what: 'seed', at: lee, h: HAND, tag: 'show-lee:lee' },
        { do: 'until', fact: 'landed', tag: id, count: 2, timeout: 25 },
        { do: 'say' },
      ]
    }
    case 'show-rise': {
      const rock = ctx.near.rock
      if (!rock || !d) return null
      // Across the wind, on the hero's side of the rock, so neither seed flies over the other's ground.
      const px = -d.y
      const py = d.x
      const s = sign((ctx.hero.x - rock.x) * px + (ctx.hero.y - rock.y) * py)
      const grass = { x: rock.x + px * s * GRASS_OUT, y: rock.y + py * s * GRASS_OUT }
      return [
        { do: 'go', to: { x: rock.x, y: rock.y } },
        { do: 'drop', what: 'seed', at: { x: rock.x, y: rock.y }, h: HAND, tag: 'show-rise:rock' },
        { do: 'go', to: grass },
        { do: 'drop', what: 'seed', at: grass, h: HAND, tag: 'show-rise:grass' },
        { do: 'until', fact: 'landed', tag: id, count: 2, timeout: 30 },
        { do: 'say' },
      ]
    }
    case 'show-outside': {
      const bend = ctx.near.bend
      if (!bend) return null
      return leafRace(bend, ctx)
    }
  }
}

/**
 * The index, in `EXPLAINS[id].choices`, of each wrong idea a body can test. (The choices are shuffled on
 * screen; `choice` here is always the index in the unshuffled list.)
 */
export const TESTABLE: Readonly<Record<ShowId, number | null>> = {
  'show-downwind': 1,
  'show-lee': 2,
  'show-rise': null,
  'show-outside': 2,
}

/**
 * The kin acts out a wrong idea in the live world, where a body can test it. Null when this choice has no
 * test, or when the place for the test is not in reach; then the kin only tilts its head.
 *
 * - downwind, "toward the river": a seed is dropped with the river straight upwind. Ends with 'say' (the
 *   measured outcome line again).
 * - lee, "stopped everywhere": the kin steps out into the open and its ears fly. No words.
 * - outside, "near bank": the two leaves again, on a bend where the near bank is the slow inside. Ends with 'say'.
 */
export function wrongPlan(id: ShowId, choice: number, ctx: ShowCtx): ShowStep[] | null {
  if (TESTABLE[id] !== choice) return null
  const d = unit(ctx.down)
  switch (id) {
    case 'show-downwind': {
      const bend = ctx.near.bend
      // The river has to be upwind, or the seed could drift toward it and seem to agree. Without a river
      // in reach, or with the wind blowing nearly along it, there is no honest test: the river winds.
      if (!bend || !d || Math.abs(d.x) < 0.5) return null
      // And the downwind bank has to be the child's own: the kin does not go over the river to try this out.
      if (bend.side && bend.side !== sign(d.x)) return null
      const at = { x: bend.x + sign(d.x) * (bend.half + 30), y: bend.y }
      return [
        { do: 'go', to: at },
        { do: 'drop', what: 'seed', at, h: HAND, tag: id },
        { do: 'until', fact: 'landed', tag: id, count: 1, timeout: 20 },
        { do: 'say' },
      ]
    }
    case 'show-lee': {
      const ob = ctx.near.obstacle
      if (!ob || !d) return null
      return [{ do: 'go', to: shelterSpots(ob, d, openSide(ob, d, ctx.hero)).open }, { do: 'ears' }, { do: 'wait', s: 2 }]
    }
    case 'show-outside': {
      const reach = ctx.near.inner
      if (!reach) return null
      return leafRace(reach, ctx)
    }
    default:
      return null
  }
}
