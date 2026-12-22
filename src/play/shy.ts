/**
 * A shy wild kin, and how it comes to trust the player.
 *
 * Nobody catches a kin and nobody answers a question to earn one. The first Spriglet lives in the meadow from the
 * first minute, hidden in the grass with its ears showing. It behaves the way a small wild animal does:
 * - walk straight at it and it bolts, and trusts you a little less;
 * - keep still nearby and it peeks out, then creeps closer by itself;
 * - it cannot resist a seed on the wind. It bounds after any that drift past and leaps to catch them, then
 *   bounds back to the tuft of long grass it hides in, so the player learns where it lives.
 *
 * So the quick way to its heart is to send seeds its way, which means standing where the wind will carry them to
 * it. The player works out which way the wind blows because they want something, not because a card asked.
 *
 * It moves on real legs: they push toward a wanted speed and the ground limits the push, so it speeds up, leans
 * into a stop and slides along a bank. Its bounds and its leap are thrown under gravity.
 *
 * Rules only. `stepShy` moves it on by a slice of time and says what happened; the view draws it.
 */
import { distance, type Point } from '../land'
import {
  arriveSpeed,
  hopStart,
  hopStep,
  hopTime,
  slideMove,
  stepWalker,
  type Vel,
  type WalkTune,
} from '../physics/walker'
import type { Seed } from './types'

export type ShyState =
  | 'hide'
  | 'peek'
  | 'chase'
  | 'pounce'
  | 'joy'
  | 'flee'
  | 'home'
  | 'come'
  | 'sit'
  | 'nudge'
  | 'fetch'
  | 'carry'
export type Emote = 'bang' | 'note' | 'heart' | 'seed' | 'ask'

export interface Shy extends Point {
  state: ShyState
  /** Seconds in this state. */
  t: number
  /** 0 (bolts at the sight of you) to 1 (yours). */
  trust: number
  /** The middle of the ground it keeps to. */
  home: Point
  /** Where it is heading, when it is heading somewhere. */
  to?: Point
  /** Height off the ground, in a bound or a leap. */
  hop: number
  /** Facing east (1) or west (-1). */
  face: 1 | -1
  /** What shows over its head, and for how many more seconds. */
  emote?: { kind: Emote; left: number }
  /** The number of the seed it is after. */
  after?: number
  /** Seconds the seed it is after has come no nearer, the nearest that one has been, and the seeds it has let go for that. */
  stuck?: number
  best?: { n: number; gap: number }
  /** Seconds it has been running after seeds since the last one it caught. */
  run?: number
  letGo?: number[]
  /** Seconds until a seed that only the wind brought is worth a run again. */
  tired?: number
  /** Seeds caught in this chase, and ever. */
  got: number
  caught: number
  /** One of the player's own seeds has been caught in this chase. */
  gift?: boolean
  /** Seconds until it next peeks out. */
  wait: number
  /** Seconds the hero has kept still nearby. */
  calm: number
  /** Sitting by the hero: whether it is looking at the hero or at a clock, and for how much longer. */
  look: 'hero' | 'clock'
  lookT: number
  /** Seconds it has sat asking with no seed sent, and whether it has already hopped at a clock to ask. */
  sitT: number
  nudged: boolean
  /** Seconds the hero has kept still with its trust at the patience cap. */
  capT: number
  /** A cooldown, in seconds, before a stroke counts for anything again. */
  petWait: number
  /** How fast it is moving over the ground and upward, in units a second. Not saved: it starts from rest. */
  vx?: number
  vy?: number
  vz?: number
  /** How high the hop it is in will go. The next one is thrown as it lands, or at once if what it is doing changes. */
  apex?: number
}

export type ShyEvent =
  | { kind: 'caught'; seed: Seed }
  | { kind: 'missed'; at: Point }
  | { kind: 'fled' }
  | { kind: 'leapt' }
  | { kind: 'asked' }
  | { kind: 'nudged' }
  /** It has picked the clock at this spot, and is bringing it. */
  | { kind: 'took'; at: Point }
  /** It has brought the clock to the hero and put it down (or given up, wherever it stands). */
  | { kind: 'gave'; at: Point }
  | { kind: 'befriended' }

