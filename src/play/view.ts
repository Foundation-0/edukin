/**
 * Play, drawn and run in the valley. The world calls this view the way it calls the moment and beacon views: once a
 * frame to move things on, and at each layer of its drawing. Nothing here opens a card or a panel.
 *
 * What it runs: the wind made visible (streaks, leaning flowers), dandelion clocks that puff when brushed, picked
 * and blown, seeds that ride the real wind and take root where they land, the shy meadow Spriglet, and the lead
 * kin's own play once it has joined.
 */
import { distance, onBridge, water, type Point } from '../land'
import type { Game, Id } from '../game'
import type { Living, Sky, Specimen } from '../living/types'
import { specimensOf, trailDistance } from '../living/specimens'
import { BEANS_AT } from '../living/reach'
import { creature } from '../art/creatures'
import { creatureScale } from '../art/curiosity'
import { glowOutline, drawGlint, drawSeed, emoteArt, heldArt, plantArt, PLANT_H, PLANT_W, tuftArt } from '../art/play'
import type { Ctx } from '../art/pixel'
import type { PlaySound } from '../audio'
import { BRUSH, GROWS, chooseGust, gustStamp, hash, headOf, sownClock, takesRoot, tidyBlown, wildClocks, type Air } from './clocks'
import { FIRSTS, type FirstId } from './firsts'
import { FLOAT_LIFE, stepFloaters, type Floater } from './floats'
import { HAND, STALK, headShed, landingGuess, release, stepSeeds, type SeedAir } from './seeds'
import { BOLD, BOUND, FETCH_AFTER, FOLLOW, RUN, freshShy, pet, stepShy, type Emote, type Shy } from './shy'
import type { Clock, Ground, Head, Play, Seed } from './types'
import { DRIFT, downwind, gustAt, windAt } from './wind'
import { scatter, stir } from '../stir'
import type { Fields } from '../physics/types'
import type { EventLog, FactBy } from '../physics/log'
import { FRONT_MAX, meanProfile, type Front } from '../physics/air'
import { HEAD_BARE_AT, HEAD_SEEDS } from '../physics/heads'
import { AIR, WATER } from '../physics/units'
import { relax } from '../physics/num'
import { staticLean, swayHz, swayPool } from '../physics/sway'
import {
  arriveSpeed,
  hopStart,
  hopStep,
  routeWant,
  slideMove,
  stepWalker,
  type Hop,
  type Vel,
  type WalkTune,
} from '../physics/walker'

export interface PlayHooks {
  game: Game & { living: Living; play: Play }
  persist: () => void
  sound: (s: PlaySound, step?: number) => void
  /** The shy kin has come over to the player for good. The caller makes it emerge and join the team. */
  befriended: (id: Id, at: Point) => void
  /** A first time: the caller keeps it and lets its sketch drift into the field book. */
  first: (id: FirstId, at: Point) => void
  /**
   * Every frame, for the music: the gust at the hero (0 to 1 across its range), and the shy kin if one is about
   * (its trust, and whether the player is near it and keeping still).
   */
  heard?: (now: { gust: number; shy?: { trust: number; close: boolean } }) => void
}

/** What the world tells play each frame. */
export interface PlayEnv {
  hero: Point
  moving: boolean
  facing: 'down' | 'up' | 'left' | 'right'
  sky: Sky
  /** Real seconds the world has run, unpaused. */
  wall: number
  /** Seconds on the physics clock: whole fixed steps. Everything the wind moves or leans reads this one. */
  sim: number
  /** The air, the rising air, the water and the ground, for bodies to read. Gust fronts are added to `fronts`. */
  fields: Fields & { fronts?: Front[] }
  /** What bodies measured as it happened. */
  log: EventLog
  cam: Point
  w: number
  h: number
  /** How wet the ground is from recent rain, and from dew, each 0 to 1. */
  wet: number
  dewy: number
  reduced: boolean
  /** Free dry ground. Quick to ask. */
  open: (x: number, y: number) => boolean
  /** Free dry ground that no tree or roof hides from view: where a small animal can stand and be seen. Slower. */
  clear: (x: number, y: number) => boolean
  /** The lead companion, when it is walking beside the hero. */
  lead?: Id
  partner: Point
  /** A moment, a battle or a ceremony has the valley: play waits. */
  hold: boolean
}

/** Something play stands in the world, sorted in with everything else by how far down the screen its foot is. */
export interface PlayThing extends Point {
  paint: (ctx: Ctx) => void
  /** The picture and its lift off the ground, for a Sun shadow. */
  art?: HTMLCanvasElement
  scale?: number
  flip?: boolean
  lift?: number
}

