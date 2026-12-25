/**
 * What a child explained to a kin becomes what that kin does from then on.
 *
 * A kin that was never told about the lee braces in a gust where it stands. The same kin, told once, walks to the
 * still air behind a tree and sits down one step beside the best place, which it leaves for the child. This file
 * decides WHICH of those things is due (`habitDue`), writes the script of it (`planHabit`), finds the still air
 * (`leeSpot`), and says afterwards whether it worked, from what the body felt and what the log holds (`workedOut`).
 * It moves nothing itself: that is `life.ts`.
 *
 * Every idea has two columns, before and after. An idea belongs to the kin it was told to: another companion has
 * not heard it. Ideas about the reactions of the kin moments have no act here, but for the warm rock (docs/play.md).
 *
 * SAFETY: under thunder nobody goes to a tree, whatever they were told about the lee. A kin goes to the cottage door,
 * or presses up against the child (docs/science.md: never shelter under a tree in a thunderstorm).
 *
 * All pure. No dice, no clock, nothing saved: the one saved thing is the minute an idea first worked out.
 */
import { distance } from '../land'
import type { Id } from '../game'
import type { Explained } from '../field/teach'
import type { Fact } from '../physics/log'
import type { Vec } from '../physics/num'
import { LANE, RACE, SHOW_IDS, tagged, type ShowId, type ShowStep } from '../physics/shows'
import { HAND } from './seeds'

export type HabitId = ShowId | 'rockHeat'
export const HABIT_IDS: readonly HabitId[] = [...SHOW_IDS, 'rockHeat']
export const isHabitId = (x: unknown): x is HabitId =>
  typeof x === 'string' && (HABIT_IDS as readonly string[]).includes(x)

export interface Known {
  line: string
  /** The game minute the child said it. */
  t: number
}

/** Game minutes an idea takes to sink in. */
export const HABIT_SOAK = 180
/** Seconds between two of these things, and between two walks to the lee: a gust does not wait. */
export const HABIT_GAP = 180
export const LEE_GAP = 45
/** The first time is for the child to see: near, and with the child not running by. */
export const FIRST_NEAR = 160
export const FIRST_SLOW = 60
/** How far from the kin each kind of place may be. */
export const LEE_REACH = 120
export const ROCK_REACH = 200
export const CLOCK_REACH = { rise: 160, downwind: 120 }
export const RIVER_REACH = { bend: 160, float: 120 }
export const WARM_REACH = 160
export const DOOR_REACH = 300
/** And how far from the child, or the kin would turn back for them half way there (it follows past 190 units). */
export const NEAR_CHILD = 175
/** The most of the wind that may be left where the kin sits, for it to be worth the walk; and for it to have worked. */
export const LEE_SHARE = 0.7
export const LEE_WORKED = 0.75
/** Warm air that rises faster than a seed falls, with a little over, m/s; and a rock that is still worth lying on, K. */
export const RISE_FROM = 0.55
export const WARM_FROM = 0.3
/** Seconds without a gust before a sheltering kin thinks it is over. */
export const CALM_AFTER = 4
/** It sits this far beside the best place, across the wind. */
export const BESIDE = 14
/** How far outside the channel it stands on the bank, and how close beside a clock. */
const BANK = 12
const BY_CLOCK = 15

/** From `g.explained`, the newest entry for each idea, for this kin only. */
export function knownBy(explained: readonly Explained[] | undefined, kin: Id): Partial<Record<HabitId, Known>> {
  const out: Partial<Record<HabitId, Known>> = {}
  for (const e of explained ?? []) {
    if (e.kin !== kin || !isHabitId(e.id)) continue
    const had = out[e.id]
    if (!had || e.t >= had.t) out[e.id] = { line: e.line, t: e.t }
  }
  return out
}
/** An idea has sunk in: it is this kin's own now. */
export const sunkIn = (known: Partial<Record<HabitId, Known>>, id: HabitId, minute: number): boolean => {
  const k = known[id]
  return !!k && minute - k.t >= HABIT_SOAK
}
/** Under which name the first time is kept. */
export const habitKey = (kin: Id, id: HabitId) => `${kin}:${id}`