export interface ShyWorld {
  hero: Point
  /** The hero is walking. */
  moving: boolean
  /** Seeds in the air. A caught seed is removed from this list. */
  seeds: Seed[]
  /** Free ground a small animal can stand on and be seen. */
  open: (x: number, y: number) => boolean
  /** Ground it can cross at a run (no water, no walls). Quick to ask. Without it, everywhere is. */
  free?: (x: number, y: number) => boolean
  /** Whether the player can see that spot now. It would rather go to ground where it can still watch them. */
  seen?: (p: Point) => boolean
  /** The ripe dandelion clock nearest the hero that it could run to, if there is one. */
  clock?: Point
  /** The hero already has a clock in hand. */
  holding?: boolean
  /** How well the ground holds its feet there, 1 on dry grass down to 0.3 on frost. Without it, 1. */
  grip?: (x: number, y: number) => number
  rand: () => number
}

/** How near the hero may come before it bolts, at no trust and at full trust. */
export const SHY_FAR = 88
export const SHY_NEAR = 24
/** How far it sees a seed, how far from home it will go, and how fast it moves. */
export const SIGHT = 170
export const LEASH = 170
export const RUN = 172
export const BOUND = 142
export const CREEP = 62
/**
 * Trust for the first of the player's seeds it catches in one chase, for each more in the same chase, and for one
 * the wind brought. A whole head of seeds is one gift, however many of them it snaps up. A gift on top of all
 * that patience can win (`STILL_CAP`) is always enough, so it never sits at the player's side a hair short.
 */
export const TRUST_SEED = 0.28
const TRUST_MORE = 0.02
const TRUST_GUST = 0.04
const GUST_EASE = 0.16
/**
 * Trust a second for the player keeping still within sight, and how far patience alone can take it: to the
 * player's side, asking. The last of the way is a gift of seeds.
 */
export const TRUST_STILL = 0.01
export const STILL_CAP = 0.72
/** From here on it comes to the player and asks for more. */
export const BOLD = 0.5
/** Seconds of sitting by the hero, asking, before it hops at a clock; and of full patience before it fetches one. */
export const NUDGE_AFTER = 20
export const FETCH_AFTER = 30
/** How far from the hero it will follow, bold as it is. Farther than this it stays where it is. */
export const FOLLOW = 300
/** Seconds between strokes that mean anything to it. */
const PET_WAIT = 3

/** How near the player it must be for the last happy bounce that makes it theirs. */
const NEAR = 46
/** How long it stands and watches a seed it cannot get under, out over the river, before it lets it go. */
const WATCH = 2.5
/** How long it runs after the wind's seeds without catching one, and waits under one that hangs above it. */
const RUNS = 8
/** How many of the wind's seeds it catches in one go before it has had enough of the game. */
export const FILL = 4
/** Seconds it then rests in its tuft: longer than the gust that fed it takes to blow over. */
export const FULL = 30
/** How long the wind's seeds leave it cold after either. One the player sends always starts it off. */
const TIRED = 10
/** Slower than this over the ground, in units a second, it stands and does not bound. */
const PACING = 6
/** The longest it runs from a fright before it goes to ground wherever it has got to. */
const FLIGHT = 2.6
/** How hard its legs can push on dry ground (units a second squared), and how late they answer (seconds). */
const LEG_PUSH = 1400
const LEG_LAG = 0.05
/** How high it leaps at a seed, and the fastest it can throw itself forward in that leap. */
const LEAP_APEX = 15
const LEAP_SPEED = BOUND * 1.3
/** How close along the ground a seed must be before it leaps. */
const LEAP_NEAR = 15
/** It turns to face a place this far to one side of it. Nearer than that, it does not trouble to. */
const TURN = 1.5
/** Close enough to a place, and slow enough, to count as standing on it. */
const THERE = 1.5
const THERE_SPEED = 20
/** With water or a wall in the way, it is as near as it can get once it is this close to level with the place. */
const LEVEL = 1
/** The speed of a spot on the ground. */
const STILL: Vel = { vx: 0, vy: 0 }

export const shyRadius = (trust: number) => SHY_FAR + (SHY_NEAR - SHY_FAR) * Math.min(1, Math.max(0, trust))

