/**
 * Kin shows: the planner.
 *
 * A show is a small experiment the kin runs with its own body in the live world, after the child's own play
 * has earned it. This file remembers what the child's play has earned (`earn`), decides WHICH show is due
 * (`showScout`), and writes the body script for it (`planShow`, and `wrongPlan` for a wrong idea that a body can
 * test). It moves nothing itself: the play view walks the kin through the steps and flies the bodies of each drop
 * (`bodiesOf`) with `flyLight` and `stepLeaf`, which write facts into the event log with the step's tag. The
 * words come later, from those facts, in `say.ts`.
 *
 * A show that fails to show anything is worse than none. So the scout first plays each plan through in its head
 * (`rehearse`), in the air and the water as they will be over the next seconds, starting at a few different
 * moments. Only a show that comes out clear every time is offered. What makes it come out is then the tree, the
 * rock or the bend, and not one lucky gust.
 *
 * Everything here but `earn` and the scout is a pure function of what it is handed.
 *
 * Tags. A show's facts carry the show id as their tag, or the id plus part names after colons
 * (`show-lee:open`, `show-outside:far:out`). An `until` step names the bare id and waits for the bodies of the
 * whole show, whatever their part (see `tagged` and `settled`).
 *
 * A plan run twice writes the same tags twice. The runner hands `lineFor` only the facts of the current run
 * (those at or after the time the run began).
 */
import { shelterFactor, type Shelter } from './air'
import { flyLight, layLeaf, pawful, stepLeaf, type Afloat, type Light } from './bodies'
import { eventLog, type EventLog, type Fact, type FactKind } from './log'
import { clamp, type Vec } from './num'
import { clearly } from './say'
import type { Fields } from './types'
import { AIR, H } from './units'
import { bendK, type RiverGeom } from './water'

export type ShowId = 'show-downwind' | 'show-lee' | 'show-rise' | 'show-outside'

/** Every show, in the order they are offered. */
export const SHOW_IDS: readonly ShowId[] = ['show-downwind', 'show-lee', 'show-rise', 'show-outside']

export const isShowId = (x: unknown): x is ShowId =>
  typeof x === 'string' && (SHOW_IDS as readonly string[]).includes(x)

/**
 * A stretch of river for a leaf race. It begins where a full bend begins and the race ends inside the same bend:
 * the bends of this river are only 50 to 80 units long, and in the next one the quick side has changed over.
 */
export interface Reach extends Vec {
  /** (x, y) is the centre of the channel at the start. Half the channel's width there. */
  half: number
  /** Which way it curls: +1 east, so the west side is the quick outside, or -1 west. */
  k: 1 | -1
  /** The centre and half width at the finish line. */
  end: Vec & { half: number }
}

export interface ShowCtx {
  /** Sim seconds now. */
  t: number
  /** Sim second the companion joined, or null. */
  joinedAt: number | null
  /** Sim second the last show began. */
  lastShowAt: number
  /** Celebrating, moment, film, battle, ceremony, reveal, a seeded notice speaking. */
  busy: boolean
  /** Seeds fly now: no rain, fog or dew has shut the heads. The leaf race does not need it. */
  dry: boolean
  hero: Vec
  /** The places in reach. A show whose place is missing is not offered. */
  near: {
    /** A ripe dandelion clock. */
    clock?: Vec
    /** The tree or rock that shelters: the one from `sheltering`. */
    obstacle?: Shelter
    /** A rock patch with rising air over it (a `Patch` of the fields will do). */
    rock?: Vec & { r: number }
    /** Bends of the river, nearest first, from `bendsNear`. */
    bends?: readonly Reach[]
  }
  /** Unit vector pointing downwind. */
  down: Vec
  /** Where the kin expects the clock's seeds to land. */
  guess?: Vec
  /**
   * The valley's own fields, read by the clock that is handed in: `(sim) => fieldsOf({ ...sources, sim })`. The
   * planner looks at the ground with it, and turns the clock ahead to try a show out.
   */
  ahead(sim: () => number): Fields
}

