/**
 * Kin shows: the runner.
 *
 * The companion is curious too. Now and then, once the child's own play has earned it, it wanders over to a
 * dandelion clock, a tree, a warm rock or a bend in the river and wonders about it, with a picture over its head
 * and no words. If the child comes to it, it tries the thing out with its own body, in the same air and the same
 * water as everything else, and says one sentence about what it measured. Then it asks why, and the child tells it.
 *
 * What is due and what the body does come from `src/physics/shows.ts`; every word comes from `src/physics/say.ts`
 * and is built from the event log. This file walks the kin through the steps, lets the bodies go and waits for
 * what they write down. It draws nothing (that is `src/art/shows.ts`) and it opens no card: the world goes on
 * underneath, and a child who walks away has simply walked away.
 *
 * Nothing here is saved but what the child explained (`g.explained`) and the shows that are done (`play.shown`).
 */
import type { Point } from '../land'
import { bridges, distance, halfH, river, riverWidth } from '../land'
import { stepHeavy, stepLight, LEAF_FALL, type Heavy, type Light } from '../physics/bodies'
import type { EventLog, Fact } from '../physics/log'
import { EXPLAINS, carried, confirmFor, explainFor, lineFor, steps as stepsOf } from '../physics/say'
import {
  GRASS_OUT,
  LANE,
  LEAF_H,
  RACE,
  SHOW_FIRST_AFTER,
  SHOW_FORGET,
  SHOW_WAIT,
  dueShow,
  earn,
  nothingEarned,
  planShow,
  settles,
  shelterSpots,
  tagged,
  wrongPlan,
  type ShowCtx,
  type ShowId,
  type ShowStep,
} from '../physics/shows'
import { meanProfile, type Shelter } from '../physics/air'
import type { Fields } from '../physics/types'
import { AIR, MAP, WATER } from '../physics/units'
import { bendK } from '../physics/water'
import type { Hop } from '../physics/walker'
import { TROT_HOP, hopUp, legsFrom, lookAt, walk, type Legs } from './legs'
import type { Clock } from './types'
import type { PlayEnv } from './view'
import { FALL, HAND, STALK, landingGuess } from './seeds'
import { downwind } from './wind'

/** What the world knows of the places a kin can try things out at. */
export interface ShowGround {
  /** The trees, as things that break the wind. */
  trees: readonly Shelter[]
  /** Everything that breaks the wind: the trees, and the rocks. */
  shelter?: readonly Shelter[]
  /** The bare rock that the sun warms, with the air over it, and how high its top is drawn if it can be lain on. */
  rocks: readonly (Point & { r: number; top?: number })[]
  /** Signed curvature of the river's centre line. Positive curls toward the east. */
  curve: (y: number) => number
  /** A small animal can stand here and be seen whole, with no tree, roof or ship in front of it. */
  clear: (x: number, y: number, low?: boolean) => boolean
  /** A way on foot from one place to another, round what is in between. It ends as near as feet can get. */
  route: (from: Point, to: Point) => Point[]
  /**
   * The valley's own air, water and ground read by another clock (sim seconds), so that the kin can think a try
   * through in the wind that is coming. Without it the kin thinks in the wind of the moment.
   */
  ahead?: (clock: () => number) => Air
}
type Air = PlayEnv['fields']

/** The question the child is asked, for the page to show. `pick` takes the place of the answer in `choices`. */
export interface AskRow {
  ask: string
  choices: string[]
  pick: (i: number) => void
  /** Not now. The question goes, nothing is written down, and the kin may wonder about it another time. */
  later: () => void
}

export interface ShowHost {
  shown: () => readonly ShowId[]
  rand: () => number
  /** The hands are at something: a clock held up, a stone, a breath. The child's own game comes first. */
  handsBusy: () => boolean
  /** How many things the child has begun with its hands so far: a clock picked, a breath, a throw, a tree shaken. */
  deeds: () => number
  /** The kin is ready to grow. That is what it waits for then, and a touch of the child's hand is for that. */
  ready: (env: PlayEnv) => boolean
  /** The ripe clock nearest a place, if one within reach fits. */
  clockNear: (env: PlayEnv, at: Point, within: number, fit?: (c: Clock) => boolean) => Clock | undefined
  /** Shakes up to `n` seeds off a head on its stalk. Returns the numbers of the seeds. */
  shake: (env: PlayEnv, c: Clock, n: number, tag: string) => number[]
  /** Lets one seed go. Returns its number. */
  seed: (env: PlayEnv, at: Point, h: number, tag: string) => number
  /** A number for a leaf, from the same count as the seeds. */
  nextId: () => number
  sound: (s: 'chirp' | 'plop' | 'catch') => void
  /** A few glints round the kin: it is glad. */
  glad: (at: Point) => void
  /** Where in the view something is, with a margin. */
  seen: (env: PlayEnv, p: Point, pad: number) => boolean
  say: (text: string) => void
  /** A sentence worth hearing again has been said over its head. */
  heard?: (text: string) => void
  /** The kin begins to wonder, or has done with it. */
  wonder: (on: boolean) => void
  ask: (row: AskRow | null) => void
  /** The attention budget (src/play/calm.ts): when the last loud thing began, whether one may now, and that one has or is over. */
  loudAt: () => number
  mayBegin: (env: PlayEnv) => boolean
  begun: (id: ShowId, env: PlayEnv) => void
  over: () => void
  /** How high off the ground the companion is now, and how fast it is going up. */
  leap: () => Hop
  /** The child told the kin why. */
  told: (id: ShowId, line: string, env: PlayEnv) => void
}

export type Thought = 'clock' | 'tree' | 'rock' | 'bend' | 'what'
const THOUGHT: Record<ShowId, Thought> = {
  'show-downwind': 'clock',
  'show-lee': 'tree',
  'show-rise': 'rock',
  'show-outside': 'bend',
}

export type Phase = 'wonder' | 'run' | 'said' | 'predict' | 'ask' | 'confirm'

/** A leaf let go over the river: light while it falls, then afloat. */
export interface ShowLeaf extends Point {
  id: number
  tag: string
  h: number
  look: number
  turn: number
  /** It is on the water. */
  wet: boolean
  /** It has reached the bank, or the end of the race. Seconds since. */
  over: number
  /** How far down the river the race goes. */
  goal: number
  light?: Light
  heavy?: Heavy
  done: boolean
}

/** A row of steps on the grass, from where a seed was let go to where it came down. */
export interface StepRow {
  from: Point
  to: Point
  n: number
}