export function freshShy(at: Point, trust = 0, nudged = false): Shy {
  return {
    x: at.x,
    y: at.y,
    state: 'hide',
    t: 0,
    trust,
    home: { x: at.x, y: at.y },
    hop: 0,
    face: 1,
    got: 0,
    caught: 0,
    wait: 2.5,
    calm: 0,
    look: 'hero',
    lookT: 2,
    sitT: 0,
    nudged,
    capT: 0,
    petWait: 0,
  }
}

const enter = (s: Shy, state: ShyState) => {
  s.state = state
  s.t = 0
  s.hop = 0
  s.vz = 0
  s.apex = undefined
}
const anywhere = () => true
const gripAt = (s: Shy, w: ShyWorld) => w.grip?.(s.x, s.y) ?? 1
/** Down on the ground again, at once. */
const land = (s: Shy) => {
  s.hop = 0
  s.vz = 0
  s.apex = undefined
}
/**
 * The bounce of its gait: a hop thrown to `apex` and left to gravity, with the next one starting as it lands.
 */
function bound(s: Shy, apex: number, dt: number) {
  if (!(apex > 0)) return land(s)
  if (!(s.hop > 0) || s.apex === undefined) {
    s.hop = 0
    s.vz = hopStart(apex)
    s.apex = apex
  }
  const hp = { z: s.hop, vz: s.vz ?? 0 }
  hopStep(hp, dt)
  s.hop = hp.z
  s.vz = hp.vz
}
const show = (s: Shy, kind: Emote, left = 1.6) => {
  s.emote = { kind, left }
}
/**
 * Runs toward `to` with `speed` as its top speed. Its legs push toward that speed as hard as the ground lets
 * them, so it takes a moment to get going and to stop. It never steps into water or through a wall, and slides
 * along one instead.
 *
 * With `pace` left out it runs straight through the place. With `pace` it slows as it nears the place, down to
 * the place's own speed: `STILL` for a spot on the ground, so that it stops on it, or a seed's drift, so that it
 * trots along under the seed. The answer is true once it stands on a still place, or as near as the ground
 * lets it get.
 */
function go(
  s: Shy,
  to: Point,
  speed: number,
  dt: number,
  w: ShyWorld,
  free: ((x: number, y: number) => boolean) | undefined,
  pace?: Vel,
) {
  const dx = to.x - s.x,
    dy = to.y - s.y,
    d = Math.hypot(dx, dy),
    vel = { vx: s.vx ?? 0, vy: s.vy ?? 0 },
    tune: WalkTune = { top: speed, a0: LEG_PUSH, tau: LEG_LAG },
    grip = gripAt(s, w)
  if (Math.abs(dx) > TURN) s.face = dx > 0 ? 1 : -1
  if (pace === STILL && d <= THERE && Math.hypot(vel.vx, vel.vy) < THERE_SPEED) {
    s.vx = s.vy = 0
    return true
  }
  const toward = d > 1e-9 ? (pace ? arriveSpeed(d, tune, grip) : speed) / d : 0,
    want = {
      x: (dx * toward + (pace?.vx ?? 0)) / speed,
      y: (dy * toward + (pace?.vy ?? 0)) / speed,
    }
  stepWalker(vel, want, tune, 1, grip, dt)
  const { vx, vy } = vel,
    held = slideMove(s, vel, dt, free ?? anywhere)
  s.vx = vel.vx
  s.vy = vel.vy
  // As near as the ground lets it get: it pushes at the place and cannot move, or it has slid along the bank
  // until it is level with the place. Being carried into a wall on its way somewhere else does not count.
  if (held) return vx * dx + vy * dy > 0
  if (vel.vy !== vy) return vy * dy > 0 && Math.abs(to.x - s.x) <= LEVEL
  if (vel.vx !== vx) return vx * dx > 0 && Math.abs(to.y - s.y) <= LEVEL
  return false
}

/** Nothing is asking it to run: its legs bring it to a stop, as hard as the ground lets them. */
function halt(s: Shy, dt: number, w: ShyWorld) {
  if (!s.vx && !s.vy) return
  const vel = { vx: s.vx ?? 0, vy: s.vy ?? 0 }
  stepWalker(vel, { x: 0, y: 0 }, { top: RUN, a0: LEG_PUSH, tau: LEG_LAG }, 1, gripAt(s, w), dt)
  if (Math.hypot(vel.vx, vel.vy) < 0.5) vel.vx = vel.vy = 0
  else slideMove(s, vel, dt, w.free ?? anywhere)
  s.vx = vel.vx
  s.vy = vel.vy
}