/** Nothing new in the first seconds after the companion joins. */
export const SHOW_FIRST_AFTER = 60
/** At most one show in this many seconds. */
export const SHOW_GAP = 90
/** Standing still beside a wondering kin for this long opts in. */
export const SHOW_WAIT = 6
/** A wonder nobody answers fades after this long. */
export const SHOW_FORGET = 20
/** Seconds between two looks of the scout. One look costs a few milliseconds at most. */
export const SHOW_LOOK = 0.25
/** How many seeds the kin lets go at each spot. One seed alone tells more about its gust than about the place. */
export const PAWFUL = 5

/** Height of a clock on its stalk, and of the paw a seed is dropped from, `AIR` units. */
const PAW = 9
/** Seeds in a clock the kin shakes. */
const HEAD = 8
/** The side lanes the leaves ride, as a share of the half width: far enough out to differ, clear of the banks. */
const LANE = 0.5
/** How far outside the channel the kin stands on the bank. */
const BANK_OUT = 12
/** Length of a leaf race, units downstream. Longer, and a leaf meets the bank or the bend runs out. */
export const RACE = 34
/** Open air starts this far from an obstacle's edge. */
const OPEN_OUT = 25
/** The kin stands this far behind an obstacle's edge, where the shelter is deepest. */
const LEE_EDGE = 6
/**
 * For the shelter show the seeds are let go from a height that lets them fly about this far in the open. The
 * shelter behind one tree or rock is short, and a seed that flies out of it tells nothing. So the harder it
 * blows, the lower the kin holds its paw.
 */
const LEE_FLIGHT = 80
/** The grass seeds are dropped this far across the wind from the rock, or as near to it as there is grass. */
const GRASS_OUT = [60, 75, 90, 45]
/** Where the kin runs when it has no landing guess: this far downwind of the clock. */
const GUESS_OUT = 60
/**
 * The rehearsals: the kin may set off at once or some seconds later (`wait`), and be quick or slow on its way
 * (`pace`, units a second). The show must come out in every one of them.
 */
const TRIES = [
  { wait: 1, pace: 140 },
  { wait: 5, pace: 80 },
  { wait: 2.5, pace: 100 },
  { wait: 8, pace: 160 },
  { wait: 0, pace: 90 },
] as const
/** How long a kin takes to lift its ears, in a rehearsal, seconds. */
const EARS = 0.8
/** The step of a rehearsal, seconds. Coarser than the game's own, which the exact flight laws forgive. */
const TRY_H = 6 * H
/** Longest a body is followed in a rehearsal, seconds. */
const TRY_MAX = 30

/** True when this fact belongs to the show or show part named by `tag`. */
export function tagged(f: Fact, tag: string): boolean {
  return f.tag === tag || (f.tag !== undefined && f.tag.startsWith(tag + ':'))
}

/** True when a fact of kind `got` ends the wait of an `until` step that asked for `want`. */
export function settles(want: FactKind, got: FactKind): boolean {
  if (got === want) return true
  if (want === 'landed') return got === 'left'
  if (want === 'floated') return got === 'beached' || got === 'sank'
  return false
}

/**
 * True when an `until` step has what it waits for, from the facts of this run. It counts bodies, not facts: a leaf
 * that crosses the line and then meets the bank is still one leaf.
 */
export function settled(step: Extract<ShowStep, { do: 'until' }>, facts: readonly Fact[]): boolean {
  const seen = new Set<number>()
  for (const f of facts) if (tagged(f, step.tag) && settles(step.fact, f.kind)) seen.add(f.id)
  return seen.size >= step.count
}

// ---------------------------------------------------------------------------------------------------------
// What the child's own play has earned
// ---------------------------------------------------------------------------------------------------------

