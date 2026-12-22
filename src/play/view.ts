/**
 * Play, drawn and run in the valley. The world calls this view the way it calls the moment and beacon views: once a
 * frame to move things on, and at each layer of its drawing. Nothing here opens a card or a panel.
 *
 * What it runs: the wind made visible (streaks, leaning flowers), dandelion clocks that puff when brushed, picked
 * and blown, seeds that ride the real wind and take root where they land, the shy meadow Spriglet, and the lead
 * kin's own play once it has joined.
 */
import { distance, onBridge, water, type Point } from '../land'
import { awaitingEvolution, type Game, type Id } from '../game'
import type { Living, Sky, Specimen } from '../living/types'
import { specimensOf, trailDistance } from '../living/specimens'
import { BEANS_AT } from '../living/reach'
import { creature } from '../art/creatures'
import { creatureScale } from '../art/curiosity'
import { glowOutline, drawBreath, drawGlint, drawSeed, drawTuft, emoteArt, heldArt, plantArt, PLANT_H, PLANT_W, tuftArt } from '../art/play'
import type { Ctx } from '../art/pixel'
import type { PlaySound } from '../audio'
import { BRUSH, GROWS, REGROW, chooseGust, gustStamp, hash, headOf, sownClock, takesRoot, tidyBlown, wildClocks, type Air } from './clocks'
import { startCheer, stepCheer, type Cheer, type CheerKind } from './cheer'
import { FIRSTS, type FirstId } from './firsts'
import { noteOvernight, overnight } from './grown'
import { BREATH_ALL, BREATH_IN, breathAt, breathPose, lettingTimes, mouthWay, type Breath } from './breath'
import { pickSpot } from './stand'
import { GLAD, MORE, stepGlad, stroke, type Glad } from './stroke'
import { GRAIN, answerOf, heardBoth } from './answers'
import { FLOAT_LIFE, stepFloaters, type Floater } from './floats'
import { HAND, STALK, headShed, landingGuess, release, stepSeeds, type SeedAir } from './seeds'
import { BOLD, FETCH_AFTER, FOLLOW, freshShy, leftAlone, pet, stepShy, type Emote, type Shy } from './shy'
import { createPebbles } from './pebble'
import type { Clock, Ground, Head, Play, Seed } from './types'
import { DRIFT, downwind } from './wind'
import { scatter, stir } from '../stir'
import type { Fields } from '../physics/types'
import type { EventLog, FactBy } from '../physics/log'
import { FRONT_MAX, FRONT_PACE, Z_REF, frontAt, meanProfile, type Front } from '../physics/air'
import { HEAD_BARE_AT, HEAD_SEEDS, HELD_SEEDS } from '../physics/heads'
import { AIR, H as STEP, WATER } from '../physics/units'

export interface PlayHooks {
  game: Game & { living: Living; play: Play }
  persist: () => void
  sound: (s: PlaySound, step?: number) => void
  /** The shy kin has come over to the player for good. The caller makes it emerge and join the team. */
  befriended: (id: Id, at: Point) => void
  /** A first time: the caller keeps it and lets its sketch drift into the field book. `very` for the first of a game. */
  first: (id: FirstId, at: Point, very?: boolean) => void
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
  /** Turns the hero to look at a point. */
  turn: (to: Point) => void
  /** Free dry ground. Quick to ask. */
  open: (x: number, y: number) => boolean
  /** Free dry ground that no tree or roof hides from view: where a small animal can stand and be seen. Slower. */
  clear: (x: number, y: number) => boolean
  /** How much of somebody standing there is hidden from view, 0 for nothing. Infinity where nobody can stand. */
  cover: (x: number, y: number) => number
  /** The lead companion, when it is walking beside the hero. */
  lead?: Id
  partner: Point
  /** A moment, a battle or a ceremony has the valley: play waits. */
  hold: boolean
  /** For drawing: how many seconds before the last step this picture falls (0 to one step). See `pose` in world.ts. */
  late: number
  /** How near a tap must come, in world units, when a finger made it. A mouse is exact: 0. */
  finger?: number
}