interface Live {
  id: ShowId
  /** The companion whose show it is. Another one in the lead has not seen any of it. */
  kin: PlayEnv['lead']
  phase: Phase
  ctx: ShowCtx
  body: Legs
  place: Point
  /** It has stopped by its place, or as near as it will go. */
  settled: boolean
  /** Seconds in this phase. */
  age: number
  /** Seconds the hero has stood still beside the wondering kin. */
  waited: number
  /** Seconds the kin has waited to be followed to a place out of sight, and whether it is on its way there again. */
  alone: number
  back: boolean
  plan: ShowStep[]
  i: number
  /** Seconds in this step. */
  stepAge: number
  /** What this run of the plan is for: the show itself, the child's guess, or a wrong idea tried out. */
  why: 'show' | 'guess' | 'test'
  /** The sim second the run began, and the bodies let go in it. */
  since: number
  mine: Set<number>
  /** How far a seed would have flown in the open as the first seed by a tree was let go. */
  felt?: number
  /** The facts of the show itself: everything said later comes from these. */
  facts: Fact[]
  /** What is said now, and for how long. */
  line: string
  hold: number
  /** A picture over its head for a moment, and its head on one side. */
  thought?: { kind: Thought; left: number }
  tilt: number
  /** It is on its way back to the child, to where it means to stand, and where the child stood when it chose that. */
  coming: boolean
  spot?: Point
  chose?: Point
  /** What it has to say once it stands there. */
  tell: string
  /** The answers still offered, as places in the unshuffled list. */
  left: number[]
  row: boolean
  /** Where the child stood when it was asked. */
  asked?: Point
  /** What the child had begun with its hands when this phase began (`ShowHost.deeds`). */
  deeds: number
  /** The hero has walked since the kin asked for a guess; and the seconds it has stood since. */
  went: boolean
  stood: number
  /** Seconds the child has been away from where the question was asked. */
  strayed: number
  /** The last thing the kin said it had measured, for a child who did not get to read it. */
  told: string
  /** Where the child stood, and for the leaves which bank that was. */
  guess?: Point
  rows: StepRow[]
  /** Where the seeds of the show lie. */
  fallen: Point[]
}

/** How far the hero may be before the kin gives up on being answered. */
const AWAY = 190
/** And how far while it is in the middle of a show: it may have run a long way. */
const LOST = 420
/** Half the width of the cloud over a wondering kin, and of the widest bubble. */
const CLOUD_HALF = 23
const BUBBLE_HALF = 90
/** How far under the child a talking kin may stand: lower down is where the answers are laid out. */
const LOW = 36
/** How near its place the wondering kin trots, and how far from the hero it is willing to go for that. */
const BESIDE = 40
const LEASH = 105
/** Farther off than this the kin comes back to talk, to about this near. */
const COME = 110
const NEAR_BY = 62
/** The rings round the hero that the kin looks for a place to stand on. */
const RINGS = [44, 58, 72, 88]
/** The hero standing still this near the wondering kin is a yes. */
const WITH = 60
/** How near a kin must have got to a thing to do something with it. A leaf is tossed further. */
const TOUCH = 48
const TOSS = 95
const GLAD_HOP = 12
/** Seconds the kin waits for the child to walk to a guess, and how long standing still means "here". */
const GUESS_WAIT = 12
const GUESS_STAND = 1.5
const GUESS_STAY = 5
/** While the child is this near to where the question was asked, it stays for as long as they like to think. */
export const ASK_NEAR = 60
/** Seconds the question stays once they have gone farther. Then the kin lets it be, and may wonder again another time. */
export const ASK_WAIT = 40
/** Half the width of a bridge as it is drawn, with room for a leaf. */
const DECK = 34
/** A bridge this far up or down the river from the race counts as close by. */
const BRIDGE_NEAR = 110
/** The two seeds of the shelter show have to be told apart in whole steps, by two at least... */
const LEE_STEPS = 2
/** ...even if each comes down this far from where the kin thinks it will, drawn units. */
const LEE_SLACK = 6
/** And the sheltered one no farther than this share of the other: the child is asked why it fell so close. */
const LEE_SHARE = 0.6
/** And the seed over the rock has to be thought to climb this much. It counts as risen from 5 (see `ROSE_AT`). */
const CLIMB = 6
/** A seed that is meant to come down has to do so soon: a warm draught may lie over a whole meadow. Seconds. */
const SOON = 8
/** And it may gain no more height than this on the way, or it would look as if it went up too (see `ROSE_AT`). */
const LEVEL = 2
/** The kin thinks no more than this many seconds of a flight through. A seed that is still up then has gone up. */
const THINK_FOR = 12
/** The moments, seconds from now, at which a tree has to be a good one: the show takes a while to come to its seeds. */
const MOMENTS = [0, 9, 18]
/** Seconds the kin will wait for the wind to be right for what it means to try, and by a tree with its second seed. */
const LULL = 14
const LULL_AGAIN = 8
/** A guess this near the measured landing was a good one. */
const GOOD_GUESS = 40
/** The kin looks round for something to show this often, seconds... */
const LOOK = 0.25
/** ...and has thought about all the trees, rocks and bends in reach after this many looks. */
const TURNS = 32
/** How far from the hero each kind of place may be. */
const REACH = { clock: 200, tree: 200, rock: 250, river: 300 }
/** The river is looked at every this many units for its bends. */
const RIVER_STEP = 20
/** The outside leaf of a race has to be ahead by this many seconds, or whole seconds would not tell them apart. */
const CLEAR_WIN = 1.1
/** How far outside the channel the kin stands. */
const BANK = 12

/** Which bank of the river a place is on: -1 west, 1 east. The river winds, so it is asked at the height of the place. */
const bankOf = (p: Point): 1 | -1 => (p.x < river(p.y) ? -1 : 1)
/** The river runs between two places: a kin would have to go all the way round by a bridge. */
const riverBetween = (env: PlayEnv, p: Point, q: Point) =>
  bankOf(p) !== bankOf(q) && [p, q].some(({ y }) => env.fields.current(river(y), y) !== null)
/** Seconds a sentence stays up. */
export const sayFor = (text: string) => Math.max(4, 0.35 * text.split(/\s+/).filter(Boolean).length)

/** The air as it will be so many seconds from now, as far as the kin can tell. */
type Coming = (seconds: number) => Fields

/** The tree makes a difference that can be seen and counted. */
const parted = (far: number, near: number) =>
  stepsOf(far - LEE_SLACK) - stepsOf(near + LEE_SLACK) >= LEE_STEPS && near <= far * LEE_SHARE
/** The two seeds of the shelter show, thought through. Null when warm air would keep the one in the open up. */
function twoSeeds(air: Coming, open: Point, lee: Point): { far: number; near: number } | null {
  const far = drift(air, open, () => false)
  return far.time >= THINK_FOR ? null : { far: far.far, near: drift(air, lee, () => false).far }
}
/** How much height it would gain, as far as it matters: up to `want`, or until it has left the warm ground behind. */
export function climb(air: Coming, at: Point, want = CLIMB): number {
  let low = HAND,
    up = 0
  drift(air, at, (h, far) => {
    low = Math.min(low, h)
    up = Math.max(up, h - low)
    return up >= want || far > 110
  })
  return up
}
/** A seed let go here comes down soon, and does not climb on the way. */
function comesDown(air: Coming, at: Point, from = HAND): boolean {
  let low = from,
    rose = false
  const { time } = drift(air, at, (h) => (rose = h - (low = Math.min(low, h)) >= LEVEL), from)
  return !rose && time <= SOON
}
/** The air some seconds from now. */
const later =
  (air: Coming, by: number): Coming =>
  (s) =>
    air(by + s)
/** Thinks a seed through, in small strides: how far it would go from height `h`, and for how long. */
function drift(air: Coming, at: Point, enough: (h: number, far: number) => boolean, h = HAND): { far: number; time: number } {
  const p = { x: at.x, y: at.y }
  let t = 0
  for (; h > 0 && t < THINK_FOR; t += 0.1) {
    const z = h / AIR,
      f = air(t),
      w = f.wind(p.x, p.y, z),
      up = f.rise(p.x, p.y, z)
    p.x += w.x * AIR * 0.1
    p.y += w.y * AIR * 0.1
    h += (up * AIR - FALL) * 0.1
    if (enough(h, distance(p, at))) break
  }
  return { far: distance(p, at), time: t }
}