/**
 * What the child has already met, kept apart from the event log: the log holds only the newest facts, and on a
 * windy day the seeds the wind lets go push the child's own out of it within a minute or two. Plain numbers and
 * places, so it can go into a save.
 */
export interface Earned {
  /** Seeds of the child's that came down, and things that floated. Counted up to 2. */
  landed: number
  floated: number
  splashed: boolean
  rose: boolean
  /** Where the child let seeds go in air much slower than the open wind, newest last. */
  lee: Vec[]
}

/** The most sheltered places remembered. */
const LEE_KEPT = 6
/** Air slower than this share of the open wind may be sheltered. It may also be a lull: see `sheltering`. */
const LEE_SHARE = 0.6
/** The obstacle must take at least this much off the wind at the place, as a share. */
const LEE_TAKES = 0.15

export const nothingEarned = (): Earned => ({ landed: 0, floated: 0, splashed: false, rose: false, lee: [] })

/** Takes one fact into account. Only facts the hero caused count. */
export function earn(e: Earned, f: Fact): void {
  if (f.by !== 'hero') return
  if (f.kind === 'landed' && f.what === 'seed') e.landed = Math.min(2, e.landed + 1)
  else if (f.kind === 'floated') e.floated = Math.min(2, e.floated + 1)
  else if (f.kind === 'splashed') e.splashed = true
  else if (f.kind === 'rose' && f.what === 'seed') e.rose = true
  else if (
    f.kind === 'released' &&
    f.wind !== undefined &&
    f.open !== undefined &&
    f.wind < LEE_SHARE * f.open
  ) {
    e.lee.push({ x: f.x, y: f.y })
    if (e.lee.length > LEE_KEPT) e.lee.shift()
  }
}

/** An event log that hands every fact to `earn` as it is written, so nothing is lost when the log moves on. */
export function earningLog(log: EventLog, e: Earned): EventLog {
  return {
    ...log,
    push(f) {
      earn(e, f)
      log.push(f)
    },
  }
}

const behind = (p: Vec, down: Vec, s: Shelter): boolean => shelterFactor(p.x, p.y, down, s) <= 1 - LEE_TAKES

/**
 * Of the trees and rocks near by, the one the child's own seeds were let go behind, or undefined. Slow air alone
 * is not shelter: a lull between two gusts in the open meadow is just as slow.
 */
export function sheltering(e: Earned, list: readonly Shelter[], down: Vec): Shelter | undefined {
  const d = unit(down)
  if (!d) return undefined
  for (let i = e.lee.length - 1; i >= 0; i--) {
    let best: Shelter | undefined
    let least = 1
    for (const s of list) {
      const left = shelterFactor(e.lee[i].x, e.lee[i].y, d, s)
      if (left < least) {
        least = left
        best = s
      }
    }
    if (best && behind(e.lee[i], d, best)) return best
  }
  return undefined
}

function earned(id: ShowId, e: Earned, ctx: ShowCtx): boolean {
  switch (id) {
    case 'show-downwind':
      return e.landed >= 2
    case 'show-lee': {
      const ob = ctx.near.obstacle
      const d = unit(ctx.down)
      return !!ob && !!d && e.lee.some((p) => behind(p, d, ob))
    }
    case 'show-rise':
      return e.rose
    case 'show-outside':
      return e.splashed || e.floated >= 2
  }
}

export interface Due {
  id: ShowId
  plan: ShowStep[]
}

export interface Scout {
  /** One look: a show that is due, 'trying' while one is still being tried out, or null when there is none now. */
  look(e: Earned, done: readonly ShowId[], ctx: ShowCtx): Due | 'trying' | null
}

/** Is the kin free, and have the pacing gaps passed? */
const free = (ctx: ShowCtx): boolean =>
  !ctx.busy &&
  ctx.joinedAt !== null &&
  ctx.t - ctx.joinedAt >= SHOW_FIRST_AFTER &&
  ctx.t - ctx.lastShowAt >= SHOW_GAP