type MoteKind = 'leaf' | 'dust' | 'glint' | 'ring' | 'fluff' | 'zed' | 'bug' | 'drip'
interface Mote extends Point {
  kind: MoteKind
  h: number
  vx: number
  vy: number
  vh: number
  age: number
  life: number
  c: string
  n: number
}
interface Streak extends Point {
  age: number
  life: number
  trail: Point[]
  /** One of the few that drift near the hero, so the wind can be read where the player stands. */
  near?: boolean
  id: number
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** How near the hero must stand to pick a clock by hand, and how near a tap must land on one. */
const PICK = 26
const TAP = 11
/** How far from the hero standing heads are watched for seeds the wind pulls off, and how many are looked at a step. */
const SHED_REACH = 420
const SHED_EACH = 8
/** Height above the ground, in metres, of a head on its stalk and of the air a floating seed feels. */
const STALK_Z = STALK / AIR
const FLOAT_Z = 0.1
/** A gust front travels at this share of the drift speed, the same as the gust bands (src/physics/air.ts). */
const FRONT_PACE = 0.8
/** A seed has risen once it is this far above the lowest point of its flight, drawn units. */
const ROSE_AT = 5
/** The most seeds in the air at once. Past this the oldest goes, a seed of the wind's before one a hand let go. */
const SEED_MAX = 96
/** Seconds between the soft sounds of heads the wind empties, so a gust front over a patch is not a clatter. */
const GUST_HUSH = 0.6
/** Heights in metres of the air that bends a plant, carries a leaf or a puff of dust, and draws a streak. */
const PLANT_Z = 1
const MOTE_Z = 0.5
const STREAK_Z = 1.5
/** How soon a mote takes up the speed of the air round it, in seconds. */
const MOTE_LAG = 1 / 3
/** A brush of the hand, a foot or a kin gives a plant this much sideways speed, in pixels a second. */
const SHOVE = 30
/** A plant shoved once does not take a second shove for this many seconds, so one touch is one touch. */
const SHOVE_REST = 0.25
/** A plant nobody has drawn for this many seconds is let go, the same as its spring. */
const UNSEEN = 2
/**
 * The air at a plant is read afresh once in this many steps (20 times a second), a third of the plants each step.
 * Finding what shelters a plant is most of the cost, and its spring rounds off the difference.
 */
const AIR_TURNS = 3
/** Plants at least this limber (flowers, dandelion clocks) part round a body walking through them. */
const SOFT = 1
/** How far to either side of a flower a body touches it. */
const BRUSH_WIDE = 12
/** How the lead kin trots ahead to where the seeds will come, and how a shy kin left behind follows the hero. */
const SCOUT: WalkTune = { top: BOUND, a0: 1100, tau: 0.06 }
const TREK: WalkTune = { top: RUN, a0: 1100, tau: 0.06 }
/** How high the trotting kin bounces. Two such bounces take just under half a second. */
const TROT_HOP = 4
/** Once it waits, the kin moves again only when its place has shifted this far. */
const SHIFT = 12
/** Units between the footprints the hero leaves for a shy kin to follow, and the most that are kept. */
const PRINT = 8
const PRINTS = 600
/** How much room a kin that is still wary leaves the hero as it catches up, in units. */
const ROOM = 60
const bitsOf = (mask: number) => {
  let n = 0
  for (let m = mask; m; m &= m - 1) n++
  return n
}
const factBy = (by: Seed['by']): FactBy => (by === 'gust' ? 'wind' : by)

export function createPlayView(hooks: PlayHooks) {
  const g = hooks.game
  const play = g.play
  /** A run of dice of its own, different in each game. */
  const dice = (salt: number) => {
    let n = salt ^ (g.living.seed | 0)
    return () => {
      n ^= n << 13
      n ^= n >>> 17
      n ^= n << 5
      return (n >>> 0) / 4294967296
    }
  }
  /** Not the save's dice: play may fall differently each time. */
  const rand = dice(0x9e3779b9)
  /**
   * The dice of the drawn wind streaks, kept apart from the others. How many streaks there are depends on the music
   * and on the reduced motion setting, and neither may change what the seeds, the gusts and the kin do.
   */
  const airRand = dice(0x6d2b79f5)

  // ---------- what stands and flies ----------

  let wild: Clock[] | undefined
  let sown: Clock[] = [],
    sownCount = -1
  const seeds: Seed[] = []
  const floaters: Floater[] = []
  const motes: Mote[] = []
  const streaks: Streak[] = []
  /** Plants on the screen, each a spring that the wind and passing bodies bend (src/physics/sway.ts). */
  const springs = swayPool()
  /**
   * What each of those springs belongs to: where it stands, how limber it is, the lean the air held it at when last
   * read, when it was last drawn, when something last shoved it, and which steps read its air. Seconds are on the
   * physics clock.
   */
  const leaners = new Map<string, Point & { limber: number; eq: number; seen: number; shoved: number; turn: number }>()
  let airTurn = 0
  /** The plants the hero, and the kin at play, are walking through now. Each is shoved once, on the way in. */
  const amidHero = new Set<string>(),
    amidKin = new Set<string>()
  /** When a clock that is shut for the wet last dripped on someone brushing it, by its key. */
  const dripped = new Map<string, number>()
  /** Where the hero has walked, a print every few steps, newest last. A shy kin left behind follows them. */
  const prints: Point[] = []
  /** Sown seeds already seen to have come up. */
  const risen = new Set<string>()
  /** Seeds the wind has pulled off each standing head: a bit for each one gone. Never saved; dropped when the head is bare. */
  const shed = new Map<string, number>()
  /** The ripe heads near the hero that are watched for shedding. */
  const watched: Clock[] = []
  const plants = specimensOf('valley')
  let shy: Shy | undefined,
    shyChecked = false,
    /** The lead kin when it has run off after seeds. */
    pal: Shy | undefined,
    /** The lead kin gone ahead downwind, waiting for the hero to blow. */
    scout:
      | (Point & {
          hop: number
          face: 1 | -1
          t: number
          look: number
          emote?: { kind: Emote; left: number }
          vel: Vel
          leap: Hop
          /** Where it was sent when it stopped to wait. */
          rest?: Point
        })
      | undefined,
    /** The shy kin on its way after a hero who has walked far off: the prints still ahead of it, and its legs. */
    trek: { route: Point[]; vel: Vel; stuck: number } | undefined,
    /** A clock in the hero's hand, and the clock it was taken from (it stays on its stalk, unmarked, until blown). */
    held = false,
    heldKey: string | undefined,
    /** The clock the kin is carrying to the hero. */
    carried: string | undefined,
    /** The ripe clock nearest the hero, found a few times a second, and the clock the kin is pointing out. */
    near: Clock | undefined,
    nearWait = 0,
    pointed: Clock | undefined,
    gustWait = 4.2,
    /** The clock the opening gust is on its way to, and the sim second its front gets there. */
    helped: { clock: Clock; at: number } | undefined,
    shedWait = 0,
    shedTurn = 0,
    /** The opening gust of a new game has set off (see `quietStart`). */
    opened = false,
    /** The sim second a head the wind emptied was last heard. */
    gustHeard = -9,
    saveWait = 0,
    dirty = false,
    catchRun = 0,
    streakId = 0,
    catchAge = 9,
    plopAge = 9,
    sproutAge = 9,
    stillAge = 0,
    heldAge = 0,
    farAge = 0,
    sproutsLeft = 3,
    sproutWait = 0,
    env0: PlayEnv | undefined
  /** Where the hero should walk before doing something, set by a tap; the world walks there. */
  const air = (env: PlayEnv): Air => ({
    dayOfYear: env.sky.dayOfYear,
    bright: env.sky.daylight && (env.sky.weather.state === 'clear' || env.sky.weather.state === 'fair'),
    damp: env.sky.weather.rain > 0 || env.sky.weather.fog || env.wet > 0.35 || env.dewy > 0.45,
  })
  const clocks = (env: PlayEnv) => {
    wild ??= wildClocks(specimensOf('valley'), env.open)
    if (sownCount !== play.sown.length) {
      sownCount = play.sown.length
      sown = play.sown.map(sownClock)
    }
    return wild
  }
  const each = (env: PlayEnv, fn: (c: Clock) => void) => {
    for (const c of clocks(env)) fn(c)
    for (const c of sown) fn(c)
  }
  const minute = () => Math.floor(g.living.t)
  const inView = (env: PlayEnv, p: Point, pad = 30) =>
    p.x > env.cam.x - pad &&
    p.x < env.cam.x + env.w + pad &&
    p.y > env.cam.y - pad &&
    p.y < env.cam.y + env.h + pad + 20
  const groundAt = (env: PlayEnv, x: number, y: number): Ground =>
    water(x, y) && !onBridge(x, y)
      ? 'water'
      : trailDistance(x, y, 30) < 26
        ? 'path'
        : env.open(x, y)
          ? 'grass'
          : 'hard'
  /** The air a seed flies in: the valley's own wind and rising air at the seed's height (src/physics/fields.ts). */
  const seedAir = (env: PlayEnv): SeedAir => ({
    wind: (x, y, z = STALK_Z) => env.fields.wind(x, y, z),
    lift: (x, y, z = STALK_Z) => env.fields.rise(x, y, z) * AIR,
    ground: (x, y) => groundAt(env, x, y),
  })
  /** The kind of ground a seed ended on, for the log. A bridge deck over the river counts as path. */
  const groundKind = (env: PlayEnv, x: number, y: number, on: Ground): string => {
    if (on === 'water') return 'water'
    const kind = env.fields.ground(x, y).kind
    return kind === 'water' ? 'path' : kind
  }
  /** Writes down that seeds were let go: the wind felt there, and the open wind of the hour to compare it with. */
  const logRelease = (env: PlayEnv, at: Point, z: number, by: Seed['by'], count: number) => {
    const w = env.fields.wind(at.x, at.y, z)
    env.log.push({
      kind: 'released',
      t: env.sim,
      id: 0,
      what: 'seed',
      by: factBy(by),
      x: at.x,
      y: at.y,
      wind: Math.hypot(w.x, w.y),
      open: env.sky.weather.windSpeed,
      count,
    })
  }
  /** A head as it is now: a clock in the hero's hand, or in the kin's mouth, is off its stalk. */
  const headNow = (c: Clock, t: number, a: Air): Head =>
    c.key === heldKey || c.key === carried ? 'bare' : headOf(c, play, t, a)
  const first = (id: FirstId, at: Point) => {
    if (play.firsts[id] !== undefined) return
    play.firsts[id] = minute()
    dirty = true
    hooks.first(id, at)
  }
  const mote = (kind: MoteKind, x: number, y: number, o: Partial<Mote> = {}) => {
    if (motes.length > 220) motes.shift()
    motes.push({
      kind,
      x,
      y,
      h: 0,
      vx: 0,
      vy: 0,
      vh: 0,
      age: 0,
      life: 0.6,
      c: '#ffffff',
      n: motes.length,
      ...o,
    })
  }
  const dust = (x: number, y: number, n = 4) => {
    for (let i = 0; i < n; i++)
      mote('dust', x + (rand() - 0.5) * 8, y + (rand() - 0.5) * 3, {
        vx: (rand() - 0.5) * 26,
        vh: 6 + rand() * 8,
        life: 0.4 + rand() * 0.25,
        c: '#e9dfb8',
      })
  }

  const leftFact = (env: PlayEnv, s: Seed) =>
    env.log.push({
      kind: 'left',
      t: env.sim,
      id: s.n,
      what: 'seed',
      by: factBy(s.by),
      x: s.x,
      y: s.y,
      from: { x: s.ox ?? s.x, y: s.oy ?? s.y },
      aloft: Math.max(0, s.age),
      far: Math.hypot(s.x - (s.ox ?? s.x), s.y - (s.oy ?? s.y)),
      wind: s.age > 0 ? (s.sum ?? 0) / s.age : 0,
      up: s.up ?? 0,
    })
  /**
   * Seeds join those in the air. There is room for `SEED_MAX`. Past that the oldest is lost to sight and written
   * down as having left: one the wind took first, so that a seed the child or a kin let go is the last to go.
   */
  const fly = (env: PlayEnv, fresh: Seed[]) => {
    seeds.push(...fresh)
    while (seeds.length > SEED_MAX) {
      const wild = seeds.findIndex((s) => s.by === 'gust')
      leftFact(env, seeds.splice(wild < 0 ? 0 : wild, 1)[0])
    }
  }

  // ---------- plants that bend ----------

  /**
   * The lean the air holds a plant at now, in pixels. The air is read a step upwind of the foot: a tree breaks the
   * wind for what stands behind it, but it does not stand in its own lee.
   */
  const steady = (env: PlayEnv, x: number, y: number, limber: number) => {
    const d = downwind(env.sky.weather.windFrom),
      w = env.fields.wind(x - d.x, y - d.y, PLANT_Z)
    return staticLean(w.x, Math.hypot(w.x, w.y), limber)
  }
  /** Something at `from` pushes a plant aside, away from itself. Only a plant on the screen has a spring to push. */
  const shove = (id: string, from: Point, env: PlayEnv) => {
    const p = leaners.get(id)
    if (!p || env.sim - p.shoved < SHOVE_REST) return
    p.shoved = env.sim
    springs.kick(id, p.x >= from.x ? SHOVE : -SHOVE)
  }
  const shoveClock = (c: Clock, from: Point, env: PlayEnv) => {
    shove(c.key, from, env)
    if (c.patch) shove(c.patch, from, env)
  }
  /** A body walking through flowers parts them. `amid` remembers which it is already in. */
  const brushPast = (at: Point, amid: Set<string>, env: PlayEnv) => {
    for (const [id, p] of leaners) {
      if (p.limber < SOFT) continue
      if (Math.abs(p.x - at.x) > BRUSH_WIDE || Math.abs(p.y - at.y) > BRUSH) amid.delete(id)
      else if (!amid.has(id)) {
        amid.add(id)
        shove(id, at, env)
      }
    }
  }
  /** One step of every plant on the screen: the air is read at some of them, and every spring answers. */
  function sway(dt: number, env: PlayEnv) {
    airTurn = (airTurn + 1) % AIR_TURNS
    for (const [id, p] of leaners) {
      if (env.sim - p.seen >= UNSEEN) {
        leaners.delete(id)
        amidHero.delete(id)
        amidKin.delete(id)
      } else if (p.turn === airTurn) p.eq = steady(env, p.x, p.y, p.limber)
    }
    springs.step(
      dt,
      env.sim,
      (id) => leaners.get(id)?.eq,
      (id) => swayHz(leaners.get(id)?.limber ?? 1),
    )
  }

  /** A clock lets its seeds go. */
  function puff(c: Clock, by: Seed['by'], env: PlayEnv, count = HEAD_SEEDS) {
    // A gust takes only some of the seeds, so that head grows back sooner than one blown bare by hand.
    play.blown[c.key] = by === 'gust' ? gustStamp(minute()) : minute()
    dirty = true
    // Seeds the wind has already pulled off this head are not there to fly again.
    count = Math.min(count, HEAD_SEEDS - bitsOf(shed.get(c.key) ?? 0))
    shed.delete(c.key)
    fly(env, release({ x: c.x, y: c.y }, STALK, count, by, rand))
    logRelease(env, c, STALK_Z, by, count)
    for (let i = 0; i < 9; i++)
      mote('fluff', c.x + (rand() - 0.5) * 8, c.y, {
        vx: (rand() - 0.5) * 34,
        vy: (rand() - 0.5) * 12,
        vh: 2 + rand() * 9,
        life: 0.3 + rand() * 0.35,
        h: STALK + rand() * 4,
      })
    // A gust front can empty a whole patch within a second or two: that is heard as one soft sound, not many.
    if (inView(env, c) && (by !== 'gust' || env.sim - gustHeard >= GUST_HUSH)) {
      if (by === 'gust') gustHeard = env.sim
      hooks.sound('puff')
    }
    // Whoever brushed the clock shoves it, and the patch it stands in. A gust needs no shove of its own: the air
    // that took the seeds is already bending the plant.
    const by0 = by === 'hero' ? env.hero : by === 'kin' ? (shy ?? pal) : undefined
    if (by0) shoveClock(c, by0, env)
    if (by === 'hero') {
      sproutsLeft = 3
      first('first-puff', c)
    }
  }
  /** A clock that is shut for the wet only nods and drips. */
  function soggy(c: Clock, env: PlayEnv) {
    for (let i = 0; i < 3; i++)
      mote('drip', c.x + (rand() - 0.5) * 5, c.y, {
        h: STALK,
        vh: -18 - rand() * 10,
        life: 0.5,
        c: '#bfe6ff',
      })
    hooks.sound('tok')
    shoveClock(c, env.hero, env)
    first('first-damp', c)
  }
  const ripeNear = (env: PlayEnv, p: Point, within: number, atLeast = 0, fit?: (c: Clock) => boolean) => {
    let best: Clock | undefined,
      near = within
    const a = air(env),
      t = minute()
    each(env, (c) => {
      const d = Math.hypot(c.x - p.x, c.y - p.y)
      if (d < near && d >= atLeast && headNow(c, t, a) === 'clock' && (!fit || fit(c))) {
        near = d
        best = c
      }
    })
    return best
  }
  const hand = (env: PlayEnv): Point => ({
    x: env.hero.x + (env.facing === 'left' ? -9 : env.facing === 'right' ? 9 : 7),
    y: env.hero.y,
  })

  function pick(c: Clock, env: PlayEnv) {
    if (held || headNow(c, minute(), air(env)) !== 'clock') return
    // The head stays on its stalk in the save until it is blown: a page closed with a clock in hand loses nothing.
    heldKey = c.key
    held = true
    heldAge = 0
    play.held = c.key
    hooks.persist()
    hooks.sound('pick')
  }
  function blow(env: PlayEnv) {
    if (!held) return
    held = false
    if (heldKey) {
      play.blown[heldKey] = minute()
      shed.delete(heldKey)
    }
    heldKey = undefined
    delete play.held
    dirty = true
    const f = env.facing,
      push = { x: f === 'left' ? -16 : f === 'right' ? 16 : 0, y: f === 'up' ? -12 : f === 'down' ? 12 : 0 }
    const from = hand(env)
    fly(env, release(from, HAND, HEAD_SEEDS + 2, 'hero', rand, push))
    logRelease(env, from, HAND / AIR, 'hero', HEAD_SEEDS + 2)
    for (let i = 0; i < 12; i++)
      mote('fluff', from.x, from.y, {
        vx: push.x * 1.6 + (rand() - 0.5) * 40,
        vy: push.y + (rand() - 0.5) * 14,
        vh: 2 + rand() * 8,
        life: 0.3 + rand() * 0.4,
        h: HAND + rand() * 4,
      })
    hooks.sound('puff')
    sproutsLeft = 3
    first('first-puff', from)
    farFrom = { x: from.x, y: from.y }
  }
  /** Where the last hand-blown puff started, to notice when its seeds have gone a long way. */
  let farFrom: Point | undefined

  // ---------- the shy Spriglet ----------

  /** A den for a new game: downwind of the hero, so the first seeds the player sets flying go its way. */
  function firstDen(env: PlayEnv): Point {
    const d = downwind(env.sky.weather.windFrom),
      side = { x: -d.y, y: d.x }
    // Plain grass with nothing growing close by, so the tuft and the ears in it can be seen for what they are.
    // A ripe clock that a gust could lift seeds off, upwind of the spot: the opening gust must come from a real clock.
    const a0 = air(env),
      t0 = minute(),
      ripe: Clock[] = []
    each(env, (c) => {
      if (headNow(c, t0, a0) === 'clock' && distance(c, env.hero) >= 40) ripe.push(c)
    })
    const gusty = (p: Point) =>
      ripe.some((c) => {
        const along = (p.x - c.x) * d.x + (p.y - c.y) * d.y,
          across = Math.abs(-(p.x - c.x) * d.y + (p.y - c.y) * d.x)
        return along > 30 && along < 200 && across < 70
      })
    const fits = (p: Point, garden: boolean, gust: boolean, edge: number) =>
      (!gust || gusty(p)) &&
      env.clear(p.x, p.y) &&
      env.clear(p.x - 12, p.y) &&
      env.clear(p.x + 12, p.y) &&
      !plants.some((s) => Math.abs(s.x - p.x) < 30 && Math.abs(s.y - p.y) < 24) &&
      // Well clear of the cottage, the signpost and the bean beds: a tuft in the grass, not in the garden frames.
      // (On a narrow screen there may be no such place, and then the beds are borne.)
      (!garden ||
        (!plants.some((s) => s.kind === 'structure' && Math.abs(s.x - p.x) < 44 && Math.abs(s.y - p.y) < 34) &&
          !(Math.abs(BEANS_AT.x - p.x) < 50 && Math.abs(BEANS_AT.y - p.y) < 36))) &&
      trailDistance(p.x, p.y, 44) > 38 &&
      // Room to run under seeds as they pass over: no river just downwind.
      env.open(p.x + d.x * 45, p.y + d.y * 45) &&
      env.open(p.x + d.x * 90, p.y + d.y * 90) &&
      Math.abs(p.x - env.hero.x) < env.w / 2 - edge &&
      Math.abs(p.y - env.hero.y) < env.h / 2 - 52
    // Best first: clear of the garden and with a clock upwind; then either; then neither.
    // On a narrow screen there may be no such place well inside the picture, and then it may stand nearer the edge.
    for (const [garden, gust, edge] of [
      [true, true, 46],
      [false, true, 46],
      [true, false, 46],
      [true, true, 24],
      [false, true, 24],
      [false, false, 46],
      [false, false, 24],
    ] as const) {
      for (const far of [118, 100, 136, 84, 150, 70])
        for (const off of [0, 34, -34, 68, -68, 100, -100]) {
          const p = { x: env.hero.x + d.x * far + side.x * off, y: env.hero.y + d.y * far + side.y * off }
          if (fits(p, garden, gust, edge)) return p
        }
      for (const r of [110, 90, 130, 70])
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2,
            p = { x: env.hero.x + Math.cos(a) * r, y: env.hero.y + Math.sin(a) * r * 0.75 }
          // Downwind of the hero, so the first seeds the player sets flying go its way.
          if (Math.cos(a) * d.x + Math.sin(a) * d.y < 0.2) continue
          if (fits(p, garden, gust, edge)) return p
        }
    }
    return { x: env.hero.x + 80, y: env.hero.y + 40 }
  }
  const wantsShy = () => !g.team.some((m) => m.id === 'pip') && g.curiosity?.emerged.pip === undefined
  /** Spriglets fold up in the dark and keep out of the rain: then it only sleeps in its den. */
  const awake = (env: PlayEnv) => env.sky.daylight && env.sky.weather.rain <= 0
  function tendShy(dt: number, env: PlayEnv) {
    if (!wantsShy()) {
      trek = undefined
      if (shy) {
        shy = undefined
        delete play.trust
        delete play.den
        dirty = true
      }
      return
    }
    if (!shy) {
      if (shyChecked && !play.den) return
      shyChecked = true
      const den = play.den && env.clear(play.den.x, play.den.y) ? play.den : firstDen(env)
      shy = freshShy(den, play.trust ?? 0, play.nudged === true)
      play.den = { x: Math.round(den.x), y: Math.round(den.y) }
      dirty = true
    }
    if (!awake(env)) {
      trek = undefined
      shy.state = 'hide'
      shy.hop = 0
      shy.emote = undefined
      if (inView(env, shy) && rand() < dt * 0.5)
        mote('zed', shy.x + 5, shy.y, { h: 12, vh: 7, vx: 3, life: 1.6, c: '#dfe8ff' })
      return
    }
    if (trek) return follow(shy, trek, dt, env)
    const before = shy.state
    const events = stepShy(shy, dt, {
      hero: env.hero,
      moving: env.moving,
      seeds,
      open: env.clear,
      free: env.open,
      grip: gripOn(env),
      seen: (p) => inView(env, p, -34),
      clock: nearClock(dt, env),
      holding: held,
      rand,
    })
    for (const e of events) {
      if (e.kind === 'caught') caught(shy, e.seed, env)
      else if (e.kind === 'leapt') hooks.sound('chirp')
      else if (e.kind === 'nudged') {
        play.nudged = true
        dirty = true
        hooks.sound('chirp')
      } else if (e.kind === 'took') {
        const c = ripeNear(env, e.at, 14)
        if (c) {
          carried = c.key
          hooks.sound('pick')
        } else Object.assign(shy, { state: 'come', t: 0, to: undefined, capT: FETCH_AFTER - 8 })
      } else if (e.kind === 'gave') {
        const c = carried
        carried = undefined
        // Put down at the hero's feet, the clock is in their hand. If the hero has run off, it goes back on its stalk.
        if (c && !held && distance(e.at, env.hero) < 70) {
          held = true
          heldKey = c
          heldAge = 0
          play.held = c
          dirty = true
          hooks.sound('pick')
        }
      } else if (e.kind === 'fled') {
        hooks.sound('squeak')
        dust(shy.x, shy.y, 5)
      } else if (e.kind === 'asked') hooks.sound('chirp')
      else if (e.kind === 'befriended') {
        const at = { x: shy.x, y: shy.y }
        for (let i = 0; i < 12; i++)
          mote('glint', at.x + (rand() - 0.5) * 34, at.y - rand() * 26, {
            life: 0.5 + rand() * 0.6,
            vh: 8,
            h: 4,
            c: i % 2 ? '#fffbe0' : '#c9f7a8',
          })
        shy = undefined
        carried = undefined
        delete play.trust
        delete play.den
        delete play.nudged
        dirty = true
        hooks.sound('friend')
        // The join first (it starts its celebration), then the sketch, which waits for the celebration's turn.
        hooks.befriended('pip', at)
        first('first-friend', at)
        return
      }
    }
    brushBy(shy, env)
    // While it sits asking, the clock it keeps looking at glows softly: that one.
    pointed =
      (shy.state === 'sit' || shy.state === 'nudge') && !held && shy.trust >= BOLD && shy.trust < 1
        ? (near ?? undefined)
        : undefined
    // It has seen what is in the hero's hand.
    if (held && !shy.emote && (shy.state === 'sit' || shy.state === 'peek'))
      shy.emote = { kind: 'seed', left: 1.4 }
    // It is curious about the player. Left far behind, it comes after them along the way they went, and ducks into
    // the grass near them: it has been following.
    // (It peeks out every few seconds while it hides, so a peek must not start the waiting again.)
    if ((shy.state === 'hide' || shy.state === 'peek') && distance(shy, env.hero) > FOLLOW + 30 && !inView(env, shy, 60)) {
      if ((farAge += dt) > 7) {
        farAge = 0
        tagAlong(shy, env)
      }
    } else farAge = 0
    if (shy.state === 'come' && before === 'hide' && shy.trust < BOLD) first('first-still', shy)
    // What it has come to feel, and where it lives, are kept as they change: a gift of seeds is not lost on a reload.
    const trust = Math.round(shy.trust * 1000) / 1000,
      den =
        shy.state === 'hide' || shy.state === 'sit' || shy.state === 'peek'
          ? { x: Math.round(shy.x), y: Math.round(shy.y) }
          : { x: Math.round(shy.home.x), y: Math.round(shy.home.y) }
    if (
      events.length ||
      shy.state !== before ||
      !play.den ||
      Math.abs(trust - (play.trust ?? -1)) >= 0.02 ||
      distance(den, play.den) > 6
    ) {
      play.trust = trust
      play.den = den
      dirty = true
    }
  }
  /** The ripe clock nearest the hero within a few strides, looked for a few times a second. */
  function nearClock(dt: number, env: PlayEnv): Point | undefined {
    if ((nearWait -= dt) <= 0) {
      nearWait = 0.25
      // A clock a few steps off, so that turning to look at it shows; one right at the hero's feet only if none else.
      // The wind strips whole patches of heads now and then, so the nearest ripe clock is not always one the kin
      // can get to. It asks for one it has a straight open run to, if there is one.
      const from = shy,
        run = from ? (c: Clock) => openRun(from, c, env.open) : undefined
      near = held
        ? undefined
        : ((run && (ripeNear(env, env.hero, 150, 30, run) ?? ripeNear(env, env.hero, 150, 0, run))) ??
          ripeNear(env, env.hero, 150, 30) ??
          ripeNear(env, env.hero, 150))
    }
    return near && !held ? near : undefined
  }
  /** Whether a small animal can run straight from one place to another. */
  const openRun = (from: Point, to: Point, open: (x: number, y: number) => boolean) => {
    const n = Math.ceil(distance(from, to) / 8)
    for (let i = 1; i <= n; i++)
      if (!open(from.x + ((to.x - from.x) * i) / n, from.y + ((to.y - from.y) * i) / n)) return false
    return true
  }
  /** Ground a kin can cross when it follows the hero: whatever is open, and the bridges the hero went over. */
  const crossable = (env: PlayEnv) => (x: number, y: number) => env.open(x, y) || onBridge(x, y)
  const gripOn = (env: PlayEnv) => (x: number, y: number) => env.fields.ground(x, y).grip