interface Reach extends Point {
  half: number
  k: number
}
/** Seconds a leaf let go over lane `n` of a reach would ride the race. Endless if it strands. */
function floatTime(r: Reach, n: number, air: Coming): number {
  const fall = falling(0, r.x + n * r.half, r.y, LEAF_H)
  while (stepLight(fall, 1 / 30, air(fall.age), LEAF_FALL) === 'air');
  const leaf = afloat(0, fall.x, fall.y, 0)
  while (leaf.state === 'float' && leaf.age < 20) {
    stepHeavy(leaf, 1 / 30, air(fall.age + leaf.age), SILENT)
    if (leaf.y >= r.y + RACE) return leaf.age
  }
  return Infinity
}
/** The leaf in the outer lane comes down this bend well ahead of the one in the inner lane, and neither strands. */
const outsideWins = (r: Reach, air: Coming) => {
  const slow = floatTime(r, LANE * r.k, air)
  return slow < Infinity && floatTime(r, -LANE * r.k, air) + CLEAR_WIN < slow
}
/** A leaf in the air. */
const falling = (id: number, x: number, y: number, h: number): Light => ({
  id,
  kind: 'leaf',
  x,
  y,
  h,
  vx: 0,
  vy: 0,
  vh: 0,
  age: 0,
  n: id,
  by: 'show',
  ox: x,
  oy: y,
  lo: h,
  up: 0,
  windSum: 0,
  rose: false,
})
/** Nobody hears what is only being thought through. */
const SILENT: EventLog = { push: () => {}, all: () => [], since: () => [], last: () => undefined, clear: () => {} }
/** A floating leaf rides as a stick does (see `loose.ts`). */
const afloat = (id: number, x: number, y: number, t0: number): Heavy => ({
  id,
  kind: 'stick',
  state: 'float',
  x,
  y,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  skips: 0,
  age: 0,
  by: 'show',
  ox: x,
  oy: y,
  t0,
})
/**
 * The reach of the river that begins at `y`, if it is a bend to race leaves on. It counts when a leaf in its outer lane
 * really does come down it ahead of one in its inner lane: where one bend runs straight into the next there is no telling.
 */
function bendAt(y: number, curve: (y: number) => number, env: PlayEnv): Reach | undefined {
  const wet = (y: number) => env.fields.current(river(y), y) !== null
  if (!wet(y) || !wet(y + RACE)) return undefined
  // Not under a bridge, where nobody could see who is ahead.
  if (bridges.some((b) => b > y - DECK && b < y + RACE + DECK)) return undefined
  const k = bendK(curve(y)),
    at = { x: river(y), y, half: riverWidth(y), k },
    still = { ...env.fields, wind: () => ({ x: 0, y: 0 }) }
  return Math.abs(k) === 1 && outsideWins(at, () => still) ? at : undefined
}