/** What the kin knows of the world as it makes up its mind. The places may be getters: each is looked for only if asked. */
export interface HabitCtx {
  /** Sim seconds, and the game minute. */
  t: number
  minute: number
  hero: Vec
  heroSpeed: number
  kin: Vec
  inView: boolean
  daylight: boolean
  /** The Sun is below 2 degrees. */
  low: boolean
  /** Rain, fog or dew: seeds do not fly. */
  damp: boolean
  thunder: boolean
  /** The body feels a gust now, and the seconds since it last did. */
  gust: boolean
  calmed: number
  /** Points downwind. */
  down: Vec
  lee?: LeeSpot
  /** The step in front of the cottage door, when it is near. */
  door?: Vec
  clock?: Vec
  rock?: Vec & {
    /** The air going up over it, 2.3 m up, m/s. */
    rise: number
    /** How much warmer than the grass it is, K. */
    warmer: number
  }
  /** The channel there, its bend, and the bank that can be walked to. */
  bend?: { x: number; y: number; half: number; k: number; side?: 1 | -1 }
  /** A stick, a cone or a leaf lying about that it could carry. */
  floats?: { id: number; at: Vec }
  /** Where the seeds of the clock would come down. */
  guess?: Vec
  /** Something meant to be seen may begin now (src/play/calm.ts). Left out, it may. */
  tender?: boolean
}

export type LifeStep =
  | ShowStep
  | { do: 'look'; at: 'hero' | Vec; s: number }
  | { do: 'hop'; n: number }
  /** A loose thing, carried in the mouth. */
  | { do: 'take'; id: number }
  /** One seed from a ripe head, carried. */
  | { do: 'pluck'; at: Vec }
  /** What it carries, by `lobTo` and `stepHeavy`. */
  | { do: 'toss'; to: Vec; tag: string }
  | { do: 'lie'; at: Vec; until: 'cool' | 'calm'; max: number }

const apart = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
const sign = (v: number): 1 | -1 => (v < 0 ? -1 : 1)
function unit(v: Vec): Vec | null {
  const m = Math.hypot(v.x, v.y)
  return m > 1e-9 ? { x: v.x / m, y: v.y / m } : null
}

/** The bank the kin works from: the one it can walk to, else the one it is on as the crow flies. */
const bankSide = (b: NonNullable<HabitCtx['bend']>, kin: Vec): 1 | -1 => b.side ?? sign(kin.x - b.x)
/** The lane by its own bank is the inside of the bend, where the water is slow. */
const nearIsSlow = (b: NonNullable<HabitCtx['bend']>, kin: Vec) => bankSide(b, kin) === sign(b.k)

/** Whether there is a place for it now, for a kin that has the idea (`taught`) or one that has not. */
export function inReach(id: HabitId, taught: boolean, c: HabitCtx): boolean {
  const by = (p: Vec) => apart(p, c.hero) <= NEAR_CHILD
  // Under thunder there is only the door, or the side of the child.
  if (c.thunder && id !== 'show-lee') return false
  switch (id) {
    case 'show-lee':
      // Without the idea it braces where it stands, which is a way to stand and not a thing to go and do.
      return taught && c.gust && (c.thunder || (!!c.lee && c.lee.share <= LEE_SHARE && by(c.lee.best)))
    case 'show-rise':
      return (
        taught && c.daylight && !c.damp && !!c.rock && c.rock.rise >= RISE_FROM && apart(c.rock, c.kin) <= ROCK_REACH &&
        by(c.rock) && !!c.clock && apart(c.clock, c.kin) <= CLOCK_REACH.rise && by(c.clock)
      )
    case 'show-downwind':
      return taught && !c.damp && !!c.clock && apart(c.clock, c.kin) <= CLOCK_REACH.downwind && !!c.guess && by(c.guess)
    case 'show-outside':
      return (
        !!c.floats && apart(c.floats.at, c.kin) <= RIVER_REACH.float &&
        !!c.bend && apart(c.bend, c.kin) <= RIVER_REACH.bend && by(c.bend) && (taught || nearIsSlow(c.bend, c.kin))
      )
    case 'rockHeat':
      return c.low && !c.damp && (!taught || (!!c.rock && c.rock.warmer >= WARM_FROM && apart(c.rock, c.kin) <= WARM_REACH && by(c.rock)))
  }
}

/**
 * What this kin would go and do now of its own accord, or null. `done` holds the first times (see `habitKey`), `last`
 * the sim second each was last begun, and under 'any' that of the newest one that was not a walk to the lee.
 * `first` is the first time an idea is used: a thing to be seen, so it waits for the child to be near, and slow.
 */