/**
 * Looks out for a show. A show is due when the kin is free, the pacing gaps have passed, the child has not
 * explained it yet, the child's own play has earned it, its place is in reach, and it comes out clear in every
 * rehearsal. Each look rehearses at most once, so looking never holds up a drawn frame for long: the game calls
 * `look` every `SHOW_LOOK` seconds. The shows are tried in order, and one that does not come out now is tried
 * again after the others, in other gusts.
 */
export function showScout(): Scout {
  let due: Due | null = null
  let passed = 0
  let next = 0
  const found = (id: ShowId, e: Earned, done: readonly ShowId[], ctx: ShowCtx): ShowStep[] | null =>
    done.includes(id) || !earned(id, e, ctx) ? null : planShow(id, ctx)
  return {
    look(e, done, ctx) {
      if (!free(ctx)) {
        due = null
        next = 0
        return null
      }
      for (; !due && next < SHOW_IDS.length; next++) {
        const plan = found(SHOW_IDS[next], e, done, ctx)
        if (plan) due = { id: SHOW_IDS[next], plan }
        passed = 0
      }
      if (!due) {
        next = 0
        return null
      }
      const now = due
      if (!clearly(now.id, rehearse(now.plan, ctx, TRIES[passed]))) {
        due = null
        return 'trying'
      }
      if (++passed < TRIES.length) return 'trying'
      due = null
      next = 0
      // The child may have walked on, or blown the clock, while the kin was thinking.
      const fresh = found(now.id, e, done, ctx)
      return fresh && samePlace(fresh, now.plan) ? now : 'trying'
    },
  }
}

/** Two plans that begin at the same spot. */
function samePlace(a: readonly ShowStep[], b: readonly ShowStep[]): boolean {
  const p = a[0]
  const q = b[0]
  return p.do === 'go' && q.do === 'go' && Math.hypot(p.to.x - q.to.x, p.to.y - q.to.y) < 6
}

/** The show that is due at this moment, or null: every look and every rehearsal at once. */
export function dueShow(e: Earned, done: readonly ShowId[], ctx: ShowCtx): Due | null {
  const scout = showScout()
  for (;;) {
    const got = scout.look(e, done, ctx)
    if (got !== 'trying') return got
  }
}

export type ShowStep =
  | { do: 'go'; to: Vec }
  | { do: 'wait'; s: number }
  /** A pawful of seeds let go together from height `h`, `AIR` units. */
  | { do: 'drop'; what: 'seed'; at: Vec; h: number; count: number; tag: string }
  /** A leaf laid on the water, and the y of the finish line it is timed to. */
  | { do: 'drop'; what: 'leaf'; at: Vec; finish: number; tag: string }
  | { do: 'shake'; at: Vec; h: number; count: number; tag: string }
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

/** The bodies a step lets go. The game and the rehearsal both use these, so they see the same show. */
export function bodiesOf(step: ShowStep, firstId = 1): { light: Light[]; leaves: Afloat[] } {
  if (step.do === 'shake' || (step.do === 'drop' && step.what === 'seed'))
    return { light: pawful(step.at, step.h, step.count, 'show', step.tag, firstId), leaves: [] }
  if (step.do === 'drop' && step.what === 'leaf')
    return { light: [], leaves: [layLeaf(step.at, 'show', firstId, { finish: step.finish, tag: step.tag })] }
  return { light: [], leaves: [] }
}