  /** The hero leaves a print every few steps. A hero moved by assignment has not walked, so the prints start again. */
  function leavePrint(env: PlayEnv) {
    const last = prints[prints.length - 1],
      gap = last ? distance(last, env.hero) : Infinity
    if (gap < PRINT) return
    if (gap > 40) {
      prints.length = 0
      trek = undefined
    }
    prints.push({ x: env.hero.x, y: env.hero.y })
    if (prints.length > PRINTS) prints.shift()
    if (trek) trek.route.push({ x: env.hero.x, y: env.hero.y })
  }
  /** A kin left behind sets off after the hero on its own legs, along the prints the hero left. */
  function tagAlong(k: Shy, env: PlayEnv) {
    const free = crossable(env)
    // It joins the prints at the newest one it can run straight to. With none of those, at the nearest.
    let from = -1,
      near = Infinity,
      nearest = 0
    for (let i = prints.length - 1; i >= 0 && from < 0; i--) {
      const d = distance(k, prints[i])
      if (d < near) {
        near = d
        nearest = i
      }
      if (d < FOLLOW + 60 && openRun(k, prints[i], free)) from = i
    }
    trek = {
      route: prints.slice(from < 0 ? nearest : from).map((p) => ({ x: p.x, y: p.y })),
      vel: { vx: 0, vy: 0 },
      stuck: 0,
    }
    k.state = 'home'
  }
  /**
   * One step of that run. It ends at the edge of the view, where the kin makes for a tuft of grass near the hero. On a
   * bridge there is no grass, so it runs on to the bank first, and waits a few steps off if the hero is in the way.
   */
  function follow(k: Shy, run: NonNullable<typeof trek>, dt: number, env: PlayEnv) {
    k.t = 0
    k.hop = 0
    const seen = inView(env, k, 26)
    if ((seen && env.open(k.x, k.y)) || run.route.length === 0) {
      trek = undefined
      const den = tuftFor(k, env)
      Object.assign(k, { home: den, to: { ...den }, vx: run.vel.vx, vy: run.vel.vy })
      return
    }
    const hold = gripOn(env)(k.x, k.y),
      wait = distance(k, env.hero) < ROOM
    stepWalker(run.vel, wait ? { x: 0, y: 0 } : routeWant(k, run.vel, run.route, TREK, 1, hold), TREK, 1, hold, dt)
    if (Math.abs(run.vel.vx) > 1) k.face = run.vel.vx > 0 ? 1 : -1
    slideMove(k, run.vel, dt, crossable(env))
    run.stuck = !seen && Math.hypot(run.vel.vx, run.vel.vy) < 2 ? run.stuck + dt : 0
    if (run.stuck > 0.5) {
      trek = undefined
      turnUp(k, env)
    }
  }
  /** A tuft near the hero that a kin at the edge of the view can run to without passing close by the hero. */
  function tuftFor(k: Shy, env: PlayEnv): Point {
    const wide = (p: Point) => {
      const dx = p.x - k.x,
        dy = p.y - k.y,
        at = clamp(((env.hero.x - k.x) * dx + (env.hero.y - k.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      return distance({ x: k.x + dx * at, y: k.y + dy * at }, env.hero) > ROOM && openRun(k, p, env.open)
    }
    const den = firstDen(env)
    if (env.clear(den.x, den.y) && wide(den)) return den
    const a0 = Math.atan2(k.y - env.hero.y, k.x - env.hero.x)
    for (const turn of [0, 0.3, -0.3, 0.7, -0.7, 1.2, -1.2])
      for (const r of [110, 90, 130]) {
        const p = { x: env.hero.x + Math.cos(a0 + turn) * r, y: env.hero.y + Math.sin(a0 + turn) * r }
        if (inView(env, p, -24) && env.clear(p.x, p.y) && wide(p)) return p
      }
    return { x: k.x, y: k.y }
  }
  /**
   * GAME RULE, not physics. A kin with no way to follow (the game was opened with the hero far off, so there are no
   * prints, or something stands in its way) turns up beyond the edge of the view instead, where nobody can see
   * it come, and runs in from there on its own legs.
   */
  function turnUp(k: Shy, env: PlayEnv) {
    k.state = 'hide'
    const den = firstDen(env)
    if (!env.clear(den.x, den.y)) return
    const a0 = Math.atan2(den.y - env.hero.y, den.x - env.hero.x)
    for (const turn of [0, 0.4, -0.4, 0.9, -0.9, 1.5, -1.5]) {
      const ux = Math.cos(a0 + turn),
        uy = Math.sin(a0 + turn)
      let p = { x: den.x, y: den.y },
        ok = true
      for (let d = 8; d < 440; d += 8) {
        p = { x: den.x + ux * d, y: den.y + uy * d }
        if (!env.open(p.x, p.y)) ok = false
        if (!ok || !inView(env, p, 26)) break
      }
      if (!ok || inView(env, p, 26)) continue
      Object.assign(k, { x: p.x, y: p.y, home: den, to: { ...den }, state: 'home', t: 0, vx: 0, vy: 0 })
      return
    }
    // No way to run in unseen: it waits where it is and tries again later. It never pops into view.
  }
  function caught(k: Shy, seed: Seed, env: PlayEnv) {
    catchRun = catchAge < 2.5 ? catchRun + 1 : 0
    catchAge = 0
    hooks.sound('catch', catchRun)
    mote('glint', seed.x, seed.y - seed.h, { life: 0.45, c: '#fffbe0' })
    play.tally.caught = (play.tally.caught ?? 0) + 1
    // A seed the wind brought is a quiet bonus; the first catch to write down is one the child sent.
    if (seed.by === 'hero' && inView(env, k)) first('first-catch', k)
  }
  /** A kin running through the clocks sets them off too. */
  function brushBy(k: Shy, env: PlayEnv) {
    if (k.state !== 'chase' && k.state !== 'flee' && k.state !== 'home') return
    brushPast(k, amidKin, env)
    const c = ripeNear(env, k, BRUSH)
    if (c) puff(c, 'kin', env, 6)
  }
  /**
   * The Spriglet knows the game. The moment the hero has a clock in hand it bounds off downwind, to where the
   * seeds will come over, and waits there looking back. It is showing which way the wind blows, without a word.
   */
  function tendScout(dt: number, env: PlayEnv) {
    const from = hand(env),
      w = windAt(env.sky.weather, env.hero.x, env.hero.y, env.sim),
      speed = Math.hypot(w.x, w.y) || 1,
      // The wind is slower near the ground, so the guess uses its mean over the fall from the hand.
      slow = meanProfile(HAND / AIR),
      reach = clamp(distance(from, landingGuess(from, HAND, { x: w.x * slow, y: w.y * slow })) * 0.5, 46, 118)
    // As far downwind as open ground goes, up to where the first seeds would dip low enough to catch.
    let to: Point | undefined
    for (let r = 30; r <= reach; r += 8) {
      const p = { x: env.hero.x + (w.x / speed) * r, y: env.hero.y + (w.y / speed) * r }
      if (!env.open(p.x, p.y)) break
      to = p
    }
    scout ??= {
      x: env.partner.x,
      y: env.partner.y,
      hop: 0,
      face: 1,
      t: 0,
      look: 0,
      vel: { vx: 0, vy: 0 },
      leap: { z: 0, vz: 0 },
    }
    const k = scout
    k.t += dt
    // The wind swings, and its place with it. It does not shuffle after every little swing.
    if (k.rest && to && distance(k.rest, to) > SHIFT) k.rest = undefined
    if (!k.rest && (!to || distance(k, to) < 5)) k.rest = to ?? { x: k.x, y: k.y }
    const hold = env.fields.ground(k.x, k.y).grip,
      want = { x: 0, y: 0 }
    if (!k.rest && to) {
      const d = distance(k, to),
        share = Math.min(1, arriveSpeed(d, SCOUT, hold) / SCOUT.top) / d
      want.x = (to.x - k.x) * share
      want.y = (to.y - k.y) * share
      k.face = to.x >= k.x ? 1 : -1
    }
    stepWalker(k.vel, want, SCOUT, 1, hold, dt)
    if (k.vel.vx || k.vel.vy) {
      // It keeps to open ground. If it was led somewhere that is not (a bridge, a bank), it may walk off it.
      const stray = !env.open(k.x, k.y)
      if (slideMove(k, k.vel, dt, (x, y) => stray || env.open(x, y)) && !k.rest) k.rest = to
      if (k.rest && Math.hypot(k.vel.vx, k.vel.vy) < 0.5) k.vel.vx = k.vel.vy = 0
      brushPast(k, amidKin, env)
    }
    if (k.rest) {
      // Waiting: it faces the hero and bounces on the spot now and then.
      k.face = env.hero.x >= k.x ? 1 : -1
      if ((k.look -= dt) <= 0) {
        k.look = 3.6
        k.emote = { kind: 'seed', left: 1.5 }
      }
    }
    // Each bounce is thrown and left to gravity: one after another at a trot, two in a row while it waits.
    if (k.leap.z <= 0 && (!k.rest || k.t % 2.4 < 0.3)) k.leap.vz = hopStart(TROT_HOP)
    if (k.leap.vz !== 0 || k.leap.z > 0) hopStep(k.leap, dt)
    k.hop = k.leap.z
    if (scout.emote && (scout.emote.left -= dt) <= 0) scout.emote = undefined
  }
  /** Once it has joined, the Spriglet still cannot let a seed go by. */
  function tendPal(dt: number, env: PlayEnv) {
    if (env.lead !== 'pip' || env.hold) {
      pal = scout = undefined
      return
    }
    if (!pal) {
      const at = scout ?? env.partner
      if (seeds.some((s) => s.age >= 0 && distance(s, at) < 150)) {
        // Whatever run it was on, it goes on from that.
        const going = scout?.vel ?? { vx: 0, vy: 0 }
        pal = { ...freshShy(at, 0.99), state: 'sit', home: { x: env.hero.x, y: env.hero.y }, ...going }
        scout = undefined
      } else if (held) tendScout(dt, env)
      else scout = undefined
      if (!pal) return
    }
    pal.home = { x: env.hero.x, y: env.hero.y }
    pal.trust = Math.min(pal.trust, 0.99)
    const events = stepShy(pal, dt, {
      hero: env.hero,
      moving: env.moving,
      seeds,
      open: env.clear,
      free: env.open,
      grip: gripOn(env),
      rand,
    })
    for (const e of events) {
      if (e.kind === 'caught') caught(pal, e.seed, env)
      else if (e.kind === 'leapt') hooks.sound('chirp')
    }
    brushBy(pal, env)
    // When the seeds are gone it trots back to the hero's side.
    if (
      pal.state === 'sit' ||
      pal.state === 'come' ||
      pal.state === 'hide' ||
      pal.state === 'peek' ||
      pal.state === 'flee' ||
      pal.state === 'home'
    )
      pal = undefined
  }

  // ---------- one step, and one frame ----------

  /** How many wind streaks the air wants now: across the view, and close to the hero. */
  const streakWant = (env: PlayEnv) => ({
    want: clamp(Math.round(env.sky.weather.windSpeed * 1.15), 1, 12),
    wantNear: clamp(Math.round(env.sky.weather.windSpeed * 0.8), 2, 6),
  })

  /**
   * Where a new streak sets off: of three places drawn by lot, the one where the air moves most freely. So most
   * start in open ground rather than close behind a tree, where the air hardly moves and there is little to see.
   */
  const streakSpot = (env: PlayEnv, draw: () => Point): Point => {
    let best = env.hero,
      most = -1
    for (let i = 0; i < 3; i++) {
      const p = draw(),
        w = env.fields.wind(p.x, p.y, STREAK_Z),
        speed = Math.hypot(w.x, w.y)
      if (speed > most) {
        most = speed
        best = p
      }
    }
    return best
  }

  /**
   * Once a drawn frame, on real time: only what belongs to the frame and not to the physics. The music hears the
   * gust, the music's fresh notes are seen, and the save is written now and then.
   */
  function update(real: number, env: PlayEnv) {
    env0 = env
    hooks.heard?.({
      gust: Math.max(
        0,
        Math.min(1, (gustAt(env.sky.weather, env.hero.x, env.hero.y, env.sim) - 0.55) / 0.9),
      ),
      shy: shy
        ? {
            trust: shy.trust,
            close: stillAge > 1.2 && Math.hypot(shy.x - env.hero.x, shy.y - env.hero.y) < 230,
          }
        : undefined,
    })
    if (!env.reduced) {
      const { want, wantNear } = streakWant(env)
      // The wind's own notes in the music are seen as well as heard: one more streak sets off on each (src/stir).
      for (const hit of stir.fresh())
        if (hit.part === 'fig' && streaks.length < want + wantNear + 3)
          streaks.push({
            x: env.cam.x + scatter(hit, 0) * env.w,
            y: env.cam.y + scatter(hit, 1) * env.h,
            age: 0,
            life: 1.2 + 1.2 * hit.vel,
            trail: [],
            id: streakId++,
          })
    }
    if (minute() % 60 === 0) tidyBlown(play, minute())
    if (dirty && (saveWait -= real) <= 0) {
      dirty = false
      saveWait = 4
      hooks.persist()
    }
  }

  /** One fixed physics step of `dt` seconds: everything that moves or keeps time. */
  function step(dt: number, env: PlayEnv) {
    env0 = env
    const a = air(env),
      t = minute()
    // A head that was in the hand when the page closed is in the hand again, if it is still a ripe clock.
    if (play.held && !held) {
      let back: Clock | undefined
      each(env, (c) => {
        if (c.key === play.held) back = c
      })
      if (back && headNow(back, t, a) === 'clock') {
        held = true
        heldKey = back.key
        heldAge = 0
      } else delete play.held
    }
    catchAge += dt
    plopAge += dt
    sproutAge += dt
    if (held) heldAge += dt
    leavePrint(env)
    // Walking through flowers parts them.
    if (env.moving) brushPast(env.hero, amidHero, env)
    else amidHero.clear()
    stillAge = env.moving ? 0 : stillAge + dt
    if (!env.hold) {
      // Brushing through a ripe clock sets its seeds off; a clock shut for the wet only drips.
      if (env.moving && !held) {
        each(env, (c) => {
          if (Math.abs(c.x - env.hero.x) > BRUSH || Math.abs(c.y - env.hero.y) > BRUSH) return
          const head = headNow(c, t, a)
          if (head === 'clock') puff(c, 'hero', env)
          else if (head === 'damp' && (dripped.get(c.key) ?? -9) < env.sim - 3) {
            dripped.set(c.key, env.sim)
            soggy(c, env)
          }
        })
      }
      // Now and then a gust shakes a few seeds loose by itself. The first one of a new game passes the den.
      if ((gustWait -= dt) <= 0) {
        gustWait = 16 + rand() * 22
        strayGust(env, a)
      }
      // The opening gust has reached its clock (see `strayGust`).
      if (helped && env.sim >= helped.at) {
        const c = helped.clock
        helped = undefined
        if (headNow(c, t, a) === 'clock') puff(c, 'gust', env, 6)
      }
      if (!quietStart(env)) shedHeads(env, a, t)
      pointed = undefined
      tendShy(dt, env)
      tendPal(dt, env)
    } else {
      pal = scout = pointed = undefined
      // A clock the kin was carrying goes back where it was.
      carried = undefined
    }

    // Seeds fly on, and come down.
    // A seed that climbed out of the meadow, or stayed up too long to follow, did not land: it left.
    const down = stepSeeds(seeds, dt, seedAir(env), (s) => leftFact(env, s))
    for (const s of seeds) {
      // A seed that has climbed above the lowest point of its flight was lifted by rising air: written down once.
      if (!s.rose && (s.up ?? 0) >= ROSE_AT) {
        s.rose = true
        env.log.push({
          kind: 'rose',
          t: env.sim,
          id: s.n,
          what: 'seed',
          by: factBy(s.by),
          x: s.x,
          y: s.y,
          from: { x: s.ox ?? s.x, y: s.oy ?? s.y },
          aloft: s.age,
          up: s.up,
        })
      }
      if (s.rose && s.by === 'hero' && play.firsts['first-lift'] === undefined && inView(env, s)) first('first-lift', s)
    }
    for (const d of down) {
      const from = { x: d.seed.ox ?? d.x, y: d.seed.oy ?? d.y }
      env.log.push({
        kind: 'landed',
        t: env.sim,
        id: d.seed.n,
        what: 'seed',
        by: factBy(d.seed.by),
        x: d.x,
        y: d.y,
        from,
        aloft: d.seed.age,
        far: distance(d, from),
        wind: d.seed.age > 0 ? (d.seed.sum ?? 0) / d.seed.age : 0,
        up: d.seed.up ?? 0,
        ground: groundKind(env, d.x, d.y, d.on),
      })
      if (d.on === 'water') {
        // It does not sink: it floats, and the water carries it on for a few seconds before it is gone.
        mote('ring', d.x, d.y, { life: 0.7, c: '#e9fbff' })
        if (plopAge > 0.25 && inView(env, d)) {
          plopAge = 0
          hooks.sound('plop')
        }
        if (floaters.length < 60) floaters.push({ x: d.x, y: d.y, age: 0, by: d.seed.by, n: d.seed.n })
        continue
      }
      // A seed that comes down beside the hero, standing still, is caught in the hand.
      if (d.seed.by !== 'hero' ? false : distance(d, env.hero) < 12 && !env.moving && d.seed.age > 1.2) {
        catchRun = catchAge < 2.5 ? catchRun + 1 : 0
        catchAge = 0
        hooks.sound('catch', catchRun)
        mote('glint', d.x, d.y - 4, { life: 0.5, c: '#fffbe0' })
        play.tally.landed = (play.tally.landed ?? 0) + 1
        dirty = true
        first('first-landing', d)
        continue
      }
      if (farFrom && d.seed.by === 'hero' && distance(d, farFrom) > 150) {
        first('first-far', d)
        farFrom = undefined
      }
      if (
        d.on === 'grass' &&
        d.seed.by !== 'gust' &&
        sproutsLeft > 0 &&
        rand() < 0.5 &&
        takesRoot(d, play, wild ?? [])
      ) {
        sproutsLeft--
        // It lies where it fell. The two seed leaves come up a little later, for whoever is still about.
        play.sown.push({ x: Math.round(d.x), y: Math.round(d.y), t })
        dirty = true
      }
      mote('fluff', d.x, d.y, { life: 0.8, vh: 0 })
    }
    // Seeds on the water ride it downstream for a few seconds before they are gone.
    const afloat = stepFloaters(floaters, dt, {
      current: (x, y) => env.fields.current(x, y),
      wind: (x, y) => env.fields.wind(x, y, FLOAT_Z),
      water: (x, y) => water(x, y),
    })
    const floatFact = (f: Floater, kind: 'floated' | 'soaked' | 'beached') =>
      env.log.push({
        kind,
        t: env.sim,
        id: f.n,
        what: 'seed',
        by: factBy(f.by),
        x: f.x,
        y: f.y,
        aloft: f.age,
        speed: Math.hypot(f.vx ?? 0, f.vy ?? 0) / WATER,
      })
    for (const f of afloat.seen) {
      floatFact(f, 'floated')
      if (f.by === 'hero' && inView(env, f)) first('first-water', f)
    }
    for (const f of afloat.gone) {
      // It soaked through after its few seconds, or it came to the bank first.
      floatFact(f, f.age >= FLOAT_LIFE ? 'soaked' : 'beached')
      mote('ring', f.x, f.y, { life: 0.6, c: '#e9fbff' })
    }
    for (const f of floaters) if (f.age % 0.9 < dt) mote('ring', f.x, f.y, { life: 0.55, c: '#e9fbff' })
    // Seeds that have lain long enough come up, with a glint for anyone watching.
    if ((sproutWait -= dt) <= 0) {
      sproutWait = 0.5
      for (const c of sown) {
        if (risen.has(c.key)) continue
        const age = t - c.sown!
        if (age < GROWS.sprout) continue
        risen.add(c.key)
        if (age > GROWS.sprout + 20 || !inView(env, c)) continue
        mote('glint', c.x, c.y - 3, { life: 0.7, c: '#c9f7a8' })
        if (sproutAge > 0.3) {
          sproutAge = 0
          hooks.sound('sprout')
        }
        first('first-sprout', c)
      }
    }

    // Small things that fall, puff and fade.
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i]
      m.age += dt
      if (m.age >= m.life) {
        motes.splice(i, 1)
        continue
      }
      // Light things ride the air close to the ground: slower behind a rock, faster as a gust goes by. A leaf
      // slips from side to side as it falls. On the ground they lie still.
      if ((m.kind === 'leaf' || m.kind === 'dust' || m.kind === 'fluff') && m.h > 0) {
        const w = env.fields.wind(m.x, m.y, MOTE_Z),
          slip = m.kind === 'leaf' ? Math.sin(m.age * 6 + m.n) * 14 : 0
        m.vx = relax(m.vx, w.x * AIR + slip, MOTE_LAG, dt)
        m.vy = relax(m.vy, w.y * AIR, MOTE_LAG, dt)
      } else if (m.kind === 'leaf') m.vx = m.vy = 0
      else if (m.kind === 'dust' || m.kind === 'fluff') {
        m.vx = relax(m.vx, 0, MOTE_LAG, dt)
        m.vy = relax(m.vy, 0, MOTE_LAG, dt)
      }
      m.x += m.vx * dt
      m.y += m.vy * dt
      m.h = Math.max(0, m.h + m.vh * dt)
    }
    // Streaks in the air show the wind: more of them the harder it blows. They ride the valley's own
    // air at the seeds' scale, so what is seen going by and what the seeds do are the same: they slow behind a
    // tree, rush in a gust front and bend in a breath. A few drift close to the hero, so the wind can be read
    // where the player stands.
    if (!env.reduced) {
      const { want, wantNear } = streakWant(env)
      let nearNow = 0
      for (const s of streaks) if (s.near) nearNow++
      if (streaks.length - nearNow < want && airRand() < dt * want * 0.9)
        streaks.push({
          ...streakSpot(env, () => ({ x: env.cam.x + airRand() * env.w, y: env.cam.y + airRand() * env.h })),
          age: 0,
          life: 1.4 + airRand() * 1.2,
          trail: [],
          id: streakId++,
        })
      if (nearNow < wantNear && airRand() < dt * wantNear * 1.4)
        streaks.push({
          ...streakSpot(env, () => ({
            x: env.hero.x + (airRand() - 0.5) * 170,
            y: env.hero.y - 14 + (airRand() - 0.4) * 80,
          })),
          age: 0,
          life: 1.8 + airRand() * 1.4,
          trail: [],
          near: true,
          id: streakId++,
        })
      for (let i = streaks.length - 1; i >= 0; i--) {
        const s = streaks[i]
        s.age += dt
        if (s.age >= s.life) {
          streaks.splice(i, 1)
          continue
        }
        const w = env.fields.wind(s.x, s.y, STREAK_Z)
        s.trail.push({ x: s.x, y: s.y })
        if (s.trail.length > (s.near ? 16 : 12)) s.trail.shift()
        s.x += w.x * AIR * dt
        s.y += w.y * AIR * dt + Math.sin(s.age * 5 + i) * 3 * dt
      }
    } else streaks.length = 0
    sway(dt, env)
  }

  /**
   * The wind pulls seeds off standing heads. Each seed has its own hold, and lets go when the air the head feels
   * beats it (src/physics/heads.ts). A few ripe, dry heads near the hero are looked at each step, in turn.
   */
  function shedHeads(env: PlayEnv, a: Air, t: number) {
    if (a.damp) return
    if (--shedWait <= 0) {
      shedWait = 30
      watched.length = 0
      each(env, (c) => {
        if (distance(c, env.hero) <= SHED_REACH && headNow(c, t, a) === 'clock') watched.push(c)
      })
    }
    for (let i = Math.min(SHED_EACH, watched.length); i > 0; i--) {
      const c = watched[(shedTurn = (shedTurn + 1) % watched.length)]
      if (headNow(c, t, a) !== 'clock') continue
      const w = env.fields.wind(c.x, c.y, STALK_Z),
        mask = shed.get(c.key) ?? 0,
        going = headShed(c.key, mask, Math.hypot(w.x, w.y), env.sky.weather.windSpeed)
      if (going.length === 0) continue
      let now = mask
      for (const k of going) now |= 1 << k
      const gone = bitsOf(now)
      shed.set(c.key, now)
      if (gone >= HEAD_BARE_AT) {
        // Picture rule: there is no drawing of a head with a few seeds left, so the rest go together.
        shed.set(c.key, mask)
        puff(c, 'gust', env)
      } else {
        fly(env, release({ x: c.x, y: c.y }, STALK, going.length, 'gust', rand))
        logRelease(env, c, STALK_Z, 'gust', going.length)
      }
      env.log.push({
        kind: 'stripped',
        t: env.sim,
        id: 0,
        what: 'head',
        by: 'wind',
        x: c.x,
        y: c.y,
        wind: Math.hypot(w.x, w.y),
        open: env.sky.weather.windSpeed,
        count: gone >= HEAD_BARE_AT ? HEAD_SEEDS - bitsOf(mask) : going.length,
      })
    }
  }

  /**
   * GAME RULE, not physics (pacing: the opening is a quiet start, then the helped gust, then the kin's leap). In a
   * new game, while the shy kin is awake and has caught nothing yet, the heads keep every seed until the opening
   * gust has set off. Without this the loosest seeds of the heads round the den let go in the first second, and
   * the kin has leapt before the gust comes.
   */
  const quietStart = (env: PlayEnv) =>
    !opened &&
    wantsShy() &&
    play.firsts['first-catch'] === undefined &&
    awake(env) &&
    (shy ? shy.caught === 0 : !shyChecked)

  /** A gust front sets off upwind of a ripe clock, upwind of whoever would enjoy its seeds if it can. */
  function strayGust(env: PlayEnv, a: Air) {
    const audience = shy && awake(env) ? shy : env.lead === 'pip' ? env.partner : undefined
    const d = downwind(env.sky.weather.windFrom),
      t = minute()
    if (a.damp || env.sky.weather.windSpeed < 1) return
    // GAME RULE, not physics: once the kin is bold enough to sit by the child and ask for a seed, no gust front is
    // sent its way. A front strips every head it passes over, and the heads upwind of the kin are the very ones
    // it can run to, so a front would leave it nothing to point at or to fetch. The wind still thins heads by
    // itself (`shedHeads`), so there are still seeds for it to chase.
    if (shy && audience === shy && shy.trust >= BOLD && distance(shy, env.hero) < 230) return
    // The opening of a new game: the wind lifts a real clock upwind of the den, so its seeds come past the kin.
    // With no such clock near, nothing happens: seeds never come out of thin air.
    const opening = !!shy && audience === shy && play.firsts['first-catch'] === undefined && shy.caught === 0
    const cands: Clock[] = []
    each(env, (c) => {
      if (headNow(c, t, a) === 'clock' && (opening || inView(env, c, 80))) cands.push(c)
    })
    const best = chooseGust(cands, { audience, dir: d, opening, hero: env.hero, rand })
    if (!best) {
      if (opening) gustWait = 5
      return
    }
    // A patch of faster air starts upwind of the clock and travels over it. What it pulls off is up to each
    // seed's hold (`shedHeads`).
    const lead = opening ? 25 : 60,
      fronts = env.fields.fronts
    if (fronts && fronts.length < FRONT_MAX)
      fronts.push({ x: best.x - d.x * lead, y: best.y - d.y * lead, r: 70, gain: 0.8, born: env.sim, life: 9 })
    // HELPED, and said so (docs: game choices): at the opening of a new game the chosen head lets six seeds go
    // when the middle of the front reaches it, whatever their holds. The front would free most of them anyway;
    // this makes sure the shy kin's first seeds come.
    if (opening) {
      opened = true
      helped = { clock: best, at: env.sim + lead / (env.sky.weather.windSpeed * DRIFT * FRONT_PACE) }
    }
  }

  // ---------- what the hands do ----------

  /** The hero reached a specimen and touched it: it answers, before any closer look. */
  /** The hero puts a hand to a specimen. False when it is not a thing to shake, knock, brush or dip into. */
  function touch(s: Specimen, env: PlayEnv): boolean {
    if (s.kind === 'structure' || s.kind === 'fungus' || env.hold) return false
    shove(s.id, env.hero, env)
    const leaves = (n: number, colours: string[], top: number, spread: number) => {
      for (let i = 0; i < n; i++)
        mote('leaf', s.x + (rand() - 0.5) * spread, s.y, {
          h: top * (0.45 + rand() * 0.55),
          vh: -(5 + rand() * 5),
          life: 4 + rand() * 2,
          c: colours[Math.floor(rand() * colours.length)],
        })
    }
    if (s.kind === 'tree') {
      const tall = 24 + 2.7 * (s.tree?.height ?? 12)
      const d = env.sky.dayOfYear
      // Apple blossom in spring; turned leaves in autumn; a few green ones any other time a tree is in leaf.
      const colours =
        s.taxon === 'apple' && d > 105 && d < 140
          ? ['#ffd9ea', '#fff4f8', '#ffb7d2']
          : d > 258 && d < 320
            ? ['#e8a23a', '#d8642c', '#f2cc50']
            : d > 100 && d < 300
              ? ['#6fbf5a', '#4fa24a', '#9bd66c']
              : []
      if (s.taxon === 'pine' || s.taxon === 'spruce') leaves(5, ['#3f7a4a', '#8a6a3c'], tall, 26)
      else leaves(colours.length ? 9 : 0, colours, tall, 34)
      hooks.sound('rustle')
      if (colours.length) first('first-shake', s)
    } else if (s.kind === 'shrub') {
      leaves(4, ['#5fae52', '#8cc86a'], 18, 20)
      hooks.sound('rustle')
    } else if (s.kind === 'flower' || s.kind === 'moss') {
      const a = air(env),
        t = minute()
      let any = false
      each(env, (c) => {
        if (c.patch !== s.id) return
        const head = headNow(c, t, a)
        if (head === 'clock') {
          puff(c, 'hero', env)
          any = true
        } else if (head === 'damp') soggy(c, env)
      })
      if (!any) {
        for (let i = 0; i < 5; i++)
          mote('fluff', s.x + (rand() - 0.5) * 30, s.y - 4 - rand() * 8, {
            vh: 5 + rand() * 4,
            vx: (rand() - 0.5) * 10,
            life: 0.9,
            c: '#fff3a8',
            h: 4,
          })
        hooks.sound('rustle')
      }
    } else if (s.kind === 'rock') {
      hooks.sound('tok')
      // Something that lives in the damp under a stone hurries off.
      if (rand() < 0.6)
        mote('bug', s.x + (rand() - 0.5) * 10, s.y + 2, {
          vx: (rand() < 0.5 ? -1 : 1) * (16 + rand() * 10),
          vy: 5,
          life: 1.6,
          c: '#3a2a2c',
        })
    } else if (s.kind === 'water') {
      for (let i = 0; i < 3; i++)
        mote(
          'ring',
          env.hero.x + (rand() - 0.5) * 14,
          env.hero.y + (s.y > env.hero.y ? 10 : -10) + rand() * 4,
          { life: 0.6 + i * 0.15, c: '#e9fbff' },
        )
      hooks.sound('plop')
    } else hooks.sound('tok')
    return true
  }

  /** E. True when play used it. */
  function interact(env: PlayEnv): boolean {
    if (env.hold) return false
    if (held) {
      blow(env)
      return true
    }
    const c = ripeNear(env, env.hero, PICK)
    if (c) {
      pick(c, env)
      return true
    }
    return false
  }
  /**
   * A tap at a world point. True when play used it; a place to walk to and what to do there when the hero must
   * go somewhere first; false to let the world do what a tap always does.
   */
  function tap(
    p: Point,
    env: PlayEnv,
    /** How far the tap is from the nearest sign, instrument, landmark or companion it also lands near. */
    beat = Infinity,
  ): boolean | { walk: Point; reach: number; then: () => void } {
    if (env.hold) return false
    if (held && distance(p, { x: env.hero.x, y: env.hero.y - 18 }) < 26) {
      blow(env)
      return true
    }
    if (shy && distance(p, { x: shy.x, y: shy.y - 10 }) < 18) {
      if (pet(shy) === 'purr') {
        hooks.sound('purr')
        return true
      }
      return false
    }
    if (!held) {
      const c = ripeNear(env, { x: p.x, y: p.y + 6 }, TAP)
      // Whatever else the tap lands nearer to is what it means.
      if (c && distance(c, { x: p.x, y: p.y + 6 }) < beat) {
        if (distance(c, env.hero) < PICK) {
          pick(c, env)
          return true
        }
        // Stop a step short, so the hero picks it and does not walk through it.
        const d = distance(c, env.hero),
          k = (d - 13) / d
        return {
          walk: { x: env.hero.x + (c.x - env.hero.x) * k, y: env.hero.y + (c.y - env.hero.y) * k },
          reach: 6,
          then: () => env0 && pick(c, env0),
        }
      }
    }
    return false
  }

  // ---------- drawing ----------

  /**
   * How far the top of a plant or a crown leans now, in pixels, for the world to shear its picture by. A plant is
   * a spring: it bends as a gust comes over, swings past and settles, and swings when something brushes it. This
   * only reads the spring. The springs move in `step`, so drawing twice with the clock held gives one picture.
   */
  function lean(env: PlayEnv, x: number, y: number, id: string | undefined, limber: number): number {
    if (env.reduced) return 0
    if (!id) return steady(env, x, y, limber)
    let p = leaners.get(id)
    if (!p || p.x !== x || p.y !== y || p.limber !== limber) {
      const turn = p?.turn ?? leaners.size % AIR_TURNS
      p = { x, y, limber, eq: steady(env, x, y, limber), seen: env.sim, shoved: p?.shoved ?? -9, turn }
      leaners.set(id, p)
    }
    p.seen = env.sim
    return springs.read(id, p.eq, env.sim)
  }

  function kinThing(k: Shy, env: PlayEnv): PlayThing {
    const art = creature('pip'),
      scale = creatureScale('pip'),
      w = Math.round(art.width * scale),
      h = Math.round(art.height * scale)
    const hidden = k.state === 'hide',
      peeking = k.state === 'peek'
    // In the long grass only its ears show; when it peeks it rises to its eyes.
    const sunk = hidden
      ? 0.56
      : peeking
        ? 0.3 * (1 - Math.sin(Math.min(1, k.t / 1.7) * Math.PI) * 0.9) + 0.06
        : 0
    return {
      x: k.x,
      y: k.y,
      art: sunk ? undefined : art,
      scale,
      flip: k.face < 0,
      lift: k.hop,
      paint: (ctx) => {
        const x = Math.round(k.x),
          y = Math.round(k.y)
        // Each note it sings is seen: its ears twitch in the grass, or it lifts a little (src/stir).
        const sung = stir.voice('pip')
        const tw = env.reduced ? 0 : hidden ? Math.sin(env.wall * 5 + k.x) * 0.6 + sung * 1.6 : 0
        ctx.save()
        ctx.translate(x, y - Math.round(k.hop) - (sunk ? 0 : Math.round(2.4 * sung)))
        if (k.face < 0) ctx.scale(-1, 1)
        // Squash on landing, stretch in the air.
        const air = clamp(k.hop / 15, 0, 1),
          sx = 1 - air * 0.08,
          sy = 1 + air * 0.1
        const dw = Math.round(w * sx),
          dh = Math.round(h * sy)
        if (sunk) {
          const show = Math.round(h * (1 - sunk))
          ctx.drawImage(
            art,
            0,
            0,
            art.width,
            Math.round(art.height * (1 - sunk)),
            -Math.floor(w / 2) + Math.round(tw),
            -show,
            w,
            show,
          )
        } else ctx.drawImage(art, -Math.floor(dw / 2), -dh, dw, dh)
        ctx.restore()
        if (sunk) {
          const tuft = tuftArt()
          ctx.drawImage(tuft, x - 12, y - 11)
        }
      },
    }
  }

  /** Everything play stands in the world this frame. */
  function things(env: PlayEnv): PlayThing[] {
    const out: PlayThing[] = []
    const a = air(env),
      t = minute(),
      winter = env.sky.season === 'winter'
    each(env, (c) => {
      if (!inView(env, c)) return
      const head: Head = headNow(c, t, a)
      // In a patch the leaves are already drawn; out of season a patch clock adds nothing.
      if (head === 'none' && c.patch) return
      const tall = 6 + Math.floor(hash(c.x, c.y, 5) * 3),
        bend =
          head === 'seed' || head === 'seedling' || head === 'none' ? 0 : lean(env, c.x, c.y, c.key, 1.3)
      const art = plantArt(head, bend, tall, winter)
      if (pointed && c.key === pointed.key && head === 'clock') {
        const glow = glowOutline(art, `${head}:${Math.max(-2, Math.min(2, Math.round(bend)))}:${tall}:${winter}`)
        out.push({
          x: c.x,
          y: c.y + 0.4,
          paint: (ctx) => {
            ctx.globalAlpha = env.reduced ? 0.8 : 0.55 + 0.4 * Math.sin(env.wall * 3.2)
            ctx.drawImage(glow, Math.round(c.x) - Math.floor(PLANT_W / 2) - 4, Math.round(c.y) - PLANT_H + 1 - 4)
            ctx.globalAlpha = 1
          },
        })
      }
      out.push({
        x: c.x,
        y: c.y + 0.5,
        paint: (ctx) =>
          ctx.drawImage(art, Math.round(c.x) - Math.floor(PLANT_W / 2), Math.round(c.y) - PLANT_H + 1),
      })
    })
    if (shy && inView(env, shy, 40)) out.push(kinThing(shy, env))
    return out
  }

  /** In the air, lit by the hour like everything else: wind streaks, falling leaves, seeds. */
  function airLayer(ctx: Ctx, env: PlayEnv) {
    for (const s of streaks) {
      const k = Math.sin((s.age / s.life) * Math.PI)
      for (let i = 0; i < s.trail.length; i++) {
        ctx.globalAlpha = (s.near ? 0.5 : 0.34) * k * ((i + 1) / s.trail.length)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(Math.round(s.trail[i].x), Math.round(s.trail[i].y), 2, 1)
      }
      if (s.near) {
        // A mote riding at the head of the ribbon.
        ctx.globalAlpha = 0.7 * k
        ctx.fillRect(Math.round(s.x), Math.round(s.y) - 1, 2, 2)
      }
    }
    ctx.globalAlpha = 1
    for (const m of motes) {
      const k = 1 - m.age / m.life,
        x = Math.round(m.x),
        y = Math.round(m.y - m.h)
      if (m.kind === 'ring') {
        const r = 2 + (1 - k) * 7
        ctx.globalAlpha = 0.7 * k
        ctx.fillStyle = m.c
        ctx.fillRect(Math.round(m.x - r), y, 2, 1)
        ctx.fillRect(Math.round(m.x + r - 1), y, 2, 1)
        ctx.fillRect(Math.round(m.x - r * 0.6), Math.round(y - r * 0.35), Math.round(r * 1.2), 1)
        ctx.fillRect(Math.round(m.x - r * 0.6), Math.round(y + r * 0.35), Math.round(r * 1.2), 1)
      } else if (m.kind === 'glint') drawGlint(ctx, m.x, m.y - m.h, 1 + 3 * Math.sin(k * Math.PI), m.c)
      else if (m.kind === 'leaf') {
        ctx.globalAlpha = Math.min(1, k * 4)
        ctx.fillStyle = m.c
        const flip = Math.sin(m.age * 7 + m.n) > 0
        ctx.fillRect(x, y, flip ? 2 : 1, flip ? 1 : 2)
      } else if (m.kind === 'bug') {
        ctx.fillStyle = m.c
        ctx.globalAlpha = Math.min(1, k * 3)
        ctx.fillRect(x, y, 2, 1)
        if (Math.sin(m.age * 40) > 0) ctx.fillRect(x - 1, y - 1, 1, 1)
        else ctx.fillRect(x + 2, y - 1, 1, 1)
      } else if (m.kind === 'zed') {
        ctx.globalAlpha = k
        ctx.fillStyle = m.c
        ctx.fillRect(x, y, 3, 1)
        ctx.fillRect(x + 1, y + 1, 1, 1)
        ctx.fillRect(x, y + 2, 3, 1)
      } else {
        ctx.globalAlpha = (m.kind === 'dust' ? 0.6 : 0.85) * k
        ctx.fillStyle = m.c
        const r = m.kind === 'dust' ? 1 + Math.round((1 - k) * 2) : 1
        ctx.fillRect(x, y, r, r)
      }
    }
    ctx.globalAlpha = 1
    for (const f of floaters) {
      // A seed on the water: its hairs spread flat on the surface, bobbing, fading at the last.
      const fade = Math.min(1, (FLOAT_LIFE - f.age) * 1.5),
        bob = Math.round(Math.sin(f.age * 4 + f.n))
      drawSeed(ctx, f.x, f.y + bob * 0.5, 1, 0, fade)
    }
    for (const s of seeds) {
      if (s.age < 0) continue
      const show = Math.min(1, s.age * 5 + 0.3)
      // A faint streak behind each one, so the eye reads which way they are all going.
      ctx.fillStyle = '#ffffff'
      for (let k = 1; k <= 3; k++) {
        ctx.globalAlpha = show * (0.34 - k * 0.09)
        ctx.fillRect(Math.round(s.x - s.vx * 0.045 * k), Math.round(s.y - s.h - 3 - s.vy * 0.045 * k), 1, 1)
      }
      drawSeed(ctx, s.x, s.y, s.h, s.vx / 40, show)
      // A seed turning in the air catches the light on a note (src/stir).
      const lit = stir.glow('dew', Math.round(s.n * 7919) + 17, 0.8)
      if (lit > 0.3) {
        ctx.globalAlpha = Math.min(1, lit * 1.2)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y - s.h) - 4, 2, 2)
      }
    }
  }

  /** Over the scene: what the hero holds, and the kin's moods. */
  function top(ctx: Ctx, env: PlayEnv) {
    if (held) {
      const d = downwind(env.sky.weather.windFrom),
        blowing = env.sky.weather.windSpeed > 1.2,
        stream = !blowing || Math.abs(d.x) < 0.3 ? 0 : d.x > 0 ? 1 : -1
      const at = hand(env),
        art = heldArt(stream as -1 | 0 | 1),
        bob = env.moving ? Math.round(Math.sin(env.wall * 12)) : 0
      ctx.drawImage(art, Math.round(at.x) - 6, Math.round(at.y) - 38 + bob)
    }
    const bubble = (kind: Emote, x: number, y: number) => {
      const art = emoteArt(kind),
        bob = env.reduced ? 0 : Math.round(Math.sin(env.wall * 4))
      ctx.drawImage(art, Math.round(x) - 7, Math.round(y) - art.height + bob)
    }
    const high = Math.round(creature('pip').height * creatureScale('pip'))
    if (shy?.emote && inView(env, shy))
      bubble(shy.emote.kind, shy.x, shy.y - shy.hop - (shy.state === 'hide' ? 14 : high + 2))
    if (shy && shy.state === 'carry' && inView(env, shy))
      ctx.drawImage(heldArt(0), Math.round(shy.x) - 6, Math.round(shy.y - shy.hop - high - 10))
    const led = pal ?? scout
    if (led?.emote) bubble(led.emote.kind, led.x, led.y - led.hop - high - 2)
  }

  /** What E or a tap on the chip would do now, for the world to label. */
  function prompt(env: PlayEnv): { x: number; y: number; text: string; act: () => void } | undefined {
    if (env.hold) return undefined
    if (held)
      return heldAge > 0.4
        ? { x: hand(env).x, y: hand(env).y - 44, text: 'Blow', act: () => blow(env) }
        : undefined
    if (env.moving) return undefined
    const c = ripeNear(env, env.hero, PICK)
    return c ? { x: c.x, y: c.y - 24, text: 'Pick', act: () => pick(c, env) } : undefined
  }

  return {
    update,
    step,
    things,
    air: airLayer,
    top,
    tap,
    interact,
    touch,
    lean,
    prompt,
    /** The ripe clock the hands could pick now: how far it is, and the patch it grows in. For the world's priority. */
    reach: (env: PlayEnv) => {
      const c = env.hold || held ? undefined : ripeNear(env, env.hero, PICK)
      return c ? { dist: distance(c, env.hero), patch: c.patch } : undefined
    },
    /** Where the lead kin is while it plays, for the world to draw it there. */
    partner: () => {
      const k = pal ?? scout
      return k ? { x: k.x, y: k.y, hop: k.hop, face: k.face } : undefined
    },
    get holding() {
      return held
    },
    /** For the browser checks and playtest links. */
    debug: {
      state: () => ({
        seeds: seeds.length,
        held,
        shy: shy
          ? {
              x: shy.x,
              y: shy.y,
              state: shy.state,
              trust: shy.trust,
              caught: shy.caught,
              look: shy.look,
              sitT: shy.sitT,
              capT: shy.capT,
              nudged: shy.nudged,
              face: shy.face,
            }
          : undefined,
        glow: pointed ? pointed.key : undefined,
        carried,
        floaters: floaters.length,
        streaks: streaks.length,
        nearStreaks: streaks.filter((q) => q.near).length,
        pal: pal ? { state: pal.state } : undefined,
        sown: play.sown.length,
        firsts: Object.keys(play.firsts),
        springs: springs.size(),
      }),
      clocks: () => {
        if (!env0) return []
        const a = air(env0),
          t = minute(),
          out: (Clock & { head: Head })[] = []
        each(env0, (c) => out.push({ ...c, head: headNow(c, t, a) }))
        return out
      },
      seeds: () => seeds.map((s) => ({ n: s.n, x: s.x, y: s.y, h: s.h, by: s.by })),
      floating: () => floaters.map((f) => ({ n: f.n, by: f.by, x: f.x, y: f.y, age: f.age })),
      streaksNow: () => streaks.map((q) => ({ id: q.id, x: q.x, y: q.y, near: !!q.near })),
      /** For the checks: a seed of the player's own let go over a spot, to watch where it comes down. */
      dropSeed: (x: number, y: number) => seeds.push(...release({ x, y }, 2, 1, 'hero', rand)),
      /** The clock the kin is pointing out, if any. */
      glowAt: () => (pointed ? { x: pointed.x, y: pointed.y } : undefined),
      titles: () => Object.keys(play.firsts).map((id) => FIRSTS[id as FirstId]?.title),
    },
  }
}
export type PlayView = ReturnType<typeof createPlayView>