export function habitDue(
  known: Partial<Record<HabitId, Known>>,
  done: Record<string, number>,
  kinId: Id,
  last: Partial<Record<HabitId | 'any', number>>,
  ctx: HabitCtx,
): { id: HabitId; first: boolean; taught: boolean } | null {
  const since = (k: HabitId | 'any') => ctx.t - (last[k] ?? -Infinity)
  // A gust comes first. Of the rest, the one it has not done for the longest.
  const rest = HABIT_IDS.filter((id) => id !== 'show-lee').sort((a, b) => since(b) - since(a) || 0)
  for (const id of ['show-lee', ...rest] as HabitId[]) {
    if (id === 'show-lee' ? since(id) < LEE_GAP : since('any') < HABIT_GAP) continue
    const taught = sunkIn(known, id, ctx.minute),
      // Where it goes in a thunderstorm is not what it was told, and is never the first time of it.
      first = taught && done[habitKey(kinId, id)] === undefined && !(id === 'show-lee' && ctx.thunder)
    if (first) {
      if (ctx.tender === false || !ctx.inView || ctx.heroSpeed >= FIRST_SLOW || apart(ctx.kin, ctx.hero) > FIRST_NEAR) continue
    }
    // Later it needs no eyes on it. But it does not lie down, or run off after a stick, as the child walks by.
    else if (id !== 'show-lee' && (ctx.heroSpeed >= FIRST_SLOW || apart(ctx.kin, ctx.hero) > FIRST_NEAR)) continue
    if (inReach(id, taught, ctx)) return { id, first, taught }
  }
  return null
}

/** Looks at the child, and hops twice: watch this. */
const WATCH: readonly LifeStep[] = [
  { do: 'look', at: 'hero', s: 0.6 },
  { do: 'hop', n: 2 },
]

/** A place `r` beside the child, on the side the kin is on. */
const byHero = (c: HabitCtx, r = BESIDE): Vec => ({ x: c.hero.x + sign(c.kin.x - c.hero.x) * r, y: c.hero.y + 1 })

/**
 * The script of one of these things, or null when there is none: no place for it, or nothing to go and do (an untold
 * kin braces in a gust by its pose alone, chases any seed, and waits half way when the child holds a clock).
 */
export function planHabit(id: HabitId, taught: boolean, first: boolean, ctx: HabitCtx): LifeStep[] | null {
  const go = (steps: LifeStep[]): LifeStep[] => (first ? [...WATCH, ...steps] : steps)
  switch (id) {
    case 'show-lee': {
      if (ctx.thunder) {
        // Never a tree. The door if it is near, to the kin and to the child, and else the side of the child.
        const door = ctx.door && apart(ctx.door, ctx.kin) <= DOOR_REACH && apart(ctx.door, ctx.hero) <= NEAR_CHILD,
          at = door ? ctx.door! : byHero(ctx, 11)
        return [{ do: 'go', to: at }, { do: 'lie', at, until: 'calm', max: 60 }]
      }
      // The before form: it stands where it is with its ears flying.
      if (!taught) return [{ do: 'ears' }]
      if (!ctx.lee) return null
      const { beside } = ctx.lee
      return go([{ do: 'go', to: beside }, { do: 'lie', at: beside, until: 'calm', max: 40 }])
    }
    case 'show-rise': {
      if (!taught || !ctx.rock || !ctx.clock) return null
      const rock = { x: ctx.rock.x, y: ctx.rock.y },
        clock = { x: ctx.clock.x, y: ctx.clock.y }
      return go([
        { do: 'go', to: beside(clock, ctx.down) },
        { do: 'pluck', at: clock },
        { do: 'go', to: rock },
        { do: 'drop', what: 'seed', at: rock, h: HAND, tag: 'show-rise:rock' },
        { do: 'until', fact: 'rose', tag: 'show-rise', count: 1, timeout: 14 },
        // Only for a seed that fell: it lies down and waits for the Sun.
        { do: 'lie', at: rock, until: 'cool', max: 9 },
      ])
    }
    case 'show-downwind': {
      if (!taught || !ctx.clock || !ctx.guess) return null
      const clock = { x: ctx.clock.x, y: ctx.clock.y }
      return go([
        { do: 'go', to: beside(clock, ctx.down) },
        { do: 'shake', at: clock, tag: 'show-downwind' },
        { do: 'go', to: { x: ctx.guess.x, y: ctx.guess.y } },
        { do: 'until', fact: 'landed', tag: 'show-downwind', count: 3, timeout: 14 },
      ])
    }
    case 'show-outside': {
      const b = ctx.bend
      if (!b || !ctx.floats) return null
      const side = bankSide(b, ctx.kin),
        outer = -LANE * sign(b.k),
        // Told, it aims for the quick outer lane. Untold, for the water at its feet, which here is the slow one.
        lane = taught ? outer : LANE * side,
        bank = b.x + side * (b.half + BANK)
      return go([
        { do: 'go', to: ctx.floats.at },
        { do: 'take', id: ctx.floats.id },
        { do: 'go', to: { x: bank, y: b.y } },
        { do: 'toss', to: { x: b.x + lane * b.half, y: b.y }, tag: `show-outside:${lane === outer ? 'out' : 'in'}` },
        { do: 'until', fact: 'splashed', tag: 'show-outside', count: 1, timeout: 3 },
        { do: 'go', to: { x: bank, y: b.y + RACE } },
        { do: 'look', at: { x: b.x + lane * b.half, y: b.y + RACE }, s: 1.6 },
      ])
    }
    case 'rockHeat': {
      if (!taught) {
        const at = byHero(ctx, 18)
        return [{ do: 'go', to: at }, { do: 'lie', at, until: 'cool', max: 25 }]
      }
      if (!ctx.rock) return null
      const at = { x: ctx.rock.x, y: ctx.rock.y }
      return go([{ do: 'go', to: at }, { do: 'lie', at, until: 'cool', max: 120 }])
    }
  }
}
/** Where it stands to take a seed from a clock or shake it: a little upwind, so that the clock can be seen. */
const beside = (c: Vec, down: Vec): Vec => {
  const d = unit(down)
  return d ? { x: c.x - d.x * BY_CLOCK, y: c.y - d.y * BY_CLOCK } : c
}