/** Plays a plan through the way one of `TRIES` says, and gives the facts it would write. */
export function rehearse(
  plan: readonly ShowStep[],
  ctx: ShowCtx,
  way: { wait: number; pace: number },
): Fact[] {
  let now = ctx.t + way.wait
  let clock = now
  const f = ctx.ahead(() => clock)
  const log = eventLog()
  let at = ctx.hero
  let id = 1
  for (const step of plan) {
    if (step.do === 'go') {
      now += Math.hypot(step.to.x - at.x, step.to.y - at.y) / way.pace
      at = step.to
    } else if (step.do === 'wait') now += step.s
    else if (step.do === 'ears') now += EARS
    const { light, leaves } = bodiesOf(step, id)
    id += light.length + leaves.length
    // Bodies never touch each other, so each is followed to its end by itself.
    for (const b of light) {
      clock = now
      for (let i = 0; i < TRY_MAX / TRY_H; i++) {
        clock += TRY_H
        if (flyLight(b, TRY_H, f, log) !== 'air') break
        // Once a seed over the rock has risen, the show has what it needs of it: no need to follow it to the end.
        if (b.rose && b.tag?.startsWith('show-rise')) break
      }
    }
    for (const b of leaves) {
      clock = now
      for (let i = 0; i < TRY_MAX / TRY_H && b.state === 'float' && b.finish !== undefined; i++) {
        clock += TRY_H
        stepLeaf(b, TRY_H, f, log)
      }
    }
  }
  return [...log.all()]
}

/** Can the kin stand here? */
const firm = (f: Fields, p: Vec): boolean => {
  const kind = f.ground(p.x, p.y).kind
  return kind !== 'wall' && kind !== 'water'
}

/** The first place the kin can stand along `dir` from an obstacle, from `out` units past its edge. */
function spotBy(f: Fields, ob: Vec & { r: number }, dir: Vec, out: number, slack: number): Vec | null {
  for (let more = 0; more <= slack; more += 3) {
    const far = Math.max(0, ob.r) + out + more
    const p = { x: ob.x + dir.x * far, y: ob.y + dir.y * far }
    if (firm(f, p)) return p
  }
  return null
}

/**
 * Open air beside the obstacle, the hero's side first, or else upwind of it. Beside is better: seeds let go upwind
 * drift into the very shelter they are to be compared with.
 */
function openSpot(f: Fields, ob: Shelter, d: Vec, hero: Vec): Vec | null {
  const s = sign((hero.x - ob.x) * -d.y + (hero.y - ob.y) * d.x)
  const side = { x: -d.y * s, y: d.x * s }
  for (const dir of [side, { x: -side.x, y: -side.y }, { x: -d.x, y: -d.y }]) {
    const p = spotBy(f, ob, dir, OPEN_OUT, 9)
    if (p) return p
  }
  return null
}

/**
 * Bends of the river with room for a race, nearest to `y` first, no farther than `reach` up or down the river.
 * Each begins at the upstream end of a full bend.
 */
export function bendsNear(g: RiverGeom, y: number, reach = 240): Reach[] {
  const out: Reach[] = []
  const STEP = 2
  let k = 0
  let from = 0
  const y0 = Math.floor((y - reach) / STEP) * STEP
  for (let at = y0 - 120; at <= y + reach + RACE; at += STEP) {
    const b = g.runs(at) ? bendK(g.curvature(at)) : 0
    const full = b === 1 || b === -1 ? b : 0
    if (full !== k) {
      k = full
      from = at
    }
    if (full !== 0 && at - from === RACE && Math.abs(from - y) <= reach)
      out.push({
        x: g.centre(from),
        y: from,
        half: g.half(from),
        k: full,
        end: { x: g.centre(at), y: at, half: g.half(at) },
      })
  }
  return out.sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))
}

/** The side of the river the hero is on: 1 east, -1 west. */
const bankOf = (reach: Reach, hero: Vec): 1 | -1 => sign(hero.x - reach.x)

/**
 * Two leaves laid on one bend, one in each side lane, and a trot beside them to the finish line. The river runs
 * toward +y, so across the channel is the x axis. The kin stands on the bank nearer the hero. The leaf in the lane
 * on the kin's side is tagged `:near` ("mine"), the other `:far`. The outer lane is laid first, and the tags gain a
 * third part, `:out` for the leaf in the outer lane and `:in` for the other (`show-outside:far:out`). The confirm
 * line reads that part: only a win by the `:out` leaf is put down to the outside of the bend.
 */