export function createShows(host: ShowHost) {
  let live: Live | undefined,
    /** The sim second the companion first followed. */
    joinedAt: number | null = null,
    now = 0,
    /** When the last show was over. */
    overAt = -1e9,
    /** A show is due and waits only for a notice or a note of the page to be over. */
    waiting = false,
    /** The sim second a show was last seen to be due. Its place comes round only every few seconds. */
    dueAt = -1e9,
    tick = 0,
    listened = 0,
    /** The bends of the river found so far, and how far down it the kin has looked for them. */
    bends: Reach[] = [],
    lookedTo = -halfH,
    leaves: ShowLeaf[] = [],
    /** The newest fact that has been looked at for what the child's play has earned. */
    heard: Fact | undefined
  const has = nothingEarned()

  // ---------- thinking ahead ----------

  /** The kin's own look at the air to come, and the sim second it is looking at. */
  let looking: { from: NonNullable<ShowGround['ahead']>; air: Air } | undefined,
    clock = 0
  function coming(env: PlayEnv): Coming {
    const from = env.ground?.ahead
    if (!from) return () => env.fields
    if (looking?.from !== from) looking = { from, air: from(() => clock) }
    const { air } = looking
    // The gusts on their way now blow in what is to come as well.
    air.fronts?.splice(0, Infinity, ...(env.fields.fronts ?? []))
    return (s) => {
      clock = env.sim + s
      return air
    }
  }

  /** Takes in what the child's play has written down since the last look, before the log moves on. */
  function listen(log: EventLog) {
    const all = log.all()
    for (const f of all.slice(heard ? all.lastIndexOf(heard) + 1 : 0)) earn(has, f)
    heard = all[all.length - 1] ?? heard
  }

  // ---------- where a show could be ----------

  /** Looks at the next reach of the river. One takes a few milliseconds, all of them far longer than a frame. */
  function lookDownRiver(env: PlayEnv): boolean {
    if (!env.ground || lookedTo > halfH - RACE) return false
    const bend = bendAt(lookedTo, env.ground.curve, env)
    if (bend) bends.push(bend)
    lookedTo += RIVER_STEP
    return true
  }

  /** The nearest of some places within reach that fits. */
  const nearest = <T extends Point>(list: readonly T[], from: Point, within: number, fit: (p: T, i: number) => boolean) => {
    let best: T | undefined,
      near = within
    for (const [i, p] of list.entries()) {
      const d = distance(p, from)
      if (d < near && fit(p, i)) {
        near = d
        best = p
      }
    }
    return best
  }

  /** Where the kin stands to shake a clock: a little upwind of it, so that the clock and what leaves it can be seen. */
  const beside = (c: Point, down: Point, env: PlayEnv): Point => {
    for (const out of [15, -15]) {
      const p = { x: c.x - down.x * out, y: c.y - down.y * out }
      if (env.open(p.x, p.y)) return p
    }
    return { x: c.x, y: c.y }
  }
  /** Where the kin thinks the seeds of a clock will come down in the wind it feels now. */
  const guessFrom = (c: Point, env: PlayEnv): Point => {
    // The wind at head height, slower on average over the fall from the stalk.
    const w = env.fields.wind(c.x, c.y, 2),
      slow = meanProfile((STALK + 2) / AIR)
    return landingGuess(c, STALK + 2, { x: w.x * slow, y: w.y * slow })
  }
  /**
   * The world as the planner wants it. Each place is looked for only if it is asked about. Thinking a try through at
   * every tree, rock and bend in reach takes a while, so each look round (`turn`) goes over a few of them.
   */
  function context(env: PlayEnv, busy: boolean, turn?: number): ShowCtx {
    const g = env.ground,
      down = downwind(env.sky.weather.windFrom),
      hero = { x: env.hero.x, y: env.hero.y },
      found: Partial<Record<'clock' | 'tree' | 'rock' | 'bend' | 'inner', unknown>> = {}
    const once = <T>(key: keyof typeof found, find: () => T): T => {
      if (!(key in found)) found[key] = find()
      return found[key] as T
    }
    const mine = (i: number) => turn === undefined || i % TURNS === turn % TURNS
    /** What is farther up than this lies behind the page's own things. They come down lower on a tall, narrow screen. */
    const sky = hero.y - env.h / 2 + (env.roof ?? 0) * (env.h > env.w ? 2.7 : 1.5)
    /** The kin can stand here, on the child's side of the river, and be seen whole. */
    const stand = (p: Point) => p.y > sky && (g?.clear ?? env.clear)(p.x, p.y) && !riverBetween(env, p, hero)
    const side = bankOf(hero),
      air = coming(env),
      weather = env.sky.weather,
      // No seed flies in the wet: the clocks are shut then, and the kin has none to let go.
      damp = weather.rain > 0 || weather.fog || env.wet > 0.35 || env.dewy > 0.45
    /** A reach has a bank to stand on, on the hero's side, at both ends of the race. */
    const banks = (r: { x: number; y: number; half: number }) => {
      return [0, RACE].every((d) => {
        const x = r.x + side * (r.half + BANK)
        return [0, 8, 16].some((out) => stand({ x: x + side * out, y: r.y + d }))
      })
    }
    const clock = () =>
      once('clock', () => {
        // Seeds that will come down soon and on open ground, where they can be seen lying.
        const fit = (c: Clock) => {
          const p = guessFrom(c, env)
          return (
            env.open(p.x, p.y) &&
            distance(p, c) > 20 &&
            stand(p) &&
            stand(beside(c, down, env)) &&
            MOMENTS.every((m) => comesDown(later(air, m), c, STALK))
          )
        }
        const c = host.clockNear(env, hero, REACH.clock, fit)
        return c ? { x: c.x, y: c.y } : undefined
      })
    return {
      t: env.sim,
      joinedAt: env.lead ? joinedAt : null,
      // One thing at a time is for calm.ts to say. A show leaves its whole gap after it is over besides, so that a
      // question nobody wanted is not soon there again.
      lastShowAt: Math.max(host.loudAt(), overAt),
      busy,
      hero,
      down,
      get guess() {
        const c = clock()
        return c ? guessFrom(c, env) : undefined
      },
      near: {
        get clock() {
          return clock()
        },
        get obstacle() {
          return once('tree', () => {
            if (!g || damp) return undefined
            let best: (Point & { r: number; side: 1 | -1 }) | undefined,
              most = 0
            for (const [i, s] of g.trees.entries()) {
              if (!mine(i) || distance(s, hero) > REACH.tree) continue
              for (const side of [1, -1] as const) {
                const { open, lee } = shelterSpots(s, down, side)
                // Its shelter has to reach past where the kin will stand.
                if (8 * s.h * MAP < distance(lee, s) * 1.6 || !stand(lee)) break
                if (!stand(open)) continue
                // Thought through, now and a little later: the two seeds have to come down well over a step apart every
                // time, or it is a gust and not the tree that parts them. Another tree may shelter the open spot, and
                // a grove shelters better than one tree.
                let gap = Infinity
                for (const m of MOMENTS) {
                  const two = twoSeeds(later(air, m), open, lee)
                  gap = two && parted(two.far, two.near) ? Math.min(gap, two.far - two.near) : 0
                  if (gap <= most) break
                }
                if (gap <= most) continue
                most = gap
                best = { x: s.x, y: s.y, r: s.r, side }
              }
            }
            return best
          })
        },
        get rock() {
          return once('rock', () => {
            if (!g || damp) return undefined
            // Of all the warm rocks in reach the one that would lift a seed the highest: the wind will have changed a
            // little by the time the seed is let go.
            let best: Point | undefined,
              most = CLIMB
            for (const [i, r] of g.rocks.entries()) {
              if (!mine(i)) continue
              if (distance(r, hero) >= REACH.rock || env.fields.rise(r.x, r.y, HAND / AIR) * AIR < FALL) continue
              // Let go upwind of the middle, so that the seed has the whole of the warm ground to cross. The other seed,
              // off to the child's side over grass (see `planShow`), must not find warm ground of its own.
              if (riverBetween(env, r, hero)) continue
              for (const k of [1.4, 1, 0.5]) {
                const at = { x: r.x - down.x * r.r * k, y: r.y - down.y * r.r * k },
                  up = climb(air, at, most + 1)
                if (up <= most) continue
                const side = Math.sign((hero.x - at.x) * -down.y + (hero.y - at.y) * down.x) || 1,
                  grass = { x: at.x - down.y * side * GRASS_OUT, y: at.y + down.x * side * GRASS_OUT }
                // And it has to be grass, or there is nothing to say about grass.
                if (!stand(grass) || env.fields.ground(grass.x, grass.y).kind !== 'grass') continue
                if (!MOMENTS.every((m) => comesDown(later(air, m), grass))) continue
                best = at
                most = up
              }
            }
            return best
          })
        },
        get bend() {
          return once('bend', () => {
            // The wind of the moment has its say too: it can push a leaf ashore.
            const r = nearest(bends, hero, REACH.river, (r, i) => mine(i) && banks(r) && outsideWins(r, air))
            return r && { ...r, side }
          })
        },
        get inner() {
          return once('inner', () => {
            const slow = bends.filter((r) => r.k === side),
              r = nearest(slow, hero, REACH.river, (r) => banks(r) && outsideWins(r, air))
            return r && { ...r, side }
          })
        },
      },
    }
  }

  /** Whether what is over the kin's head at `p`, a cloud or a wide bubble, would hide the child. */
  const hides = (p: Point, hero: Point, half: number) =>
    Math.abs(p.x - hero.x) < half + 12 && p.y > hero.y - 8 && p.y < hero.y + 84
  /**
   * A place round the child where the kin can be seen whole and hides nobody: the nearest to where it is, or, for a
   * wondering kin, the nearest to the thing it wonders about. No more than `below` under the child. Undefined when there is none in the view.
   */
  function standing(env: PlayEnv, b: Point, half: number, below: number, by?: Point): Point | undefined {
    const clear = env.ground?.clear ?? env.clear
    let best: Point | undefined,
      least = Infinity
    for (const r of RINGS)
      for (let a = 0; a < 16; a++) {
        const p = { x: env.hero.x + Math.cos((a * Math.PI) / 8) * r, y: env.hero.y + Math.sin((a * Math.PI) / 8) * r },
          cost = by ? distance(p, by) + distance(p, b) * 0.2 : distance(p, b)
        if (cost >= least || (by && distance(p, by) < 14) || hides(p, env.hero, half)) continue
        if (p.y > env.hero.y + below || !host.seen(env, p, -30) || !clear(p.x, p.y) || env.veiled?.(p.x, p.y)) continue
        if (riverBetween(env, p, env.hero)) continue
        least = cost
        best = p
      }
    return best
  }

  const placeOf = (id: ShowId, c: ShowCtx): Point | undefined =>
    id === 'show-downwind' ? c.near.clock : id === 'show-lee' ? c.near.obstacle : id === 'show-rise' ? c.near.rock : c.near.bend

  // ---------- beginning and ending ----------

  function begin(id: ShowId, ctx: ShowCtx, env: PlayEnv): boolean {
    const place = placeOf(id, ctx)
    if (!place) return false
    host.begun(id, env)
    waiting = false
    leaves = []
    live = {
      id,
      kin: env.lead,
      phase: 'wonder',
      ctx,
      place: { x: place.x, y: place.y },
      settled: false,
      body: legsFrom(env, place.x >= env.partner.x ? 1 : -1, host.leap()),
      age: 0,
      waited: 0,
      alone: 0,
      back: false,
      plan: [],
      i: 0,
      stepAge: 0,
      why: 'show',
      since: env.sim,
      mine: new Set(),
      facts: [],
      line: '',
      hold: 0,
      tilt: 0,
      coming: false,
      tell: '',
      left: [],
      row: false,
      deeds: 0,
      went: false,
      stood: 0,
      strayed: 0,
      told: '',
      rows: [],
      fallen: [],
    }
    host.wonder(true)
    return true
  }
  /** It is over, with nothing said about that: the kin goes back to the hero's side. */
  function end() {
    if (!live) return
    host.over()
    overAt = now
    if (live.phase === 'wonder') host.wonder(false)
    if (live.line) host.say('')
    if (live.row) host.ask(null)
    live = undefined
  }
  const phase = (l: Live, to: Phase) => {
    if (l.phase === 'wonder') host.wonder(false)
    l.phase = to
    l.age = 0
    l.deeds = host.deeds()
  }
  /** Says one sentence. It stays up until it has been read, or until the next one. */
  function speak(l: Live, text: string) {
    if (l.line !== text) host.say(text)
    l.line = text
    l.hold = sayFor(text)
  }
  function hush(l: Live) {
    if (l.line) host.say('')
    l.line = ''
  }

  // ---------- leaves on the river ----------

  function dropLeaf(l: Live, at: Point, h: number, tag: string) {
    const id = host.nextId()
    l.mine.add(id)
    leaves.push({
      id,
      tag,
      x: at.x,
      y: at.y,
      h,
      // The one farther from the kin is gold and its own is red, so a child can tell them apart all the way down.
      look: tag.includes(':far') ? 1 : 0,
      turn: 0,
      wet: false,
      over: 0,
      goal: at.y + RACE,
      done: false,
      light: falling(id, at.x, at.y, h),
    })
  }
  function floatLeaves(dt: number, env: PlayEnv) {
    for (let i = leaves.length - 1; i >= 0; i--) {
      const q = leaves[i]
      if (q.done && (q.over += dt) > 2.5) {
        leaves.splice(i, 1)
        continue
      }
      const note = (kind: 'floated' | 'beached') => {
        q.done = true
        env.log.push({
          kind,
          t: env.sim,
          id: q.id,
          what: 'leaf',
          by: 'show',
          x: q.x,
          y: q.y,
          aloft: q.heavy?.age ?? 0,
          speed: q.heavy ? Math.hypot(q.heavy.vx, q.heavy.vy) / WATER : 0,
          tag: q.tag,
        })
      }
      if (q.light) {
        const was = stepLight(q.light, dt, env.fields, LEAF_FALL)
        q.x = q.light.x
        q.y = q.light.y
        q.h = q.light.h
        q.turn += dt * 2.4
        if (was === 'air') continue
        const on = env.fields.ground(q.x, q.y).kind === 'water'
        q.light = undefined
        q.h = 0
        if (!on || was === 'away') {
          note('beached')
          continue
        }
        q.wet = true
        host.sound('plop')
        q.heavy = afloat(q.id, q.x, q.y, env.sim)
      }
      if (!q.heavy || q.heavy.state !== 'float') continue
      // Afloat it rides as every loose thing does. What it meets is told by the race and not twice.
      stepHeavy(q.heavy, dt, env.fields, SILENT)
      q.x = q.heavy.x
      q.y = q.heavy.y
      q.turn += dt * 0.5
      if (q.done) continue
      if (q.heavy.state !== 'float') note('beached')
      else if (q.y >= q.goal) note('floated')
    }
  }

  // ---------- running a plan ----------

  function run(l: Live, plan: ShowStep[], why: Live['why'], env: PlayEnv) {
    hush(l)
    phase(l, 'run')
    l.plan = plan
    l.why = why
    l.i = 0
    l.stepAge = 0
    l.coming = false
    l.tell = ''
    l.chose = undefined
    l.body.route = undefined
    l.since = env.sim
    l.mine = new Set()
    l.alone = 0
    l.back = false
    if (why !== 'test') {
      l.rows = []
      l.fallen = []
    }
  }
  /** What the bodies of this run have written down. */
  const factsOf = (l: Live, env: PlayEnv) =>
    env.log.since(l.since).filter((f) => l.mine.has(f.id) && tagged(f, l.id))
  const meanLanding = (facts: readonly Fact[]): Point | undefined => {
    const down = facts.filter((f) => f.kind === 'landed')
    if (!down.length) return undefined
    return {
      x: down.reduce((n, f) => n + f.x, 0) / down.length,
      y: down.reduce((n, f) => n + f.y, 0) / down.length,
    }
  }

  function next(l: Live) {
    l.i++
    l.stepAge = 0
    l.alone = 0
    l.body.route = undefined
  }

  /** Where the kin stands for the step it is at: the end of the last way it was sent. */
  function spotOf(l: Live, env: PlayEnv): Point {
    for (let i = l.i; i >= 0; i--) {
      const s = l.plan[i]
      if (s.do === 'go') return l.plan[i + 1]?.do === 'shake' ? beside(s.to, l.ctx.down, env) : s.to
    }
    return l.body
  }
  /** This run cannot be finished. A show ends there. A try that belongs to the question only leads back to it. */
  function giveUp(l: Live) {
    if (l.why === 'show') return end()
    l.back = false
    l.alone = 0
    offer(l)
  }

  /**
   * Whether this is a good moment to let go. Gusts go by in a few seconds, and the wind has a hand in every one of the
   * shows, so the kin holds on to what it has, with its ears to the wind, until a fair test can be made. It does not
   * wait for ever: after a while it lets go all the same, and says what it saw.
   */
  function ready(l: Live, s: ShowStep, dt: number, env: PlayEnv): boolean {
    if (s.do !== 'drop') return true
    const drops = l.plan.flatMap((x) => (x.do === 'drop' ? [x] : [])),
      first = s === drops[0]
    if (l.stepAge >= (first ? LULL : LULL_AGAIN)) return true
    // Thinking it through takes a moment, so it is done a few times a second.
    if (l.stepAge % (l.id === 'show-outside' ? 0.5 : 0.1) >= dt) return false
    const air = coming(env)
    if (l.id === 'show-rise') {
      // The seed beside the rock is only something to compare with when no stray warm air takes it too.
      if (!first) return comesDown(air, s.at)
      // A lull over the warm rock, so that the seed is not blown off it. At first only a good one will do, later one
      // that will just do.
      const lift = l.stepAge < LULL / 2 ? CLIMB + 3 : CLIMB + 1.5
      return climb(air, s.at, lift) >= lift
    }
    if (l.id === 'show-lee') {
      // The two seeds have to fly in the same wind, or their steps say nothing about the tree. So the first is held
      // until there is wind enough to tell the two places apart, and the second until the wind out in the open is about
      // what it was for the first. The wind swings a little too, and the tree has to stand in its way both times.
      const two = twoSeeds(air, drops[0].at, drops[1].at)
      if (!two) return false
      const { far, near } = two,
        open = first ? far : (l.felt ?? far)
      if (!parted(open, near)) return false
      if (!first) return Math.abs(far - open) < open * 0.25
      l.felt = far
      return true
    }
    // The leaves: a gust would push them ashore. The second goes with the first.
    const bend = l.ctx.near.bend
    return !first || !bend || outsideWins(bend, air)
  }

  function running(l: Live, dt: number, env: PlayEnv) {
    const b = l.body
    l.stepAge += dt
    // Steps that take no time follow on in the same tick: two leaves let go together have one start.
    for (let guard = 0; guard < 6 && live === l && l.phase === 'run'; guard++) {
      const s = l.plan[l.i]
      if (!s) return done(l, env)
      if (s.do === 'go') {
        if (!walk(b, spotOf(l, env), env, dt) && l.stepAge < 14) return
        next(l)
        return
      }
      if (s.do === 'drop' || s.do === 'shake') {
        const at = s.at
        // Nothing is let go while the child cannot see it. The kin comes back to the edge of the view, bounces there
        // until the child follows, and then runs on ahead to its place.
        const spot = spotOf(l, env)
        if (!host.seen(env, spot, -14)) {
          if (l.alone % 0.5 < dt) b.route = undefined
          const hidden = !host.seen(env, b, -26)
          walk(b, hidden ? env.hero : undefined, env, dt)
          if (!hidden) lookAt(b, env.hero)
          l.alone += dt
          l.stepAge = 0
          if (!hidden && l.alone % 1.6 < dt) hopUp(b, TROT_HOP + 3)
          if (l.alone > SHOW_FORGET) giveUp(l)
          return
        }
        if (l.alone > 0) {
          l.alone = 0
          l.back = true
          b.route = undefined
        }
        if (l.back) {
          if (!walk(b, spot, env, dt) && l.stepAge < 6) return
          l.back = false
          l.stepAge = 0
        }
        lookAt(b, at)
        if (l.stepAge < 0.35) {
          walk(b, undefined, env, dt)
          return
        }
        if (l.why === 'show' && !ready(l, s, dt, env)) {
          walk(b, undefined, env, dt)
          return
        }
        if (distance(b, at) > (s.do === 'drop' && s.what === 'leaf' ? TOSS : TOUCH)) return giveUp(l)
        hopUp(b, TROT_HOP + 2)
        if (s.do === 'shake') {
          // The wind may have emptied the head by now. Another one close by will do, else there is nothing to show.
          const c = host.clockNear(env, at, 12)
          if (!c) return giveUp(l)
          for (const n of host.shake(env, c, 3, s.tag)) l.mine.add(n)
        } else if (s.what === 'seed') l.mine.add(host.seed(env, at, s.h, s.tag))
        else dropLeaf(l, at, s.h, s.tag)
        const leafNext = l.plan[l.i + 1]
        next(l)
        // The second leaf goes with the first.
        if (s.do === 'drop' && s.what === 'leaf' && leafNext?.do === 'drop') l.stepAge = 1
        continue
      }
      walk(b, undefined, env, dt)
      if (s.do === 'ears') {
        // They hang in the real wind all the time (src/play/look.ts). It only stands still long enough for that to be seen.
        if (l.stepAge < 1.2) return
        next(l)
        return
      }
      if (s.do === 'wait') {
        if (l.stepAge < s.s) return
        next(l)
        return
      }
      if (s.do === 'until') {
        const facts = factsOf(l, env),
          got = facts.filter((f) => tagged(f, s.tag) && settles(s.fact, f.kind)).length,
          // A seed the warm air took may stay up for a minute. Once each has climbed or come down, that is all
          // there is to see.
          went = (tag: string) => facts.some((f) => tagged(f, tag) && (f.kind === 'rose' || f.kind === 'landed')),
          enough = l.id === 'show-rise' && went('show-rise:rock') && went('show-rise:grass') && l.stepAge > 2.5
        l.fallen = lying(facts)
        const race = leaves.find((q) => !q.done)
        if (race) lookAt(b, race)
        else lookAt(b, { x: b.x + l.ctx.down.x * -40, y: b.y })
        if (got < s.count && !enough && l.stepAge < s.timeout) return
        next(l)
        return
      }
      if (s.do === 'point') {
        const at = meanLanding(factsOf(l, env)) ?? s.at
        if (l.stepAge <= dt * 1.5) {
          lookAt(b, at)
          hopUp(b, TROT_HOP + 3)
          // Its own guess was well off: it is as surprised as anyone.
          if (distance(at, s.at) > GOOD_GUESS) l.thought = { kind: 'what', left: 1.6 }
        }
        lookAt(b, at)
        if (l.stepAge < (l.thought ? 1.6 : 0.7)) return
        next(l)
        return
      }
      // 'say': the plan is through.
      next(l)
      return done(l, env)
    }
  }

  /** Where the seeds of a run lie. One that came down on the river has floated off. */
  const lying = (facts: readonly Fact[]): Point[] =>
    facts.filter((f) => f.kind === 'landed' && f.ground !== 'water').map((f) => ({ x: f.x, y: f.y }))
  /** The rows of steps on the grass that go with a sentence about how far. */
  function layRows(l: Live, facts: readonly Fact[]) {
    l.rows = []
    l.fallen = lying(facts)
    const groups =
      l.id === 'show-downwind' ? ['show-downwind'] : l.id === 'show-lee' ? ['show-lee:open', 'show-lee:lee'] : []
    for (const tag of groups) {
      const down = facts.filter((f) => f.kind === 'landed' && tagged(f, tag) && f.from && f.far !== undefined),
        to = meanLanding(down)
      if (!to) continue
      // As many as the sentence says.
      l.rows.push({ from: { x: down[0].from!.x, y: down[0].from!.y }, to, n: stepsOf(carried(down)!) })
    }
  }

  /** A plan has run to its end. */
  function done(l: Live, env: PlayEnv) {
    const facts = factsOf(l, env)
    if (l.why === 'guess') {
      layRows(l, facts)
      judge(l, facts, env)
      return offer(l)
    }
    const line = lineFor(l.id, facts)
    if (l.why === 'test') {
      if (!line || l.plan[l.plan.length - 1]?.do !== 'say') return offer(l)
      layRows(l, facts)
      l.tell = line
      return phase(l, 'said')
    }
    if (!line) return end()
    l.facts = facts
    layRows(l, facts)
    l.tell = line
    phase(l, 'said')
  }

  // ---------- the child's guess ----------

  /** Standing on the bank where the leaves race. */
  const byRace = (l: Live, p: Point) =>
    Math.abs(p.x - river(p.y)) < riverWidth(p.y) + 40 && Math.abs(p.y - l.place.y - RACE / 2) < 70
  /** For the leaves the child picks a bank, so both banks have to be in reach: there has to be a bridge close by. */
  const canGuess = (l: Live) =>
    l.id !== 'show-outside' || bridges.some((y) => Math.abs(y - l.place.y) < BRIDGE_NEAR)
  function judge(l: Live, facts: readonly Fact[], env: PlayEnv) {
    let good = false
    if (l.id === 'show-downwind') {
      const at = meanLanding(facts)
      good = !!at && !!l.guess && distance(at, l.guess) <= GOOD_GUESS
    } else {
      const time = (part: string) => facts.find((f) => f.kind === 'floated' && tagged(f, `${l.id}:${part}`))?.aloft,
        far = time('far') ?? Infinity,
        near = time('near') ?? Infinity
      // The kin stood on the hero's side when it planned, so the near leaf is the one by that bank.
      const pick = l.guess && bankOf(l.guess) === l.ctx.near.bend?.side ? near : far
      good = Number.isFinite(pick) && pick === Math.min(far, near) && far !== near
    }
    if (good) {
      hopUp(l.body, GLAD_HOP)
      host.sound('catch')
      host.glad(l.body)
    } else host.sound('chirp')
    lookAt(l.body, env.hero)
  }

  // ---------- asking why ----------

  /** Asks why, with the answers that are left. */
  function offer(l: Live) {
    hush(l)
    phase(l, 'ask')
  }
  function openRow(l: Live, env: PlayEnv) {
    l.asked = { x: env.hero.x, y: env.hero.y }
    l.strayed = 0
    l.age = 0
    const x = explainFor(l.id, l.facts) ?? EXPLAINS[l.id]
    if (!l.left.length) {
      l.left = [0, 1, 2]
      for (let i = l.left.length - 1; i > 0; i--) {
        const j = Math.floor(host.rand() * (i + 1))
        ;[l.left[i], l.left[j]] = [l.left[j], l.left[i]]
      }
    }
    const now = l.left.slice()
    l.row = true
    host.ask({
      ask: x.ask,
      choices: now.map((i) => x.choices[i]),
      pick: (i) => {
        if (live === l && l.phase === 'ask' && l.row && now[i] !== undefined) picked = now[i]
      },
      later: () => {
        if (live === l && l.phase === 'ask' && l.row) picked = LATER
      },
    })
  }
  /** The answer just given. It is taken up on the next step, so that a click never moves a body between steps. */
  let picked: number | undefined
  const LATER = -1
  function answerGiven(l: Live, i: number, env: PlayEnv) {
    const x = EXPLAINS[l.id]
    l.row = false
    host.ask(null)
    if (i === x.right) {
      host.told(l.id, x.choices[i], env)
      hopUp(l.body, GLAD_HOP)
      host.glad(l.body)
      lookAt(l.body, env.hero)
      const yes = confirmFor(l.id, l.facts)
      if (yes) {
        speak(l, yes)
        host.heard?.(yes)
      }
      return phase(l, 'confirm')
    }
    l.left = l.left.filter((n) => n !== i)
    // A wrong idea is an idea: where a body can test it, the kin goes and does.
    // In the shelter of the same tree as before, though the best one may be another by now.
    const now = context(env, false),
      plan = wrongPlan(l.id, i, {
        ...now,
        near: {
          obstacle: l.ctx.near.obstacle,
          get bend() {
            return now.near.bend
          },
          get inner() {
            return now.near.inner
          },
        },
      })
    if (plan) return run(l, plan, 'test', env)
    host.sound('chirp')
    l.tilt = 1.3
    l.thought = { kind: 'what', left: 1.3 }
    phase(l, 'ask')
  }

  // ---------- one step ----------

  function step(dt: number, env: PlayEnv) {
    now = env.sim
    if (env.lead) joinedAt ??= env.sim
    if ((listened += dt) >= 0.5) {
      listened = 0
      listen(env.log)
    }
    if (leaves.length) floatLeaves(dt, env)
    if (live && (env.hold || env.lead !== live.kin)) end()
    if (!live) {
      picked = undefined
      if ((tick += dt) < LOOK) return
      tick = 0
      // Done well before the first show can be due.
      while (lookDownRiver(env) && !env.fields.current(river(lookedTo), lookedTo));
      waiting = waiting && !env.hold && !!env.lead && env.sim - dueAt <= TURNS * LOOK
      if (!env.lead || env.hold || joinedAt === null || host.ready(env)) return
      if (env.sim - joinedAt < SHOW_FIRST_AFTER || !host.mayBegin(env)) return
      listen(env.log)
      // Asked as if the kin were free, so that a notice does not begin just ahead of a show that is due.
      const ctx = context(env, false, Math.floor(env.sim / LOOK)),
        id = dueShow(has, host.shown(), ctx)
      if (!id) return
      // Off after seeds, it comes back to the child first.
      if (distance(env.partner, env.hero) > LEASH) return
      // Hands may be full for as long as the child likes. The kin does not hold back what it notices for all that time.
      if (host.handsBusy()) return
      if (env.noticing || env.reading) {
        waiting = true
        dueAt = env.sim
      } else begin(id, ctx, env)
      return
    }
    const l = live,
      b = l.body,
      off = distance(env.hero, b)
    l.age += dt
    l.tilt = Math.max(0, l.tilt - dt)
    if (l.thought && (l.thought.left -= dt) <= 0) l.thought = undefined
    if (l.phase === 'wonder') {
      // The child has a game of its own in hand: the kin would rather play that.
      if (host.handsBusy() || env.noticing || host.ready(env)) return end()
      if (off > AWAY || l.age > SHOW_FORGET + (off > WITH ? 0 : SHOW_WAIT)) return end()
      if (!l.chose) {
        l.chose = { x: env.hero.x, y: env.hero.y }
        // Not far under the child, where the notes of the page come up, unless there is nowhere else.
        l.spot = standing(env, b, CLOUD_HALF, LOW, l.place) ?? standing(env, b, CLOUD_HALF, 90, l.place)
      }
      if (!l.settled && !l.spot && (distance(b, l.place) <= BESIDE || off >= LEASH)) l.settled = true
      if (walk(b, l.settled ? undefined : (l.spot ?? l.place), env, dt)) l.settled = true
      // It looks at the thing, then round at the child, then at the thing again.
      if (l.settled) lookAt(b, l.age % 3 < 1.9 ? l.place : env.hero)
      l.waited = !env.moving && off <= WITH ? l.waited + dt : 0
      if (l.waited >= SHOW_WAIT) yes(l, env)
      return
    }
    // It may have run a long way for the show, and has to come all that way back before it can say a word.
    if (off > (l.phase === 'run' || l.coming || l.tell ? LOST : AWAY + 40)) return end()
    if (l.phase === 'run') return running(l, dt, env)
    // From here on the kin stands by the child and talks. If the show took it off somewhere, it comes back first.
    if (l.phase !== 'predict') comeBy(l, off, env, dt)
    else walk(b, undefined, env, dt)
    if (!l.coming) lookAt(b, env.hero)
    if (l.phase === 'said') {
      if (l.tell) {
        // It says it when it stands where it can be read, or after a while all the same.
        if (l.coming && l.age < 6) return
        speak(l, (l.told = l.tell))
        host.heard?.(l.told)
        l.tell = ''
        l.age = 0
      }
      if (l.age < l.hold) return
      if (l.why === 'test') return offer(l)
      // Nothing was seen that has a reason to find: the kin leaves it at what it measured.
      if (confirmFor(l.id, l.facts) === null) return end()
      const predict = EXPLAINS[l.id].predict
      if (!predict || !canGuess(l)) return offer(l)
      speak(l, predict)
      l.went = false
      l.stood = 0
      phase(l, 'predict')
      return
    }
    // The child has begun something of its own: it is not kept from it by a question.
    if ((l.phase === 'predict' || l.phase === 'ask') && host.deeds() !== l.deeds) return end()
    if (l.phase === 'predict') {
      if (off > AWAY) return end()
      if (env.moving) {
        l.went = true
        l.stood = 0
      } else l.stood += dt
      // A child who is by the leaf it believes in already has only to stay.
      const stays = l.id === 'show-outside' && l.stood >= GUESS_STAY && byRace(l, env.hero)
      if ((l.went && l.stood >= GUESS_STAND) || stays) {
        l.guess = { x: env.hero.x, y: env.hero.y }
        // The same thing again, with the same body, in the wind and the water of now.
        const ctx = context(env, false),
          ripe = l.id === 'show-downwind' ? host.clockNear(env, l.place, 90) : undefined
        const plan =
          l.id === 'show-downwind'
            ? ripe && planShow(l.id, { ...ctx, guess: undefined, near: { clock: { x: ripe.x, y: ripe.y } } })
            : planShow(l.id, l.ctx)
        if (!plan) return offer(l)
        // The spot is the child's to be right about, so the kin stays by the clock and does not run to one of its own.
        return run(l, plan.filter((s, i) => s.do !== 'point' && !(l.id === 'show-downwind' && s.do === 'go' && i > 0)), 'guess', env)
      }
      // A child who has set off for a place is not called back from it.
      if (l.age > GUESS_WAIT && !l.went) offer(l)
      return
    }
    if (l.phase === 'ask') {
      // The child walked off from the question, whether or not the kin has trotted after it.
      if (l.row && (off > AWAY || distance(env.hero, l.asked ?? env.hero) > AWAY)) return end()
      if (picked !== undefined) {
        const i = picked
        picked = undefined
        if (i === LATER) return end()
        return answerGiven(l, i, env)
      }
      // The one who stays may think for as long as they like. Behind the back of one who has gone on, it closes.
      l.strayed = distance(env.hero, l.asked ?? env.hero) > ASK_NEAR ? l.strayed + dt : 0
      if (l.row && l.strayed > ASK_WAIT) return end()
      if (!l.row && l.tilt <= 0 && (!l.coming || l.age > 6)) openRow(l, env)
      return
    }
    if (l.phase === 'confirm' && l.age >= l.hold) end()
  }

  /** The talking kin walks to a place by the child where neither it nor the child is hidden, nor a flag flies over its face, and stays there. */
  function comeBy(l: Live, off: number, env: PlayEnv, dt: number) {
    const b = l.body,
      far = off > COME || !host.seen(env, b, -24),
      // It thinks again about where it stands when the child has moved and stopped, not while the child walks.
      moved = !l.chose || distance(l.chose, env.hero) > 20
    if (moved && (far || (!env.moving && !l.coming))) {
      const clear = env.ground?.clear ?? env.clear
      l.chose = { x: env.hero.x, y: env.hero.y }
      l.spot = undefined
      // Level with the child or farther up is best. Beside it will do too, for the bubble can lean away (`drawSpeech`).
      if (far || hides(b, env.hero, BUBBLE_HALF) || b.y > env.hero.y + LOW || !clear(b.x, b.y) || env.veiled?.(b.x, b.y))
        l.spot = standing(env, b, BUBBLE_HALF, LOW) ?? standing(env, b, CLOUD_HALF, LOW)
      l.coming = far || !!l.spot
      b.route = undefined
    }
    if (l.coming && !l.spot) {
      // Nowhere fit to stand: near the child will do.
      if (l.age % 0.5 < dt) b.route = undefined
      l.coming = off > NEAR_BY
      walk(b, l.coming ? env.hero : undefined, env, dt)
    } else if (walk(b, l.coming ? l.spot : undefined, env, dt)) l.coming = false
  }

  /** The child came: the kin sets to. */
  function yes(l: Live, env: PlayEnv) {
    // The wind of now, at the place it has been wondering about. A clock the wind has emptied since is another matter.
    const ctx = context(env, false),
      { near } = l.ctx,
      kept = l.id !== 'show-downwind' || host.clockNear(env, l.place, 4) ? l.place : ctx.near.clock
    if (!kept) return end()
    l.ctx = {
      ...ctx,
      guess: guessFrom(kept, env),
      near: {
        clock: l.id === 'show-downwind' ? { x: kept.x, y: kept.y } : undefined,
        obstacle: l.id === 'show-lee' ? near.obstacle : undefined,
        rock: l.id === 'show-rise' ? near.rock : undefined,
        bend: l.id === 'show-outside' ? near.bend : undefined,
      },
    }
    l.place = { x: kept.x, y: kept.y }
    const plan = planShow(l.id, l.ctx)
    if (!plan) return end()
    hopUp(l.body, TROT_HOP + 3)
    host.sound('chirp')
    run(l, plan, 'show', env)
  }

  return {
    step,
    /** The kin's body while a show has it. */
    get body() {
      return live?.body
    },
    get on() {
      return !!live
    },
    /** A show has the kin, or waits for a notice to be over: no other notice should begin. */
    showing: () => !!live || waiting,
    /**
     * The child's hand on a kin that has said something: the sentence stays for its whole time again. With the
     * question open it gives back what the kin measured, for the page to say.
     */
    again(): string | undefined {
      if (!live) return undefined
      if (live.line && (live.phase === 'said' || live.phase === 'confirm' || live.phase === 'predict')) live.age = 0
      return live.phase === 'ask' && live.row ? live.told || undefined : undefined
    },
    /** It is wondering, and waits for the child to come. */
    get wondering() {
      return live?.phase === 'wonder'
    },
    /** The child is off to something else altogether, and this world stands still meanwhile. */
    stop: () => end(),
    /**
     * The child tapped the kin, or pressed E beside it. True when the kin took it for an answer: a yes while it
     * wonders. In the middle of a show it only chirps back, so that no card opens over what it is doing.
     */
    answer(env: PlayEnv): boolean {
      if (!live || env.hold) return false
      if (live.phase === 'wonder') yes(live, env)
      else {
        hopUp(live.body, TROT_HOP)
        host.sound('chirp')
      }
      return true
    },
    /** For the checks and playtest links: this show now, whatever has been earned. False when its place is not in reach. */
    force(id: ShowId, env: PlayEnv): boolean {
      if (!env.lead || env.hold) return false
      if (id === 'show-outside') while (lookDownRiver(env));
      const ctx = context(env, false)
      if (!placeOf(id, ctx) || !planShow(id, ctx)) return false
      end()
      return begin(id, ctx, env)
    },
    /** Where the kin thinks the seeds of a clock come down, and the nearest bend with a bank to stand on: for what it does by itself. */
    guess: guessFrom,
    bend: (env: PlayEnv) => context(env, false).near.bend,
    leaves: () => leaves,
    /** What there is to draw over and round the kin now. */
    view: () =>
      live && {
        id: live.id,
        phase: live.phase,
        line: live.line,
        thought:
          live.phase === 'wonder' || live.alone > 0.5
            ? THOUGHT[live.id]
            : live.phase === 'ask'
              ? 'what'
              : live.thought?.kind,
        tilt: live.tilt,
        rows: live.rows,
        fallen: live.fallen,
        body: live.body,
        down: live.ctx.down,
      },
    state: () =>
      live && {
        id: live.id,
        phase: live.phase,
        step: live.i,
        why: live.why,
        line: live.line,
        x: live.body.x,
        y: live.body.y,
      },
  }
}
export type Shows = ReturnType<typeof createShows>