/**
 * Whether it came out the way the idea says. `facts` are those of this very run. `felt` is the wind on the kin,
 * `openHere` the wind it would feel at the place it left, and `warmer` the ground under it against the grass.
 */
export function workedOut(
  id: HabitId,
  facts: readonly Fact[],
  now: { felt: number; openHere: number; warmer: number },
): boolean {
  const saw = (...kinds: Fact['kind'][]) => facts.some((f) => f.by === 'kin' && tagged(f, id) && kinds.includes(f.kind))
  switch (id) {
    case 'show-lee':
      return now.openHere > 0 && now.felt <= LEE_WORKED * now.openHere
    case 'show-rise':
      return saw('rose')
    case 'show-downwind':
      return saw('landed', 'caught')
    case 'show-outside':
      return saw('floated', 'splashed')
    case 'rockHeat':
      return now.warmer >= WARM_FROM
  }
}

export interface LeeSpot {
  /** The stillest place, which is left for the child. */
  best: Vec
  /** Where the kin sits: one step beside it, across the wind. */
  beside: Vec
  /** The share of the wind at `from` that is left where the kin sits. */
  share: number
}
/** How far behind the edge of a thing, and how far across the wind, the air is tried. */
const BEHIND = [8, 14, 20, 28]
const ACROSS = [0, 6, -6]

/**
 * The still air behind a tree or a rock. `speed` is the wind at a place, `near` the things that break it, `down` points
 * downwind, `ok` is ground where a small animal can stand and be seen. Two sit there, so the place is judged by both
 * seats together: right behind a thin trunk there is room for one only.
 */
export function leeSpot(
  speed: (x: number, y: number) => number,
  near: readonly (Vec & { r: number })[],
  from: Vec,
  down: Vec,
  ok: (x: number, y: number) => boolean,
): LeeSpot | null {
  const d = unit(down),
    open = speed(from.x, from.y)
  if (!d || !(open > 0)) return null
  let best: LeeSpot | null = null,
    least = Infinity
  for (const s of near)
    for (const back of BEHIND)
      for (const over of ACROSS) {
        const at = (across: number): Vec => ({
            x: s.x + d.x * (s.r + back) - d.y * across,
            y: s.y + d.y * (s.r + back) + d.x * across,
          }),
          p = at(over),
          here = speed(p.x, p.y)
        // Both seats at their best could not beat the best pair so far, or it is no shelter at all.
        if (here >= open || here * 2 >= least || !ok(p.x, p.y)) continue
        for (const side of [1, -1]) {
          const q = at(over + side * BESIDE),
            there = speed(q.x, q.y)
          // The child's place is never the worse of the two, and nobody sits where the child would stand in front of them.
          if (there < here || q.y < p.y - 1 || here + there >= least || !ok(q.x, q.y)) continue
          least = here + there
          best = { best: p, beside: q, share: there / open }
        }
      }
  return best
}

/** Whether the child has stepped into the place that was left for them. */
export const inPlace = (lee: LeeSpot, hero: Vec): boolean => distance(lee.best, hero) < 20