function leafRace(reach: Reach, ctx: ShowCtx): ShowStep[] | null {
  const f = ctx.ahead(() => ctx.t)
  const side = bankOf(reach, ctx.hero)
  // Positive k curls the channel east, so the west lane (negative n) is the quick outside.
  const outer = -LANE * reach.k
  const part = (n: number) =>
    `show-outside:${sign(n) === side ? 'near' : 'far'}:${n === outer ? 'out' : 'in'}`
  const leaf = (n: number): ShowStep => ({
    do: 'drop',
    what: 'leaf',
    at: { x: reach.x + n * reach.half, y: reach.y },
    finish: reach.end.y,
    tag: part(n),
  })
  const start = { x: reach.x + side * (reach.half + BANK_OUT), y: reach.y }
  const finish = { x: reach.end.x + side * (reach.end.half + BANK_OUT), y: reach.end.y }
  if (!firm(f, start) || !firm(f, finish)) return null
  return [
    { do: 'go', to: start },
    leaf(outer),
    leaf(-outer),
    { do: 'go', to: finish },
    { do: 'until', fact: 'floated', tag: 'show-outside', count: 2, timeout: 30 },
    { do: 'say' },
  ]
}

/** The body script for a show, or null when its place is not in reach. Every plan ends with 'say'. */
export function planShow(id: ShowId, ctx: ShowCtx): ShowStep[] | null {
  const d = unit(ctx.down)
  if (id !== 'show-outside' && !ctx.dry) return null
  switch (id) {
    case 'show-downwind': {
      const clock = ctx.near.clock
      if (!clock) return null
      const guess = ctx.guess ?? (d ? { x: clock.x + d.x * GUESS_OUT, y: clock.y + d.y * GUESS_OUT } : clock)
      return [
        { do: 'go', to: { x: clock.x, y: clock.y } },
        { do: 'shake', at: { x: clock.x, y: clock.y }, h: PAW, count: HEAD, tag: id },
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
      let clock = ctx.t
      const f = ctx.ahead(() => clock)
      const open = openSpot(f, ob, d, ctx.hero)
      const lee = spotBy(f, ob, d, LEE_EDGE, 6)
      if (!open || !lee) return null
      let wind = 0
      for (let i = 0; i < 8; i++) {
        clock = ctx.t + 2 * i
        const w = f.wind(open.x, open.y, 1)
        wind += Math.hypot(w.x, w.y) / 8
      }
      // Seeds sink half a metre each second, and the wind they fly in is given at a metre up.
      const h = clamp((LEE_FLIGHT * 0.5) / Math.max(wind, 0.1), 3, 12)
      // What the obstacle is goes into the tag, so the kin names the thing that was really there.
      const what = ob.porosity > 0 ? 'tree' : 'rock'
      const drop = (at: Vec, tag: string): ShowStep => ({
        do: 'drop',
        what: 'seed',
        at,
        h,
        count: PAWFUL,
        tag,
      })
      return [
        { do: 'go', to: open },
        { do: 'ears' },
        drop(open, 'show-lee:open'),
        { do: 'go', to: lee },
        { do: 'ears' },
        drop(lee, `show-lee:lee:${what}`),
        { do: 'until', fact: 'landed', tag: id, count: 2 * PAWFUL, timeout: 25 },
        { do: 'say' },
      ]
    }
    case 'show-rise': {
      const rock = ctx.near.rock
      if (!rock || !d) return null
      const f = ctx.ahead(() => ctx.t)
      // At the upwind edge the seeds cross the whole of the warm patch. The kin stands beside the rock, not on it.
      let edge: Vec | null = null
      for (const back of [2, 0, 5]) {
        const p = { x: rock.x - d.x * (rock.r - back), y: rock.y - d.y * (rock.r - back) }
        if (firm(f, p)) {
          edge = p
          break
        }
      }
      if (!edge) return null
      // Across the wind, so neither pawful flies over the other's ground, and on the hero's side if it can be. It
      // has to be real grass with no warm air of its own: a bare path warms up like a rock.
      const px = -d.y
      const py = d.x
      const s = sign((ctx.hero.x - rock.x) * px + (ctx.hero.y - rock.y) * py)
      let grass: Vec | null = null
      for (const out of GRASS_OUT)
        for (const way of [s, -s]) {
          const p = { x: rock.x + px * way * out, y: rock.y + py * way * out }
          if (!grass && f.ground(p.x, p.y).kind === 'grass' && f.rise(p.x, p.y, PAW / AIR) < 0.05) grass = p
        }
      if (!grass) return null
      const drop = (at: Vec, tag: string): ShowStep => ({
        do: 'drop',
        what: 'seed',
        at,
        h: PAW,
        count: PAWFUL,
        tag,
      })
      return [
        { do: 'go', to: edge },
        drop(edge, 'show-rise:rock'),
        { do: 'go', to: grass },
        drop(grass, 'show-rise:grass'),
        { do: 'until', fact: 'landed', tag: id, count: 2 * PAWFUL, timeout: 30 },
        { do: 'say' },
      ]
    }
    case 'show-outside': {
      const bend = ctx.near.bends?.[0]
      return bend ? leafRace(bend, ctx) : null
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

/** A test of a wrong idea has to come out too. One rehearsal: the child is waiting. */
const worthIt = (id: ShowId, ctx: ShowCtx, plan: ShowStep[] | null): ShowStep[] | null =>
  plan && clearly(id, rehearse(plan, ctx, TRIES[0])) ? plan : null

/**
 * The kin acts out a wrong idea in the live world, where a body can test it. Null when this choice has no
 * test, or when the place for the test is not in reach; then the kin only tilts its head.
 *
 * - downwind, "toward the river": a pawful of seeds is dropped with the river straight upwind. Ends with 'say'
 *   (the measured outcome line again).
 * - lee, "stopped everywhere": the kin steps out into the open and its ears fly. No words.
 * - outside, "near bank": the two leaves again, on a bend where the near bank is the slow inside. Ends with 'say'.
 */
export function wrongPlan(id: ShowId, choice: number, ctx: ShowCtx): ShowStep[] | null {
  if (TESTABLE[id] !== choice) return null
  const d = unit(ctx.down)
  switch (id) {
    case 'show-downwind': {
      const bend = ctx.near.bends?.[0]
      // The river has to be upwind, or the seeds could drift toward it and seem to agree. Without a river in
      // reach, or with the wind blowing nearly along it, there is no honest test.
      if (!bend || !d || !ctx.dry || Math.abs(d.x) < 0.5) return null
      const at = { x: bend.x + sign(d.x) * (bend.half + 30), y: bend.y }
      if (
        !firm(
          ctx.ahead(() => ctx.t),
          at,
        )
      )
        return null
      return worthIt(id, ctx, [
        { do: 'go', to: at },
        { do: 'drop', what: 'seed', at, h: PAW, count: PAWFUL, tag: id },
        { do: 'until', fact: 'landed', tag: id, count: PAWFUL, timeout: 20 },
        { do: 'say' },
      ])
    }
    case 'show-lee': {
      const ob = ctx.near.obstacle
      const open =
        ob &&
        d &&
        openSpot(
          ctx.ahead(() => ctx.t),
          ob,
          d,
          ctx.hero,
        )
      return open ? [{ do: 'go', to: open }, { do: 'ears' }, { do: 'wait', s: 2 }] : null
    }
    case 'show-outside': {
      const other = ctx.near.bends?.find((b) => bankOf(b, ctx.hero) !== -b.k)
      return other ? worthIt(id, ctx, leafRace(other, ctx)) : null
    }
    default:
      return null
  }
}