/** Whether it can run straight from `a` to `b` without meeting water or a wall. */
function clearRun(a: Point, b: Point, free?: (x: number, y: number) => boolean) {
  if (!free) return true
  const d = distance(a, b),
    steps = Math.ceil(d / 8)
  for (let i = 1; i <= steps; i++)
    if (!free(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) return false
  return true
}

/** Back to the tuft it hides in, at a bound. Not frightened: the game is over for now. */
function goHome(s: Shy, wait: number) {
  s.wait = wait
  if (distance(s, s.home) > 10) {
    s.to = { x: s.home.x, y: s.home.y }
    enter(s, 'home')
  } else enter(s, 'hide')
}

/** A place to bolt to: away from the hero, on free ground, still within its range. */
function refuge(s: Shy, w: ShyWorld): Point {
  const away = Math.atan2(s.y - w.hero.y, s.x - w.hero.x)
  let best: Point | undefined,
    score = -Infinity
  for (let i = 0; i < 14; i++) {
    const a = away + (w.rand() - 0.5) * 2.2,
      r = 70 + w.rand() * 90,
      p = { x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r }
    if (!w.open(p.x, p.y) || !clearRun(s, p, w.free)) continue
    const out = Math.max(0, distance(p, s.home) - LEASH),
      v = distance(p, w.hero) - out * 3 + (w.seen?.(p) ? 120 : 0)
    if (v > score) {
      score = v
      best = p
    }
  }
  return best ?? { x: s.home.x, y: s.home.y }
}

/**
 * Whether a seed leaves it cold: one the companion let go to watch where it falls (in a show, or by itself with the
 * child's own idea), one it has let go of itself, or one of the wind's while it has had enough of those.
 */
export const leftAlone = (s: Pick<Shy, 'letGo' | 'tired'>, seed: Pick<Seed, 'n' | 'by' | 'tag'>) =>
  seed.by === 'show' || (seed.by === 'kin' && !!seed.tag) || !!s.letGo?.includes(seed.n) || (!!s.tired && seed.by !== 'hero')
/** The seed worth running for: the nearest one in the air that it can still reach inside its range. */
function wanted(s: Shy, w: ShyWorld): Seed | undefined {
  let best: Seed | undefined,
    near = SIGHT
  for (const seed of w.seeds) {
    if (seed.age < 0 || leftAlone(s, seed) || distance(seed, s.home) > LEASH + 60) continue
    const d = distance(seed, s)
    if (d < near) {
      near = d
      best = seed
    }
  }
  return best
}

/** The player reaches out to stroke it. Welcome only once it has come to them. */
export function pet(s: Shy): 'purr' | 'bolt' {
  if (s.trust >= BOLD && (s.state === 'sit' || s.state === 'come' || s.state === 'joy')) {
    // A stroke is welcome, and a first one warms it up to bold at most. It is seeds that win it over for good.
    if (s.petWait <= 0) {
      s.trust = Math.max(s.trust, Math.min(BOLD, s.trust + 0.05))
      s.petWait = PET_WAIT
    }
    show(s, 'heart', 1.8)
    return 'purr'
  }
  return 'bolt'
}

/** Moves the kin on by `dt` seconds. */
export function stepShy(s: Shy, dt: number, w: ShyWorld): ShyEvent[] {
  const out: ShyEvent[] = []
  // Whether its legs were given somewhere to run to in this step. If not, they bring it to a stop.
  let ran = false
  const run = (
    to: Point,
    speed: number,
    free: ((x: number, y: number) => boolean) | undefined,
    pace?: Vel,
  ) => {
    ran = true
    return go(s, to, speed, dt, w, free, pace)
  }
  // Hidden with a hop still marked: the view tucked it in for the night, or out of the rain, in the middle of a
  // run. It wakes at rest, not still sliding.
  if (s.state === 'hide' && s.apex !== undefined) {
    s.vx = s.vy = 0
    land(s)
  }
  s.t += dt
  s.petWait = Math.max(0, s.petWait - dt)
  if (s.tired) s.tired = Math.max(0, s.tired - dt)
  if (s.emote && (s.emote.left -= dt) <= 0) s.emote = undefined
  const far = distance(s, w.hero),
    ring = shyRadius(s.trust)
  s.calm = w.moving ? 0 : s.calm + dt
  const bolt = () => {
    s.to = refuge(s, w)
    s.trust = Math.max(0, s.trust - 0.04)
    show(s, 'bang', 0.9)
    enter(s, 'flee')
    out.push({ kind: 'fled' })
  }
  // Someone striding at it is a threat. Someone who has stopped is only a worry when very close. Once it is bold
  // it no longer bolts: it only keeps a step or two away.
  const threat = s.trust < BOLD && ((w.moving && far < ring) || far < ring * 0.45)
  const resting =
    s.state === 'hide' ||
    s.state === 'peek' ||
    s.state === 'sit' ||
    s.state === 'come' ||
    s.state === 'home' ||
    s.state === 'nudge'
  if (resting) {
    const seed = wanted(s, w)
    if (seed && !(threat && s.trust < 0.25)) {
      s.after = seed.n
      s.got = 0
      s.gift = false
      s.stuck = s.run = 0
      s.best = undefined
      // Only a seed the child sent starts the waiting again: one the wind brought is nobody's answer.
      if (seed.by === 'hero') {
        s.sitT = 0
        s.capT = 0
      }
      enter(s, 'chase')
    } else if (threat) bolt()
  }
  // Company it has not been frightened by wins it over, slowly.
  if (resting && !w.moving && far < 230 && far > 20 && s.trust < STILL_CAP)
    s.trust = Math.min(STILL_CAP, s.trust + TRUST_STILL * dt)
  // Patience that has gone as far as it can has nowhere left to go, so it goes and gets a clock.
  // A seed the wind brings, a chase and a pounce in between do not spoil it: only the hero leaving does.
  if (w.moving || far >= 230 || s.trust < STILL_CAP - 1e-6 || s.trust >= 1) s.capT = 0
  else if (resting) s.capT += dt

  switch (s.state) {
    case 'hide': {
      if (far > 4) s.face = w.hero.x > s.x ? 1 : -1
      if (s.trust >= 1) {
        enter(s, 'joy')
        break
      }
      // Once it is bold, or the hero has kept still a while, it comes closer by itself.
      if (
        (s.trust >= BOLD && s.t > 2 && far < FOLLOW) ||
        (s.calm > 4 && s.t > 1.5 && far > ring + 30 && far < FOLLOW)
      ) {
        const want = Math.max(s.trust >= BOLD ? 34 : ring + 14, 30),
          a = Math.atan2(s.y - w.hero.y, s.x - w.hero.x)
        let spot: Point | undefined
        for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
          const p = { x: w.hero.x + Math.cos(a + turn) * want, y: w.hero.y + Math.sin(a + turn) * want }
          if (w.open(p.x, p.y) && distance(p, s.home) < LEASH + 40) {
            spot = p
            break
          }
        }
        if (spot) {
          s.to = spot
          enter(s, 'come')
          break
        }
      }
      if ((s.wait -= dt) <= 0) enter(s, 'peek')
      break
    }
    case 'peek': {
      if (far > 4) s.face = w.hero.x > s.x ? 1 : -1
      if (s.t > 1.7) {
        s.wait = 2.2 + w.rand() * 3.5
        enter(s, 'hide')
      }
      break
    }
    case 'flee': {
      bound(s, 4, dt)
      if (!s.to || run(s.to, RUN, w.free, STILL) || s.t > FLIGHT) {
        // Where it went to ground is where it lives now.
        s.home = { x: s.x, y: s.y }
        s.wait = 2 + w.rand() * 2
        enter(s, 'hide')
      }
      break
    }
    case 'home': {
      bound(s, 4, dt)
      if (!s.to || run(s.to, BOUND, w.free, STILL) || s.t > 6) enter(s, 'hide')
      break
    }
    case 'chase': {
      const seed = w.seeds.find((q) => q.n === s.after) ?? wanted(s, w)
      if (!seed) {
        // The last one came down before it got there.
        if (s.got) enter(s, 'joy')
        else {
          out.push({ kind: 'missed', at: { x: s.x, y: s.y } })
          s.to = undefined
          if (s.trust >= BOLD) enter(s, 'come')
          else goHome(s, 1.5)
        }
        break
      }
      s.after = seed.n
      if (distance(s, s.home) > LEASH + 70) {
        goHome(s, 2)
        break
      }
      // It runs for where the seed will be in a moment, not where it is. Close by, that is where the seed would be
      // at the top of a leap made now, so that it takes off the way it is already running. On a strong wind it
      // stays near enough to leap at all.
      const near = Math.min(hopTime(LEAP_APEX) / 2, LEAP_NEAR / 2 / (Math.hypot(seed.vx, seed.vy) || 1)),
        lead = Math.min(0.5, Math.max(near, distance(s, seed) / 260)),
        aim = { x: seed.x + seed.vx * lead, y: seed.y + seed.vy * lead }
      bound(s, 5, dt)
      // Over water or a hedge the seed is out of reach: it runs as near as it can and watches it go, for a while.
      // Under a seed still too high to leap at, it keeps step with it and waits for it to sink.
      run(aim, BOUND, w.free ?? w.open, seed)
      // It does not hop on the spot.
      if (Math.hypot(s.vx ?? 0, s.vy ?? 0) < PACING) land(s)
      // Running to and fro along the bank gets it nowhere. Only a seed that comes nearer, or lower, is worth more of a wait.
      const gap = distance(s, seed) + Math.max(0, seed.h - 17)
      if (s.best?.n !== seed.n) s.best = { n: seed.n, gap }
      else if (gap < s.best.gap - 1) {
        s.best.gap = gap
        s.stuck = 0
      }
      s.stuck = (s.stuck ?? 0) + dt
      s.run = (s.run ?? 0) + dt
      if (s.stuck > (distance(s, seed) < LEAP_NEAR ? RUNS : WATCH) || (s.run > RUNS && seed.by !== 'hero')) {
        // It lets go of all it could not run to either, or it would stand there for the next one, and the next.
        s.letGo = w.seeds.filter((q) => q === seed || !clearRun(s, q, w.free ?? w.open)).map((q) => q.n)
        s.tired = TIRED
        s.stuck = 0
        s.after = undefined
        if (s.got) enter(s, 'joy')
        else if (s.trust >= BOLD) {
          s.to = undefined
          enter(s, 'come')
        } else goHome(s, 1.5)
        break
      }
      if (distance(s, seed) < LEAP_NEAR && seed.h < 17) {
        enter(s, 'pounce')
        out.push({ kind: 'leapt' })
      }
      break
    }
    case 'pounce': {
      // A leap thrown under gravity: up to 15 high and down again in under half a second. It throws itself
      // at where the seed will be at the top of the leap, not where the seed is now, and cannot steer in the air.
      const flight = hopTime(LEAP_APEX),
        k = Math.min(1, s.t / flight),
        seed = w.seeds.find((q) => q.n === s.after)
      ran = true
      if (s.apex !== LEAP_APEX) {
        s.apex = LEAP_APEX
        s.hop = 0
        s.vz = hopStart(LEAP_APEX)
        if (seed) {
          const half = flight / 2,
            lx = (seed.x + seed.vx * half - s.x) / half,
            ly = (seed.y + seed.vy * half - s.y) / half,
            sp = Math.hypot(lx, ly),
            cut = sp > LEAP_SPEED ? LEAP_SPEED / sp : 1
          s.vx = lx * cut
          s.vy = ly * cut
          if (Math.abs(lx * half) > TURN) s.face = lx > 0 ? 1 : -1
        }
      }
      const hp = { z: s.hop, vz: s.vz ?? 0 },
        down = hopStep(hp, dt) || k >= 1
      s.hop = hp.z
      s.vz = hp.vz
      const vel = { vx: s.vx ?? 0, vy: s.vy ?? 0 }
      slideMove(s, vel, dt, w.free ?? anywhere)
      s.vx = vel.vx
      s.vy = vel.vy
      if (seed && k >= 0.4 && distance(s, seed) < 13 && Math.abs(seed.h - s.hop) < 12) {
        w.seeds.splice(w.seeds.indexOf(seed), 1)
        s.got++
        s.caught++
        s.run = 0
        // A seed the player sent is a gift. One the wind brought is only a game, and wins a little ease at most.
        if (seed.by === 'hero') {
          s.trust = Math.min(1, s.trust + (s.gift ? TRUST_MORE : TRUST_SEED))
          // Sums of tenths are not exact: a hair short of won is won.
          if (s.trust > 0.985) s.trust = 1
          s.gift = true
        } else if (s.trust < GUST_EASE) s.trust = Math.min(GUST_EASE, s.trust + TRUST_GUST)
        show(s, 'note', 1.2)
        out.push({ kind: 'caught', seed })
        s.after = undefined
      }
      if (down) {
        land(s)
        if (s.got >= FILL && !s.gift) s.tired = FULL
        if (wanted(s, w)) enter(s, 'chase')
        else if (s.got) enter(s, 'joy')
        else {
          s.to = undefined
          if (s.trust >= BOLD) enter(s, 'come')
          else goHome(s, 1.2)
        }
      }
      break
    }
    case 'joy': {
      // Happy bounces, each thrown a little lower than the last, looking at whoever sent the seeds.
      bound(s, 8 * Math.max(0, 1 - s.t / 1.3), dt)
      if (far > 4) s.face = w.hero.x > s.x ? 1 : -1
      if (s.t > 1.3) {
        s.got = 0
        s.gift = false
        if (s.trust >= 1 && far <= NEAR) {
          out.push({ kind: 'befriended' })
          enter(s, 'sit')
        } else if (s.trust >= BOLD) {
          // Won over, or nearly: it comes to the player. Friends are made side by side, not across a field.
          s.to = undefined
          enter(s, 'come')
        } else goHome(s, 1.5 + w.rand() * 2)
      }
      break
    }
    case 'come': {
      // It does not follow for ever: left far behind, it stays where it is until the hero comes back.
      if (far > FOLLOW && s.trust < 1) {
        s.to = undefined
        s.wait = 3
        enter(s, 'hide')
        break
      }
      // It comes to a few steps from the hero, keeping the hero in front of it, and stops if the hero moves.
      if (!s.to || distance(s.to, w.hero) > 70 || distance(s.to, w.hero) < 18) {
        const a = Math.atan2(s.y - w.hero.y, s.x - w.hero.x),
          want = s.trust >= 1 ? 24 : s.trust >= BOLD ? 34 : ring + 14
        s.to = undefined
        for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
          const p = { x: w.hero.x + Math.cos(a + turn) * want, y: w.hero.y + Math.sin(a + turn) * want }
          if (w.open(p.x, p.y)) {
            s.to = p
            break
          }
        }
        if (!s.to) {
          s.wait = 2
          enter(s, 'hide')
          break
        }
      }
      if (w.moving && far < ring + 20 && s.trust < 1) {
        // It waits to see what the hero does.
        land(s)
        break
      }
      bound(s, 2.5, dt)
      if (run(s.to, s.trust >= 1 ? BOUND : CREEP, w.free, STILL)) {
        land(s)
        if (s.trust >= 1) {
          show(s, 'heart', 1.6)
          // At the player's side, the last happy bounce. With water or a wall between them it has come as near
          // as it can: it sits there and calls, and the player goes round to it.
          enter(s, far <= NEAR ? 'joy' : 'sit')
        } else if (s.trust >= BOLD) {
          enter(s, 'sit')
          show(s, 'ask', 2.6)
          out.push({ kind: 'asked' })
        } else {
          // It has crept closer: this is its tuft now.
          s.home = { x: s.x, y: s.y }
          s.wait = 1.5
          enter(s, 'hide')
        }
      }
      break
    }
    case 'sit': {
      if (s.trust >= 1) {
        if (far > 4) s.face = w.hero.x > s.x ? 1 : -1
        if (far <= NEAR) enter(s, 'joy')
        else {
          // Won over, and something lies between them. It waits in plain sight, and tries again as they move.
          if (!s.emote && s.t % 3 < dt) show(s, 'heart', 1.8)
          if (s.t > 2) {
            s.to = undefined
            enter(s, 'come')
          }
        }
        break
      }
      // It looks from the hero to the nearest ripe clock and back: it is asking for a seed without a word.
      if (w.clock && !w.holding && s.trust >= BOLD) {
        if ((s.lookT -= dt) <= 0) {
          s.look = s.look === 'hero' ? 'clock' : 'hero'
          s.lookT = s.look === 'clock' ? 1.7 : 2.4 + w.rand() * 1.4
        }
        const at = s.look === 'clock' ? w.clock : w.hero
        if (Math.abs(at.x - s.x) > 3) s.face = at.x > s.x ? 1 : -1
      } else {
        s.look = 'hero'
        s.lookT = 1.5
        if (far > 4) s.face = w.hero.x > s.x ? 1 : -1
      }
      // After a while with no seed sent, it hops at the clock, once.
      s.sitT += dt
      if (s.sitT >= NUDGE_AFTER && !s.nudged && w.clock && !w.holding) {
        const a = Math.atan2(w.hero.y - w.clock.y, w.hero.x - w.clock.x)
        let spot: Point | undefined
        for (const turn of [0, 0.9, -0.9, 1.8, -1.8, Math.PI]) {
          const p = { x: w.clock.x + Math.cos(a + turn) * 16, y: w.clock.y + Math.sin(a + turn) * 16 }
          if (w.open(p.x, p.y) && clearRun(s, p, w.free)) {
            spot = p
            break
          }
        }
        if (spot) {
          s.nudged = true
          s.to = spot
          show(s, 'seed', 3)
          enter(s, 'nudge')
          out.push({ kind: 'nudged' })
          break
        }
        s.sitT = NUDGE_AFTER - 3
      }
      // Full patience, and still no seed sent: it fetches a clock and brings it.
      if (s.capT >= FETCH_AFTER && w.clock && !w.holding && clearRun(s, w.clock, w.free)) {
        s.to = { x: w.clock.x, y: w.clock.y }
        enter(s, 'fetch')
        break
      }
      // It asks again now and then, and follows if the hero wanders off.
      if (!s.emote && s.t % 5 < dt) show(s, 'ask', 2.2)
      if ((far > 96 || far < 15) && far < FOLLOW) {
        s.to = undefined
        enter(s, 'come')
      }
      break
    }
    case 'nudge': {
      // It bounds up to the clock, hops at it three times, looking from it to the hero, and goes back to sit.
      if (s.to) {
        bound(s, 4, dt)
        if (run(s.to, BOUND, w.free, STILL) || s.t > 5) {
          s.to = undefined
          s.t = 0
          land(s)
        }
        break
      }
      bound(s, 8, dt)
      if (w.clock) s.face = w.clock.x > s.x ? 1 : -1
      if (s.t > 1.5) {
        land(s)
        s.look = 'hero'
        s.sitT = 0
        s.to = undefined
        enter(s, 'come')
      }
      break
    }
    case 'fetch': {
      const c = w.clock
      if (!c || !s.to || w.holding || s.t > 10) {
        s.capT = FETCH_AFTER - 8
        s.to = undefined
        enter(s, 'come')
        break
      }
      s.to = { x: c.x, y: c.y }
      bound(s, 4, dt)
      const stuck = run(s.to, RUN, w.free)
      if (distance(s, c) < 9) {
        show(s, 'seed', 4)
        out.push({ kind: 'took', at: { x: c.x, y: c.y } })
        s.to = undefined
        enter(s, 'carry')
      } else if (s.t > 1 && stuck) {
        // The way is blocked: it gives up, and tries again after a while.
        s.capT = FETCH_AFTER - 8
        s.to = undefined
        enter(s, 'come')
      }
      break
    }
    case 'carry': {
      // It trots to the hero with the clock held up, and puts it down at their feet.
      bound(s, 3, dt)
      const want = { x: w.hero.x + (s.x < w.hero.x ? -12 : 12), y: w.hero.y }
      run(want, RUN * 0.7, w.free, STILL)
      if (distance(s, w.hero) < 16 || s.t > 14) {
        land(s)
        s.capT = 0
        s.sitT = 0
        out.push({ kind: 'gave', at: { x: s.x, y: s.y } })
        show(s, 'heart', 1.6)
        enter(s, 'come')
      }
      break
    }
  }
  if (!ran) halt(s, dt, w)
  return out
}