/** Somewhere for the hero to walk to, and what to do there. */
export interface PlayWalk {
  walk: Point
  reach: number
  then: () => void
  /** What it is about: where it stands, and the clock's key. */
  at?: Point
  key?: string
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

type MoteKind = 'leaf' | 'dust' | 'glint' | 'ring' | 'fluff' | 'zed' | 'bug' | 'drip' | 'grain' | 'spore' | 'arc'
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
  /** How far rising air has carried it up off its line, drawn units. */
  h: number
  /** One of the few that drift near the hero, so the wind can be read where the player stands. */
  near?: boolean
  /** One of those a gust front carries along, so that the front is seen coming. */
  gust?: boolean
  id: number
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** How near the hero must stand to pick a clock by hand, and how near a tap must land on one. */
const PICK = 26
const TAP = 11
/** A seed boat beside a splash is sent off at this speed, in units a second. The water soon has it back. */
const SHOVE = 22
/** How far from the hero standing heads are watched for seeds the wind pulls off, and how many are looked at a step. */
const SHED_REACH = 420
const SHED_EACH = 8
/** Height above the ground, in metres, of a head on its stalk and of the air a floating seed feels. */
const STALK_Z = STALK / AIR
const FLOAT_Z = 0.1
/** The height of the streaks in the air, metres: the height seeds fly at, so what is seen is what carries them. */
const STREAK_Z = STALK_Z
/** A seed has risen once it is this far above the lowest point of its flight, drawn units: enough to be seen. */
const ROSE_AT = 4
/** The longest the quiet start of a new game lasts, seconds, and the least trust that shows the start is long past. */
const QUIET = 20
/** The most seeds in the air at once. Past this the oldest goes, a seed of the wind's before one a hand let go. */
const SEED_MAX = 96
/** Seconds between the soft sounds of heads the wind empties, so a gust front over a patch is not a clatter. */
const GUST_HUSH = 0.6
const bitsOf = (mask: number) => {
  let n = 0
  for (let m = mask; m; m &= m - 1) n++
  return n
}
/** Head of a clock held up beside the hero, and of one at the lips: drawn units above the feet, and to the side. */
const RAISED = 34
const AT_LIPS = 19
/** How far the held clock is from the middle of the hero's picture when it is at the lips. */
const LIPS_OUT = 15
/** How long a brushed or shaken head takes to empty, seconds. */
const SCATTER = 0.55
/** How big the world draws the lead kin. */
const KIN_SCALE = 0.77
/** What a glad kin gives off, in its own colours. */
const GLADNESS: Record<Id, readonly [MoteKind, string, string]> = {
  pip: ['leaf', '#9be07a', '#d6ffb8'],
  ember: ['glint', '#ff8a3a', '#ffe2a0'],
  dew: ['drip', '#4fb8ff', '#d4f0ff'],
  volt: ['glint', '#ffe14d', '#fffbd0'],
  stone: ['dust', '#e8d3a8', '#b08a5a'],
  luna: ['glint', '#c9a8ff', '#f1e6ff'],
}
/** Seconds the first question of a game floats over the world (src/play/celebrate.ts). */
const QUESTION = 3.6
/** Which voice a knock has (`playSound('tok', n)`). */
const RING = 1
const WOOD = 2
const THUD = 3
const mean = <T>(list: T[], of: (t: T) => number) => list.reduce((sum, t) => sum + of(t), 0) / list.length
const factBy = (by: Seed['by']): FactBy => (by === 'gust' ? 'wind' : by)

export function createPlayView(hooks: PlayHooks) {
  const g = hooks.game
  const play = g.play
  let seedRand = 0x9e3779b9 ^ (g.living.seed | 0)
  /** Not the save's dice: play may fall differently each time. */
  const rand = () => {
    seedRand ^= seedRand << 13
    seedRand ^= seedRand >>> 17
    seedRand ^= seedRand << 5
    return (seedRand >>> 0) / 4294967296
  }

  // ---------- what stands and flies ----------

  let wild: Clock[] | undefined
  let sown: Clock[] = [],
    sownCount = -1
  const seeds: Seed[] = []
  const floaters: Floater[] = []
  const motes: Mote[] = []
  const streaks: Streak[] = []
  const pebbles = createPebbles()
  /** Specimens shaken or brushed, by id, and the second it happened: they wobble for a moment. */
  const shaken = new Map<string, number>()
  /** Hard things knocked on, by id, and the second it happened: a jolt, not a wobble. */
  const knocked = new Map<string, number>()
  /** Sown seeds already seen to have come up. */
  const risen = new Set<string>()
  /**
   * Seeds the wind has pulled off each standing head: a bit for each one gone, and the game minute the last one
   * went. Never saved; dropped when the head is bare, and when it has had the time a bare one takes to grow back.
   */
  const shed = new Map<string, { mask: number; t: number }>()
  /** Which seeds are gone from a head that still stands. */
  const goneFrom = (key: string): number => {
    const s = shed.get(key)
    if (!s) return 0
    // The clock can also have been set back.
    if (Math.abs(minute() - s.t) < REGROW) return s.mask
    shed.delete(key)
    return 0
  }
  /** The ripe heads near the hero that are watched for shedding. */
  const watched: Clock[] = []
  const plants = specimensOf('valley')
  let shy: Shy | undefined,
    shyChecked = false,
    /** The lead kin when it has run off after seeds. */
    pal: Shy | undefined,
    /** The lead kin when it is glad of something and runs about (see cheer.ts). */
    cheering: Cheer | undefined,
    /** The lead kin gone ahead downwind, waiting for the hero to blow. */
    scout:
      | (Point & {
          hop: number
          face: 1 | -1
          t: number
          look: number
          emote?: { kind: Emote; left: number }
        })
      | undefined,
    /** A clock in the hero's hand, and the clock it was taken from (it stays on its stalk, unmarked, until blown). */
    held = false,
    heldKey: string | undefined,
    /** The clock the kin is carrying to the hero. */
    carried: string | undefined,
    /** The ripe clock nearest the hero, found a few times a second, and the clock the kin is pointing out. */
    near: Clock | undefined,
    nearWait = 0,
    pointed: Clock | undefined,
    /** The clock the hand would pick, or is on its way to: lit steadily. */
    lit: string | undefined,
    gustWait = 4.2,
    /** The clock the opening gust is on its way to, and the sim second its front gets there. */
    helped: { clock: Clock; at: number } | undefined,
    shedWait = 0,
    shedTurn = 0,
    /** The opening gust of a new game has set off, or the quiet start is over without it (see `quietStart`). */
    opened = false,
    /** Seconds the quiet start has lasted. */
    quietAge = 0,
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
    /** The child has walked with the clock since picking it, so which way the hero faces is the child's own choice. */
    steered = false,
    /** The breath going on now, and the seeds still on the head in the hand, each at its place round the button. */
    breath: (Breath & { face: PlayEnv['facing']; stalk: boolean; on: { s: Seed; dx: number; dy: number; dh: number }[] }) | undefined,
    /** The lead kin, just stroked. */
    glad: Glad | undefined,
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
    wind: (x, y, z = STALK_Z) => {
      const w = env.fields.wind(x, y, z)
      if (!breath) return w
      const b = breathAt(breath, x, y, z * AIR - AT_LIPS)
      return { x: w.x + b.x, y: w.y + b.y }
    },
    lift: (x, y, z = STALK_Z) =>
      (env.fields.rise(x, y, z) + (breath ? breathAt(breath, x, y, z * AIR - AT_LIPS).z : 0)) * AIR,
    ground: (x, y) => groundAt(env, x, y),
  })
  /** The kind of ground a seed ended on, for the log. A bridge deck over the river counts as path. */
  const groundKind = (env: PlayEnv, x: number, y: number, on: Ground): string => {
    if (on === 'water') return 'water'
    const kind = env.fields.ground(x, y).kind
    return kind === 'water' ? 'path' : kind
  }
  /** The wind with nothing in its way at the same spot, height and moment, m/s: what shelter is measured against. */
  const openWind = (env: PlayEnv, at: Point, z: number) => {
    const w = env.fields.open?.(at.x, at.y, z) ?? env.fields.wind(at.x, at.y, z)
    return Math.hypot(w.x, w.y)
  }
  /** How hard it blows at a spot, as a share of the mean: gusts, passing fronts and the lee of a tree, all as felt. */
  const gustShare = (env: PlayEnv, x: number, y: number) => {
    const w = env.fields.wind(x, y, Z_REF)
    return Math.hypot(w.x, w.y) / Math.max(0.1, env.sky.weather.windSpeed)
  }
  /** Writes down that seeds were let go: the wind felt there, and the open wind there to compare it with. */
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
      open: openWind(env, at, z),
      count,
    })
  }
  /** A head as it is now: a clock in the hero's hand, or in the kin's mouth, is off its stalk. */
  const headNow = (c: Clock, t: number, a: Air): Head =>
    c.key === heldKey || c.key === carried ? 'bare' : headOf(c, play, t, a)
  const first = (id: FirstId, at: Point, wait = 0) => {
    if (play.firsts[id] !== undefined) return
    play.firsts[id] = minute()
    dirty = true
    const very = Object.keys(play.firsts).length === 1,
      last = telling[telling.length - 1]
    // (The friendship has a celebration to go to, and never waits.)
    if (id === 'first-friend' || (!wait && !last && hush <= 0)) hooks.first(id, at, very)
    else telling.push({ id, at, very, left: Math.max(wait, hush, last ? last.left + (last.very ? QUESTION : 0.8) : 0) })
  }
  /**
   * First times whose sketches wait, so that the child sees the thing itself before anything is said about it. What comes
   * after them waits its turn.
   */
  /** Seconds left of the first question floating over the world: nothing else is told under it. */
  let hush = 0
  const telling: { id: FirstId; at: Point; very: boolean; left: number }[] = []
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

  /** A clock lets its seeds go. */
  function puff(c: Clock, by: Seed['by'], env: PlayEnv, count = HEAD_SEEDS) {
    // GAME RULE: a head the wind has bared grows back in half the time of one blown bare by hand, so that a windy
    // day does not leave the meadow with nothing to pick.
    play.blown[c.key] = by === 'gust' ? gustStamp(minute()) : minute()
    dirty = true
    // Seeds the wind has already pulled off this head are not there to fly again.
    count = Math.min(count, HEAD_SEEDS - bitsOf(goneFrom(c.key)))
    shed.delete(c.key)
    const loose = release({ x: c.x, y: c.y }, STALK, count, by, rand)
    // They do not all go at once: the last ones are still on the stalk when the first are away (see `drawTuft`).
    for (const s of loose) s.age = -rand() * SCATTER
    fly(env, loose)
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
    if (c.patch) shaken.set(c.patch, env.wall)
    if (by === 'hero') {
      sproutsLeft = 3
      first('first-puff', c, 1.6)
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
    if (c.patch) shaken.set(c.patch, env.wall)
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
  /** Where the clock is while it is blown: held out before the lips. Seen from behind or in front it is to one side. */
  const lips = (env: PlayEnv): Point => ({
    x: env.hero.x + (env.facing === 'left' ? -LIPS_OUT : env.facing === 'right' ? LIPS_OUT : 10),
    y: env.hero.y + (env.facing === 'down' ? 2 : 0),
  })

  function pick(c: Clock, env: PlayEnv) {
    if (held || headNow(c, minute(), air(env)) !== 'clock') return
    // The head stays on its stalk in the save until it is blown: a page closed with a clock in hand loses nothing.
    heldKey = c.key
    held = true
    heldAge = 0
    play.held = c.key
    letAllGo()
    steered = false
    env.turn(c)
    // The stalk snaps, and the plant shakes.
    dust(c.x, c.y, 3)
    if (c.patch) shaken.set(c.patch, env.wall)
    hooks.persist()
    hooks.sound('pick')
  }
  /** When a head was last blown from the hand, on the world's own clock. */
  let blownAt = -Infinity
  function blow(env: PlayEnv) {
    if (!held) return
    held = false
    blownAt = env.wall
    // Seeds the wind had already pulled off this head are not there to fly.
    const count = HELD_SEEDS - (heldKey ? bitsOf(goneFrom(heldKey)) : 0)
    if (heldKey) {
      play.blown[heldKey] = minute()
      shed.delete(heldKey)
    }
    heldKey = undefined
    delete play.held
    dirty = true
    // Left to themselves, people blow a clock with the wind at their back. A child who has walked with it chooses.
    const d = downwind(env.sky.weather.windFrom)
    if (!steered && Math.abs(d.x) > 0.35) env.turn({ x: env.hero.x + Math.sign(d.x) * 20, y: env.hero.y })
    // The clock comes to the lips, and the seeds let go one after another while the breath lasts.
    const from = lips(env),
      going = lettingTimes(count, rand),
      // Steps that share no factor with the count, so each seed gets a moment and a place of its own.
      skip = count % 5 ? 5 : 3,
      side = count % 7 ? 7 : 4,
      loose = release(from, HAND, count, 'hero', rand)
    breath = {
      at: { x: env.hero.x, y: env.hero.y },
      dir: mouthWay(env.facing),
      t: 0,
      face: env.facing,
      stalk: true,
      on: loose.map((s, i) => {
        // Round the button, a little ball of them, in no order.
        const turn = i * 2.4,
          out = i ? 1.5 + 2.4 * Math.sqrt(i / count) : 0
        s.age = -going[(i * skip) % count]
        // Some sit on the near side of the ball and some on the far side: it is round.
        return { s, dx: Math.cos(turn) * out, dy: ((i * side) % count) / count * 6 - 3, dh: AT_LIPS - HAND + Math.sin(turn) * out }
      }),
    }
    holdHead(env)
    fly(env, loose)
    logRelease(env, from, HAND / AIR, 'hero', count)
    hooks.sound('puff', 1)
    sproutsLeft = 3
    first('first-puff', from, 2.4)
    farFrom = { x: from.x, y: from.y }
  }
  /** Keeps the seeds that have not let go yet on the head in the hand, wherever the hero walks. */
  function holdHead(env: PlayEnv) {
    if (!breath) return
    const at = lips(env)
    breath.at = { x: env.hero.x, y: at.y }
    if (env.moving && env.facing !== breath.face) {
      breath.face = env.facing
      breath.dir = mouthWay(env.facing)
    }
    for (const { s, dx, dy, dh } of breath.on)
      if (s.age < 0) {
        s.x = s.ox = at.x + dx
        s.y = s.oy = at.y + dy
        s.h = HAND + dh
      }
  }
  /** The hand is wanted for something else: whatever is still on the old head goes now. */
  function letAllGo() {
    if (!breath) return
    for (const { s } of breath.on) if (s.age < 0) s.age = 0
    breath.on.length = 0
    breath.stalk = false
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
      shy.state = 'hide'
      shy.hop = 0
      shy.emote = undefined
      if (inView(env, shy) && rand() < dt * 0.5)
        mote('zed', shy.x + 5, shy.y, { h: 12, vh: 7, vx: 3, life: 1.6, c: '#dfe8ff' })
      return
    }
    const before = shy.state
    const events = stepShy(shy, dt, {
      hero: env.hero,
      moving: env.moving,
      seeds,
      open: env.clear,
      free: env.open,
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
    // It is curious about the player. Left far behind, it turns up again at the edge of sight and ducks into
    // the grass there: it has been following.
    if (shy.state === 'hide' && distance(shy, env.hero) > FOLLOW + 30 && !inView(env, shy, 60)) {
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
        run = from
          ? (c: Clock) => {
              const n = Math.ceil(distance(from, c) / 8)
              for (let i = 1; i <= n; i++)
                if (!env.open(from.x + ((c.x - from.x) * i) / n, from.y + ((c.y - from.y) * i) / n)) return false
              return true
            }
          : undefined
      near = held
        ? undefined
        : ((run && (ripeNear(env, env.hero, 150, 30, run) ?? ripeNear(env, env.hero, 150, 0, run))) ??
          ripeNear(env, env.hero, 150, 30) ??
          ripeNear(env, env.hero, 150))
    }
    return near && !held ? near : undefined
  }
  /** Brings a kin left behind to a new tuft near the hero, running in from beyond the edge of the view. */
  function tagAlong(k: Shy, env: PlayEnv) {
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
      Object.assign(k, { x: p.x, y: p.y, home: den, to: { ...den }, state: 'home', t: 0 })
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
    const c = ripeNear(env, k, BRUSH)
    if (c) puff(c, 'kin', env, 6)
  }
  /**
   * The Spriglet knows the game. The moment the hero has a clock in hand it bounds off downwind, to where the
   * seeds will come over, and waits there looking back. It is showing which way the wind blows, without a word.
   */
  function tendScout(dt: number, env: PlayEnv) {
    const from = hand(env),
      w = env.fields.wind(env.hero.x, env.hero.y, Z_REF),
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
    scout ??= { x: env.partner.x, y: env.partner.y, hop: 0, face: 1, t: 0, look: 0 }
    scout.t += dt
    if (!to || distance(scout, to) < 5) {
      // Waiting: it faces the hero and bounces on the spot now and then.
      scout.face = env.hero.x >= scout.x ? 1 : -1
      scout.hop = (scout.t % 2.4 < 0.5 ? Math.abs(Math.sin((scout.t % 2.4) * Math.PI * 4)) : 0) * 4
      if ((scout.look -= dt) <= 0) {
        scout.look = 3.6
        scout.emote = { kind: 'seed', left: 1.5 }
      }
    } else {
      const d = distance(scout, to),
        stride = Math.min(d, 142 * dt)
      scout.face = to.x >= scout.x ? 1 : -1
      scout.x += ((to.x - scout.x) / d) * stride
      scout.y += ((to.y - scout.y) / d) * stride
      scout.hop = Math.abs(Math.sin(scout.t * 9)) * 4
    }
    if (scout.emote && (scout.emote.left -= dt) <= 0) scout.emote = undefined
  }
  /** The seeds the Spriglet has let go of, kept while it is back at the hero's side. */
  let past: Pick<Shy, 'letGo' | 'tired'> = {}
  /** Once it has joined, the Spriglet still cannot let a seed go by. */
  function tendPal(dt: number, env: PlayEnv) {
    if (!pal && past.tired) past.tired = Math.max(0, past.tired - dt)
    // It is one kin: while it bounces and runs its round (cheer.ts) it is not off after seeds as well. And one that is
    // ready to change stays by the hero's side, glowing, and lets the seeds go by.
    if (cheering || env.lead !== 'pip' || env.hold || awaitingEvolution(g)?.id === 'pip') {
      pal = scout = undefined
      return
    }
    if (!pal) {
      const at = scout ?? env.partner
      if (seeds.some((s) => s.age >= 0 && distance(s, at) < 150 && !leftAlone(past, s))) {
        pal = { ...freshShy(at, 0.99), ...past, state: 'sit', home: { x: env.hero.x, y: env.hero.y } }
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
    ) {
      past = { letGo: pal.letGo, tired: pal.tired }
      pal = undefined
    }
  }

  /**
   * A stroke for the player's own kin. It is always welcome and never opens a page (its page is behind its name on the
   * screen). True when there was a kin to stroke.
   */
  function pat(env: PlayEnv): boolean {
    if (!env.lead || env.hold) return false
    const busy = pal ?? scout
    glad = stroke(glad, cheering ?? busy ?? env.partner, env.hero)
    if (busy) {
      // It is off after seeds: it shows it has felt it, and plays on.
      glad.coming = false
      busy.emote = { kind: 'heart', left: 1.4 }
    }
    hooks.sound(glad.n === 1 ? 'purr' : 'chirp')
    return true
  }
  function tendGlad(dt: number, env: PlayEnv) {
    if (!glad) return
    if (!env.lead) return void (glad = undefined)
    if (glad.t >= MORE) return void (glad = undefined)
    const busy = cheering ?? pal ?? scout
    if (busy) {
      glad.t += dt
      glad.coming = false
      // Its gladness goes along, so that it stands where the run leaves it and not where it was stroked.
      glad.x = busy.x
      glad.y = busy.y
      return
    }
    const before = glad.t,
      came = glad.coming
    stepGlad(glad, dt, env.hero, env.open, env.reduced)
    if (glad.coming || env.reduced) return
    // As it leaves the ground it scatters a little of what it is made of: leaves, sparks, drops, dust.
    if ((before === 0 || came) && glad.t > 0 && glad.t < 0.1) {
      const [kind, a, b] = GLADNESS[env.lead]
      for (let i = 0; i < 4 + 2 * Math.min(glad.n, 4); i++)
        mote(kind, glad.x + (rand() - 0.5) * 26, glad.y + 1, {
          h: 8 + rand() * 20,
          vx: (rand() - 0.5) * 30,
          vh: kind === 'drip' ? -16 : kind === 'leaf' ? -6 : 10 + rand() * 12,
          life: 0.6 + rand() * 0.7,
          c: i % 2 ? a : b,
        })
    }
  }

  // ---------- one step, and one frame ----------

  /** Where each kin was one step ago, to draw it between two steps. */
  const was = new WeakMap<object, { x: number; y: number; hop: number }>()
  const between = (k: { x: number; y: number; hop: number }, env: PlayEnv) => {
    const p = was.get(k),
      u = env.late / STEP
    if (!p || Math.hypot(p.x - k.x, p.y - k.y) > 20) return k
    return { x: k.x + (p.x - k.x) * u, y: k.y + (p.y - k.y) * u, hop: k.hop + (p.hop - k.hop) * u }
  }

  /** How many wind streaks the air wants now: across the view, and close to the hero. */
  const streakWant = (env: PlayEnv) => ({
    want: clamp(Math.round(env.sky.weather.windSpeed * 1.15), 1, 12),
    wantNear: clamp(Math.round(env.sky.weather.windSpeed * 0.8), 2, 6),
  })

  /**
   * Once a drawn frame, on real time: only what belongs to the frame and not to the physics. The music hears the
   * gust, the music's fresh notes are seen, and the save is written now and then.
   */
  function update(real: number, env: PlayEnv) {
    env0 = env
    hooks.heard?.({
      gust: Math.max(
        0,
        Math.min(1, (gustShare(env, env.hero.x, env.hero.y) - 0.55) / 0.9),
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
            h: 0,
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
    for (const k of [shy, pal, scout, cheering, glad]) if (k) was.set(k, { x: k.x, y: k.y, hop: k.hop })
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
    if (env.moving && heldAge > 0.15) steered = true
    hush = Math.max(0, hush - dt)
    for (const w of telling) w.left -= dt
    if (telling.length && telling[0].left <= 0) {
      const { id, at, very } = telling.shift()!,
        // The puff's own lifts off from among the child's seeds, wherever they have got to.
        mine = id === 'first-puff' ? seeds.filter((s) => s.by === 'hero' && s.age > 0 && inView(env, s, -20)) : []
      if (very) hush = QUESTION
      hooks.first(id, mine.length ? { x: mean(mine, (s) => s.x), y: mean(mine, (s) => s.y - s.h) } : at, very)
    }
    if (breath) {
      breath.t += dt
      holdHead(env)
      if (breath.t > BREATH_ALL) breath = undefined
    }
    stillAge = env.moving ? 0 : stillAge + dt
    if (!env.hold) {
      // Brushing through a ripe clock sets its seeds off; a clock shut for the wet only drips.
      if (env.moving && !held) {
        each(env, (c) => {
          if (Math.abs(c.x - env.hero.x) > BRUSH || Math.abs(c.y - env.hero.y) > BRUSH) return
          const head = headNow(c, t, a)
          if (head === 'clock') puff(c, 'hero', env)
          else if (head === 'damp' && (shaken.get('damp:' + c.key) ?? -9) < env.wall - 3) {
            shaken.set('damp:' + c.key, env.wall)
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
      else if ((quietAge += dt) > QUIET || (shy?.trust ?? play.trust ?? 0) >= BOLD) opened = true
      pointed = undefined
      tendShy(dt, env)
      tendPal(dt, env)
      if (cheering && (!env.lead || !stepCheer(cheering, dt, env.hero, env.open))) cheering = undefined
      tendGlad(dt, env)
    } else {
      pal = scout = pointed = cheering = undefined
      glad = undefined
      // A clock the kin was carrying goes back where it was.
      carried = undefined
    }

    // Seeds fly on, and come down.
    // A seed that climbed out of the meadow, or stayed up too long to follow, did not land: it left.
    const down = stepSeeds(seeds, dt, seedAir(env), (s) => leftFact(env, s))
    for (const s of seeds) {
      // What the breath itself pushed up is not rising air: a flight is measured from where the breath leaves it.
      if (breath && s.by === 'hero') {
        s.lo = s.h
        s.up = 0
      }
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
      // The child has come to see what the night did.
      if (!env.hold) {
        const grew = overnight()
        if (grew && distance(grew.at, env.hero) < 40) {
          noteOvernight(undefined)
          hooks.sound('sprout')
          for (let i = 0; i < 7; i++)
            mote('glint', grew.at.x + (rand() - 0.5) * 18, grew.at.y - 2 - rand() * 10, { life: 0.5 + rand() * 0.6, vh: 7, c: i % 2 ? '#fffbe0' : '#c9f7a8' })
        }
        if (play.firsts['first-bloom'] === undefined) {
          const bloom = sown.find((c) => distance(c, env.hero) < 40 && headNow(c, t, a) === 'flower')
          if (bloom) first('first-bloom', bloom)
        }
      }
    }

    // Pebbles and the rings they leave. A seed boat close to a splash is pushed off by it.
    const thrown = pebbles.step(dt, env.fields, env.log)
    for (const p of thrown.wet) {
      if (inView(env, p)) hooks.sound('plop')
      if (!env.reduced)
        for (let i = 0; i < 6; i++) mote('drip', p.x + (i - 2.5) * 1.4, p.y, { h: 2, vx: (i - 2.5) * 9, vh: 52 - Math.abs(i - 2.5) * 9, life: 0.7, c: '#e9fbff' })
      for (const f of floaters) {
        const d = distance(f, p)
        if (d > 20 || d < 0.01) continue
        f.vx = (f.vx ?? 0) + ((f.x - p.x) / d) * SHOVE
        f.vy = (f.vy ?? 0) + ((f.y - p.y) / d) * SHOVE
      }
    }
    for (const p of thrown.dry) if (inView(env, p)) hooks.sound('tok')
    // Small things that fall, puff and fade.
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i]
      m.age += dt
      if (m.age < 0) continue
      if (m.age >= m.life) {
        motes.splice(i, 1)
        continue
      }
      if (m.kind === 'spore') {
        // Finer than a seed, so it goes with the air at once and hardly sinks: the breath first, then the wind.
        const w = seedAir(env).wind(m.x, m.y, Math.max(0.6, m.h / AIR))
        m.vx += (w.x * DRIFT + Math.sin(m.age * 2.1 + m.n * 1.9) * 5 - m.vx) * Math.min(1, dt * 8)
        m.vy += (w.y * DRIFT + Math.cos(m.age * 1.7 + m.n * 2.7) * 4 - m.vy) * Math.min(1, dt * 8)
      } else if (m.kind === 'grain') m.vh -= 90 * dt
      if (m.kind === 'leaf') {
        const w = env.fields.wind(m.x, m.y, m.h / AIR)
        m.vx += (w.x * DRIFT * 0.6 + Math.sin(m.age * 6 + m.n) * 14 - m.vx) * Math.min(1, dt * 3)
        m.vy += (w.y * DRIFT * 0.6 - m.vy) * Math.min(1, dt * 3)
        if (m.h <= 0) m.vx = m.vy = 0
      }
      m.x += m.vx * dt
      m.y += m.vy * dt
      if (m.kind === 'drip') m.vh -= 150 * dt
      m.h = Math.max(0, m.h + m.vh * dt)
      if (m.kind === 'dust' || m.kind === 'fluff') {
        m.vx *= 1 - Math.min(1, dt * 3)
        m.vy *= 1 - Math.min(1, dt * 3)
      }
    }
    // Streaks in the air show the wind: more of them the harder it blows. They ride the very wind the seeds ride, at
    // the height seeds fly at, so what is seen going by and what the seeds do are the same air: slow behind a tree,
    // quick inside a gust front, lifting a little over sun-warmed rock. A few drift close to the hero, so the wind can
    // be read where the player stands.
    if (!env.reduced) {
      const { want, wantNear } = streakWant(env)
      let nearNow = 0,
        gustNow = 0
      for (const s of streaks) {
        if (s.near) nearNow++
        if (s.gust) gustNow++
      }
      // A gust front brings its own, so it is seen crossing the grass before it reaches the heads and empties them.
      for (const f of env.fields.fronts ?? []) {
        const c = frontAt(f, env.sky.weather, env.sim)
        if (gustNow >= 10 || rand() >= dt * 9 || !inView(env, c, f.r)) continue
        gustNow++
        streaks.push({
          x: c.x + (rand() - 0.5) * f.r * 1.2,
          y: c.y + (rand() - 0.5) * f.r * 1.2,
          age: 0,
          life: 0.8 + rand() * 0.8,
          trail: [],
          h: 0,
          gust: true,
          id: streakId++,
        })
      }
      if (streaks.length - nearNow - gustNow < want && rand() < dt * want * 0.9)
        streaks.push({
          x: env.cam.x + rand() * env.w,
          y: env.cam.y + rand() * env.h,
          age: 0,
          life: 1.4 + rand() * 1.2,
          trail: [],
          h: 0,
          id: streakId++,
        })
      if (nearNow < wantNear && rand() < dt * wantNear * 1.4)
        streaks.push({
          x: env.hero.x + (rand() - 0.5) * 170,
          y: env.hero.y - 14 + (rand() - 0.4) * 80,
          age: 0,
          life: 1.8 + rand() * 1.4,
          trail: [],
          h: 0,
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
        const z = STREAK_Z + s.h / AIR,
          w = env.fields.wind(s.x, s.y, z)
        s.trail.push({ x: s.x, y: s.y - s.h })
        if (s.trail.length > (s.near ? 16 : 12)) s.trail.shift()
        s.x += w.x * DRIFT * dt
        s.y += w.y * DRIFT * dt + Math.sin(s.age * 5 + i) * 3 * dt
        s.h += env.fields.rise(s.x, s.y, z) * AIR * dt
      }
    } else streaks.length = 0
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
        mask = goneFrom(c.key),
        going = headShed(c.key, mask, Math.hypot(w.x, w.y), env.sky.weather.windSpeed)
      if (going.length === 0) continue
      let now = mask
      for (const k of going) now |= 1 << k
      const gone = bitsOf(now)
      shed.set(c.key, { mask: now, t })
      if (gone >= HEAD_BARE_AT) {
        // Picture rule: a head this thin no longer reads as one at this size, so the last few seeds go together.
        shed.set(c.key, { mask, t })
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
        open: openWind(env, c, STALK_Z),
        count: gone >= HEAD_BARE_AT ? HEAD_SEEDS - bitsOf(mask) : going.length,
      })
    }
  }

  /**
   * GAME RULE, not physics (pacing: the opening is a quiet start, then the helped gust, then the kin's leap). In a
   * new game, while the shy kin is awake and has caught nothing yet, the heads keep every seed until the opening
   * gust has set off. Without this the loosest seeds of the heads round the den let go in the first second, and
   * the kin has leapt before the gust comes. It never lasts: it ends by itself after `QUIET` seconds, and a kin that
   * already trusts the child (a game loaded again) is long past its opening. The wind must not stay switched off.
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

  /** Whether there is anything for a hand to do with a specimen: shake, knock, brush or dip. If not, it is looked at. */
  const touches = (s: Specimen) => !!answerOf(s)
  /** The water nearest the hero's hand, if any is close by. */
  function waterBy(env: PlayEnv): Point | undefined {
    for (let r = 6; r <= 34; r += 2)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2,
          p = { x: env.hero.x + Math.cos(a) * r, y: env.hero.y + Math.sin(a) * r }
        // A little way out from the edge, so the rings have water to open on.
        if (groundAt(env, p.x, p.y) === 'water')
          return { x: p.x + Math.cos(a) * 5, y: p.y + Math.sin(a) * 5 }
      }
    return undefined
  }
  /** The hero reached a specimen and touched it: it answers, before any closer look. */
  /** The hero puts a hand to a specimen. False when it is not a thing to shake, knock, brush or dip into. */
  function touch(s: Specimen, env: PlayEnv): boolean {
    const answer = answerOf(s)
    if (!answer || env.hold) return false
    if (answer === 'ring' || answer === 'thud' || answer === 'wood' || answer === 'roll') knocked.set(s.id, env.wall)
    else shaken.set(s.id, env.wall)
    env.turn({ x: s.x, y: s.y + (s.block?.dy ?? 0) })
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
    } else if (answer === 'ring' || answer === 'thud' || answer === 'wood') knock(s, answer, env)
    else if (answer === 'spores') dustOff(s, env)
    else if (answer === 'roll') {
      hooks.sound('tok', WOOD)
      const p = edgeOf(s, env)
      dust(p.x, p.y + 2, 4)
      scurry(s, 4)
      first('first-log', s, 1.1)
    } else if (s.kind === 'water') {
      const at = waterBy(env)
      if (at) pebbles.dip(at)
      hooks.sound('plop')
    }
    return true
  }
  /** Where the hero's hand meets a solid thing: its edge on the hero's side. */
  function edgeOf(s: Specimen, env: PlayEnv): Point {
    const b = s.block ?? { rx: 6, ry: 3, dy: 0 },
      cx = s.x,
      cy = s.y + b.dy
    return { x: clamp(env.hero.x, cx - b.rx, cx + b.rx), y: clamp(env.hero.y, cy - b.ry, cy + b.ry) + 1 }
  }
  /** Small things that live in the dark under a stone or a log come out at its foot, in the open, and run. */
  function scurry(s: Specimen, n: number) {
    const b = s.block ?? { rx: 8, ry: 3, dy: 0 },
      foot = s.y + b.dy + b.ry + 2
    for (let i = 0; i < n; i++) {
      const side = n === 1 ? (rand() < 0.5 ? -1 : 1) : i % 2 ? 1 : -1
      mote('bug', s.x + side * b.rx * (0.3 + rand() * 0.5), foot, {
        vx: side * (15 + rand() * 16),
        vy: 3 + rand() * 7,
        life: 1.5 + rand() * 0.8,
        c: s.taxon === 'deadlog' ? '#565a66' : '#3a2a2c',
      })
    }
  }
  /** A knock on something hard. It rings, or it thuds and sheds a few grains, or it is wood. */
  function knock(s: Specimen, how: 'ring' | 'thud' | 'wood', env: PlayEnv) {
    const p = edgeOf(s, env)
    hooks.sound('tok', how === 'ring' ? RING : how === 'wood' ? WOOD : THUD)
    dust(p.x, p.y, 4)
    if (how === 'ring') for (let i = 0; i < 2; i++) mote('arc', p.x, p.y, { h: 12, life: 0.36 + i * 0.2, c: '#fffbe0' })
    if (how === 'thud')
      for (let i = 0; i < 6; i++)
        mote('grain', p.x + (rand() - 0.5) * 10, p.y + 1 + rand() * 2, {
          h: 9 + rand() * 7,
          vx: (rand() - 0.5) * 9,
          vh: 6 + rand() * 8,
          life: 0.9 + rand() * 0.3,
          c: GRAIN[s.taxon] ?? '#d9c39a',
        })
    if (s.taxon === 'bridge')
      for (let i = 0; i < 3; i++) mote('ring', env.hero.x + (i - 1) * 16, env.hero.y + 22 + rand() * 4, { life: 0.5 + i * 0.2, c: '#e9fbff' })
    if (s.kind === 'rock' && rand() < 0.6) scurry(s, 1)
    if (how === 'wood' || !g.audio) return
    // Two stones that did not sound the same: a question worth keeping. Only for a child who can hear them.
    const sound = how === 'ring' ? 'rang' : 'thud'
    play.tally[sound] = (play.tally[sound] ?? 0) + 1
    dirty = true
    if (heardBoth(play.tally)) first('first-knock', s, 0.7)
  }
  /** Blown on (never touched: one of them is poisonous), a mushroom lets go a dust so fine that it hangs in the air. */
  function dustOff(s: Specimen, env: PlayEnv) {
    if (env.sky.weather.rain > 0) {
      for (let i = 0; i < 3; i++) mote('drip', s.x + (rand() - 0.5) * 10, s.y, { h: 8, vh: -18, life: 0.5, c: '#bfe6ff' })
      hooks.sound('tok')
      return
    }
    const way = { x: s.x - env.hero.x, y: s.y - env.hero.y },
      d = Math.hypot(way.x, way.y) || 1
    letAllGo()
    breath = {
      at: { ...env.hero },
      dir: { x: way.x / d, y: way.y / d },
      t: 0,
      face: env.facing,
      stalk: false,
      on: [],
    }
    hooks.sound('puff', 1)
    const low = s.taxon === 'bracket' ? 12 : 5
    for (let i = 0; i < 26; i++)
      mote('spore', s.x + (rand() - 0.5) * 14, s.y + rand() * 3, {
        h: low + rand() * 3,
        vh: -0.4 - rand() * 0.8,
        // They come away through the breath, a few at a time.
        age: -rand() * 0.7,
        life: 2.6 + rand() * 1.4,
        c: i % 4 ? '#fffdf2' : '#f1e7cf',
      })
    first('first-spores', s, 2)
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
    // A second press while the hero is still blowing means nothing else than the breath.
    return !!breath && breath.t < 0.8
  }
  const onHeld = (p: Point, env: PlayEnv) => held && distance(p, { x: env.hero.x, y: env.hero.y - 18 }) < 26
  const onShy = (p: Point) => !!shy && distance(p, { x: shy.x, y: shy.y - 10 }) < 18
  /**
   * The ripe clock a tap means. A finger may miss by more than a mouse, but a tap on the picture of something else
   * means that, unless it is as near to the clock as a mouse would have to be.
   */
  function clockUnder(p: Point, env: PlayEnv, on?: string) {
    const c = ripeNear(env, { x: p.x, y: p.y + 6 }, Math.max(TAP, env.finger ?? 0))
    return c && on && on !== c.patch && distance(c, { x: p.x, y: p.y + 6 }) > TAP ? undefined : c
  }
  /** The way to a clock, to pick it. It stops a step short, so the hero picks it and does not walk through it. */
  /** Beside the clock and in front of its patch, where the child can see the hero pick it. */
  const placeToPick = (c: Clock, env: PlayEnv) =>
    pickSpot(env.hero, c, env.cover, PICK, c.patch ? plants.find((s) => s.id === c.patch)?.y : undefined)
  function walkToPick(c: Clock, env: PlayEnv): PlayWalk {
    return {
      walk: placeToPick(c, env),
      reach: 4,
      then: () => env0 && pick(c, env0),
      at: { x: c.x, y: c.y },
      key: c.key,
    }
  }
  /** E with nothing in reach. `at` is what the hero or the companion points out: it stirs, or only the grass does. */
  let beckons = 0
  function beckon(env: PlayEnv, at?: Point) {
    beckons++
    if (!at) {
      dust(env.hero.x, env.hero.y + 1, 5)
      hooks.sound('rustle')
      return
    }
    const c = ripeNear(env, at, 1)
    if (c) {
      // It nods, so the eye goes to it.
      shaken.set(c.patch ?? c.key, env.wall)
      if (!env.reduced) mote('glint', c.x, c.y, { h: STALK + 2, life: 0.7, c: '#fffbe0' })
    }
    hooks.sound(env.lead ? 'chirp' : 'tok')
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
    /** The specimen whose picture the tap is on, if any. */
    on?: string,
  ): boolean | PlayWalk {
    if (env.hold) return false
    if (onHeld(p, env)) {
      blow(env)
      return true
    }
    if (onShy(p)) {
      if (pet(shy!) === 'purr') {
        hooks.sound('purr')
        return true
      }
      return false
    }
    if (!held) {
      const c = clockUnder(p, env, on)
      // Whatever else the tap lands nearer to is what it means.
      if (c && distance(c, { x: p.x, y: p.y + 6 }) < beat) {
        // Beside it and in front of its patch, where the child can see the hero do it, and never through it.
        const at = placeToPick(c, env),
          hidden = env.cover(env.hero.x, env.hero.y)
        // In reach already: a step round only if the hero would hardly be seen from here.
        if (distance(c, env.hero) < PICK && (hidden < 2 || env.cover(at.x, at.y) >= hidden)) {
          pick(c, env)
          return true
        }
        return walkToPick(c, env)
      }
    }
    return false
  }

  // ---------- drawing ----------

  /**
   * How far the top of a plant or a crown leans now, in pixels, for the world to shear its picture by. It follows
   * the gust passing over that spot, with a quick wobble on top if something has just shaken it.
   */
  function lean(env: PlayEnv, x: number, y: number, id: string | undefined, limber: number, key?: string): number {
    if (env.reduced) return 0
    // The wind is read a step upwind, so that a tree does not stand in its own shelter.
    const w = env.sky.weather,
      d = downwind(w.windFrom),
      g1 = gustShare(env, x - d.x * 2, y - d.y * 2)
    // A wind along the screen leans things over; one toward or away from the viewer only makes them nod.
    let bend =
      (d.x * Math.max(0, g1 - 0.55) * w.windSpeed * 0.42 + Math.sin(env.sim * 2.1 + x * 0.05) * Math.max(0, g1 - 0.6) * 0.7 * clamp(w.windSpeed / 4, 0, 1)) *
      limber
    id = id && shaken.has(id) ? id : key
    const at = id ? shaken.get(id) : undefined
    if (at !== undefined) {
      const age = env.wall - at
      if (age < 1.4) bend += Math.sin(age * 16) * 2.6 * Math.exp(-age * 3)
      else shaken.delete(id!)
    }
    return clamp(bend, -3, 3)
  }

  function kinThing(k: Shy, env: PlayEnv): PlayThing {
    const art = creature('pip'),
      scale = creatureScale('pip'),
      w = Math.round(art.width * scale),
      h = Math.round(art.height * scale)
    const at = between(k, env)
    const hidden = k.state === 'hide',
      peeking = k.state === 'peek'
    // In the long grass only its ears show; when it peeks it rises to its eyes.
    const sunk = hidden
      ? 0.56
      : peeking
        ? 0.3 * (1 - Math.sin(Math.min(1, k.t / 1.7) * Math.PI) * 0.9) + 0.06
        : 0
    return {
      x: at.x,
      y: at.y,
      art: sunk ? undefined : art,
      scale,
      // The kin's picture looks to the left.
      flip: k.face > 0,
      lift: at.hop,
      paint: (ctx) => {
        const x = Math.round(at.x),
          y = Math.round(at.y)
        // Each note it sings is seen: its ears twitch in the grass, or it lifts a little (src/stir).
        const sung = stir.voice('pip')
        const tw = env.reduced ? 0 : hidden ? Math.sin(env.wall * 5 + k.x) * 0.6 + sung * 1.6 : 0
        ctx.save()
        ctx.translate(x, y - Math.round(at.hop) - (sunk ? 0 : Math.round(2.4 * sung)))
        if (k.face > 0) ctx.scale(-1, 1)
        // Squash on landing, stretch in the air.
        const air = clamp(at.hop / 15, 0, 1),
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
          head === 'seed' || head === 'seedling' || head === 'none' ? 0 : lean(env, c.x, c.y, c.patch, 1.3, c.key)
      const gone = head === 'clock' ? bitsOf(goneFrom(c.key)) : 0,
        art = plantArt(head, bend, tall, winter, gone)
      if (((pointed && c.key === pointed.key) || c.key === lit) && head === 'clock') {
        const steady = c.key === lit
        const glow = glowOutline(art, `${head}:${Math.max(-2, Math.min(2, Math.round(bend)))}:${tall}:${winter}:${gone}`)
        out.push({
          x: c.x,
          y: c.y + 0.4,
          paint: (ctx) => {
            ctx.globalAlpha = steady ? 0.95 : env.reduced ? 0.8 : 0.55 + 0.4 * Math.sin(env.wall * 3.2)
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
    // The picture falls `late` seconds before the last step, so what flies is drawn that far back along its way.
    const late = env.late,
      u = late / STEP
    pebbles.draw(ctx, late)
    for (const s of streaks) {
      const k = Math.sin((s.age / s.life) * Math.PI),
        tip = { x: s.x, y: s.y - s.h }
      for (let i = 0; i < s.trail.length; i++) {
        // Each point of the ribbon is one step behind the next.
        const p = s.trail[i],
          q = s.trail[i + 1] ?? tip
        ctx.globalAlpha = (s.near || s.gust ? 0.5 : 0.34) * k * ((i + 1) / s.trail.length)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(Math.round(q.x + (p.x - q.x) * u), Math.round(q.y + (p.y - q.y) * u), 2, 1)
      }
      if (s.near) {
        // A mote riding at the head of the ribbon.
        const p = s.trail[s.trail.length - 1] ?? tip
        ctx.globalAlpha = 0.7 * k
        ctx.fillRect(Math.round(tip.x + (p.x - tip.x) * u), Math.round(tip.y + (p.y - tip.y) * u) - 1, 2, 2)
      }
    }
    ctx.globalAlpha = 1
    for (const m of motes) {
      if (m.age < 0) continue
      const k = 1 - m.age / m.life,
        x = Math.round(m.x - m.vx * late),
        y = Math.round(m.y - m.vy * late - Math.max(0, m.h - m.vh * late))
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
      } else if (m.kind === 'spore') {
        ctx.globalAlpha = 0.85 * Math.min(1, k * 2.5)
        ctx.fillStyle = m.c
        ctx.fillRect(x, y, m.n % 3 ? 1 : 2, 1)
      } else if (m.kind === 'grain') {
        ctx.globalAlpha = Math.min(1, k * 5)
        ctx.fillStyle = m.c
        ctx.fillRect(x, y, 2, m.n % 2 ? 1 : 2)
      } else if (m.kind === 'arc') {
        // A ring of sound going out from the knock: two short curved strokes either side.
        const r = 3 + (1 - k) * 9
        ctx.globalAlpha = 0.85 * k
        ctx.fillStyle = m.c
        for (const side of [-1, 1]) {
          ctx.fillRect(Math.round(m.x + side * r), y - 2, 1, 5)
          ctx.fillRect(Math.round(m.x + side * (r - 1)), y - 4, 1, 2)
          ctx.fillRect(Math.round(m.x + side * (r - 1)), y + 3, 1, 2)
        }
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
      drawSeed(ctx, f.x - (f.vx ?? 0) * late, f.y - (f.vy ?? 0) * late + bob * 0.5, 1, 0, fade)
    }
    const onHand = breath && new Set(breath.on.map((o) => o.s))
    for (const s of seeds) {
      if (s.age < 0) {
        // It has not let go yet: a tuft still on its stalk (one in the hand is drawn with the hand).
        if (!onHand?.has(s)) drawTuft(ctx, s.x, s.y - s.h)
        continue
      }
      const show = Math.min(1, s.age * 5 + 0.3),
        x = s.x - s.vx * late,
        y = s.y - s.vy * late,
        h = Math.max(0, s.h - (s.vh ?? 0) * late)
      // A faint streak behind each one, so the eye reads which way they are all going.
      ctx.fillStyle = '#ffffff'
      for (let k = 1; k <= 3; k++) {
        ctx.globalAlpha = show * (0.34 - k * 0.09)
        ctx.fillRect(Math.round(x - s.vx * 0.045 * k), Math.round(y - h - 3 - s.vy * 0.045 * k), 1, 1)
      }
      drawSeed(ctx, x, y, h, s.vx / 40, show)
      // A seed turning in the air catches the light on a note (src/stir).
      const lit = stir.glow('dew', Math.round(s.n * 7919) + 17, 0.8)
      if (lit > 0.3) {
        ctx.globalAlpha = Math.min(1, lit * 1.2)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(Math.round(x) - 1, Math.round(y - h) - 4, 2, 2)
      }
    }
  }

  /** The hero blowing: the clock comes to the lips, breath goes out, the seeds leave it one by one, and the bare stalk is let fall. */
  function blowing(ctx: Ctx, env: PlayEnv, b: NonNullable<typeof breath>) {
    const to = lips(env),
      from = hand(env),
      up = env.reduced ? 1 : clamp(b.t / BREATH_IN, 0, 1),
      left = BREATH_ALL - b.t,
      falling = clamp(1 - left / 0.32, 0, 1),
      // The breath pushes the light head away from the lips a little, and it springs back.
      kick = env.reduced || b.t < BREATH_IN ? 0 : 2 * Math.exp(-(b.t - BREATH_IN) * 7),
      x = from.x + (to.x - from.x) * up + b.dir.x * kick,
      y = to.y - (RAISED + (AT_LIPS - RAISED) * up) + b.dir.y * kick * 0.5 + falling * falling * 16
    if (b.stalk) {
      ctx.globalAlpha = 1 - falling
      ctx.drawImage(heldArt('bare'), Math.round(x) - 6, Math.round(y) - 4)
      ctx.globalAlpha = 1
      for (const o of b.on) if (o.s.age < 0) drawTuft(ctx, x + o.dx, y - (o.dh - AT_LIPS + HAND))
    }
    if (!env.reduced) drawBreath(ctx, env.hero.x + b.dir.x * 8, env.hero.y - AT_LIPS + b.dir.y * 4, b.dir, b.t - BREATH_IN)
  }

  /** Over the scene: what the hero holds, and the kin's moods. */
  function top(ctx: Ctx, env: PlayEnv) {
    if (held) {
      const d = downwind(env.sky.weather.windFrom),
        breezy = env.sky.weather.windSpeed > 1.2,
        stream = !breezy || Math.abs(d.x) < 0.3 ? 0 : d.x > 0 ? 1 : -1
      const at = hand(env),
        art = heldArt(stream as -1 | 0 | 1, heldKey ? bitsOf(goneFrom(heldKey)) : 0),
        bob = env.moving ? Math.round(Math.sin(env.wall * 12)) : 0
      ctx.drawImage(art, Math.round(at.x) - 6, Math.round(at.y) - 38 + bob)
    }
    if (breath) blowing(ctx, env, breath)
    const bubble = (kind: Emote, x: number, y: number) => {
      const art = emoteArt(kind),
        bob = env.reduced ? 0 : Math.round(Math.sin(env.wall * 4))
      ctx.drawImage(art, Math.round(x) - 7, Math.round(y) - art.height + bob)
    }
    const high = Math.round(creature('pip').height * creatureScale('pip'))
    if (shy && inView(env, shy)) {
      const at = between(shy, env)
      if (shy.emote) bubble(shy.emote.kind, at.x, at.y - at.hop - (shy.state === 'hide' ? 14 : high + 2))
      if (shy.state === 'carry')
        ctx.drawImage(
          heldArt(0, carried ? bitsOf(goneFrom(carried)) : 0),
          Math.round(at.x) - 6,
          Math.round(at.y - at.hop - high - 10),
        )
    }
    // The world draws the lead kin at the place it gives (`env.partner`), so its bubble goes there too.
    const led = pal ?? scout
    if (led?.emote) bubble(led.emote.kind, env.partner.x, env.partner.y - between(led, env).hop - high - 2)
    else if (glad && env.lead && !glad.coming && glad.t < 1.6)
      bubble('heart', env.partner.x, env.partner.y - between(glad, env).hop - Math.round(creature(env.lead).height * KIN_SCALE) - 2)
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
    /** On the ground and the water, under everything that stands there. */
    ground: (ctx: Ctx) => pebbles.rings(ctx, (x, y) => water(x, y) && !onBridge(x, y)),
    top,
    tap,
    interact,
    touch,
    lean,
    prompt,
    /** The ripe clock the hands could pick now: how far it is, and the patch it grows in. For the world's priority. */
    reach: (env: PlayEnv) => {
      const c = env.hold || held ? undefined : ripeNear(env, env.hero, PICK)
      return c ? { dist: distance(c, env.hero), patch: c.patch, key: c.key } : undefined
    },
    touches,
    beckon,
    /** A sound of play's, for something the world itself does. */
    say: (s: PlaySound) => hooks.sound(s),
    /** The ripe clock nearest the hero, out to `within`. */
    ripe: (env: PlayEnv, within: number) => (env.hold || held ? undefined : ripeNear(env, env.hero, within)),
    /** Another ripe clock a few steps off, and the way to it. */
    another(env: PlayEnv, within: number): (PlayWalk & { key: string }) | undefined {
      const c = env.hold || held ? undefined : ripeNear(env, env.hero, within)
      return c && { ...walkToPick(c, env), key: c.key }
    },
    /** Whether a press here is on one of play's own things: the clock in the hand, one in the grass, the shy kin. */
    over: (p: Point, env: PlayEnv) =>
      !env.hold && (onHeld(p, env) || onShy(p) || (!held && !!clockUnder(p, env))),
    /** Throws a pebble into water. */
    toss: (to: Point, env: PlayEnv) => pebbles.toss(hand(env), to, env.sim, env.log),
    /** Lights the clock the hand is for. */
    light(key: string | undefined) {
      lit = key
    },
    /** Where the lead kin is while it plays, for the world to move it there. With `env`, how it is to be drawn. */
    partner: (env?: PlayEnv) => {
      const k = cheering ?? pal ?? scout ?? (glad && glad.t < GLAD ? glad : undefined)
      return k ? { x: k.x, y: k.y, hop: env ? between(k, env).hop : k.hop, face: k.face } : undefined
    },
    /** The lead kin is glad of something, and runs (see cheer.ts). */
    cheer: (kind: CheerKind, from: Point, to?: Point) => {
      cheering = startCheer(kind, from, to)
    },
    pat,
    /** How the hero's picture is stretched while they blow, or nothing. */
    pose: (env: PlayEnv) => (breath && !env.reduced ? breathPose(breath.t) : undefined),
    /** How far a thing just knocked on is jolted sideways now, in pixels. */
    jolt: (id: string, env: PlayEnv) => {
      const at = env.reduced ? undefined : knocked.get(id)
      if (at === undefined) return 0
      const age = env.wall - at
      if (age > 0.16) knocked.delete(id)
      return age < 0.05 ? 1 : age < 0.1 ? -1 : 0
    },
    /** The lead kin is being glad of a stroke: names step back so its heart can be seen. */
    glad: () => !!glad && glad.t < 1.6,
    /** A clock is in the hand, or was blown a moment ago: the world keeps its hints to itself while the child watches. */
    busy: (wall: number) => held || wall - blownAt < 5,
    /** Seconds since the last breath, for the world: names wait while the child watches the seeds go. */
    sinceBlow: (wall: number) => wall - blownAt,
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
        pebbles: pebbles.state,
        beckons,
        streaks: streaks.length,
        nearStreaks: streaks.filter((q) => q.near).length,
        pal: pal ? { state: pal.state } : undefined,
        cheering: cheering ? { kind: cheering.kind, x: cheering.x, y: cheering.y } : undefined,
        sown: play.sown.length,
        firsts: Object.keys(play.firsts),
        /** How much of the hero something else is drawn over (0 to 5), and whether they are breathing out. */
        hidden: env0?.cover(env0.hero.x, env0.hero.y),
        blowing: !!breath,
        glad: glad?.n ?? 0,
      }),
      clocks: () => {
        if (!env0) return []
        const a = air(env0),
          t = minute(),
          out: (Clock & { head: Head })[] = []
        each(env0, (c) => out.push({ ...c, head: headNow(c, t, a) }))
        return out
      },
      seeds: () => seeds.map((s) => ({ n: s.n, x: s.x, y: s.y, h: s.h, by: s.by, age: s.age })),
      floating: () => floaters.map((f) => ({ n: f.n, by: f.by, x: f.x, y: f.y, age: f.age })),
      streaksNow: () => streaks.map((q) => ({ id: q.id, x: q.x, y: q.y, h: q.h, near: !!q.near, gust: !!q.gust })),
      /** Seeds gone from standing heads, by the head's key. */
      thinned: () => Object.fromEntries([...shed.keys()].map((k) => [k, bitsOf(goneFrom(k))])),
      /** For the checks: a seed of the player's own let go over a spot, to watch where it comes down. */
      dropSeed: (x: number, y: number) => seeds.push(...release({ x, y }, 2, 1, 'hero', rand)),
      /** The clock the kin is pointing out, if any. */
      glowAt: () => (pointed ? { x: pointed.x, y: pointed.y } : undefined),
      titles: () => Object.keys(play.firsts).map((id) => FIRSTS[id as FirstId]?.title),
    },
  }
}
export type PlayView = ReturnType<typeof createPlayView>
