/**
 * One throw, six answers. A child throws a stick, and what comes of it depends on who is with them: one runs and
 * brings it, one lies down on it and will not give it up without a stroke, one noses it in from the water, one takes
 * it out of the air, one lets it bounce off and pushes it back, and one never moves at all, and a minute later there
 * the stick lies.
 *
 * A kin guesses where a throw comes down by gravity alone (`comesDown`) and runs for that. The wind and the water do
 * the rest, so it is sometimes wrong. What the river takes, it watches go.
 *
 * Rules only: `stepFetch` moves the kin (`Life`, src/play/kinlife.ts) and says what happens to the thing. Whoever runs
 * it moves the thing.
 */
import { distance, type Point } from '../land'
import type { Id } from '../game'
import type { HeavyState } from '../physics/bodies'
import { G_BODY } from '../physics/units'
import { relax } from '../physics/num'
import { faceTo, gait, halt, jump, trot, type Life, type LifeWorld, type Pose, UPRIGHT } from './kinlife'

export type Way = 'bring' | 'keep' | 'nose' | 'snatch' | 'butt' | 'watch'
export const WAYS: Record<Id, Way> = {
  pip: 'bring',
  ember: 'keep',
  dew: 'nose',
  volt: 'snatch',
  stone: 'butt',
  luna: 'watch',
}

/** Where a thrown thing first comes down, by gravity only: the kin's own guess. Drawn units. */
export function comesDown(b: { x: number; y: number; z: number; vx: number; vy: number; vz: number }): Point {
  const t = (b.vz + Math.sqrt(Math.max(0, b.vz * b.vz + 2 * G_BODY * Math.max(0, b.z)))) / G_BODY
  return { x: b.x + b.vx * t, y: b.y + b.vy * t }
}

export interface Fetch {
  thing: number
  phase: 'run' | 'leap' | 'hold' | 'back' | 'guard' | 'wait' | 'done'
  /** Seconds in this phase. */
  t: number
  /** It has the thing, in its mouth, under it or at its nose. */
  got: boolean
  /** The thing has gone where the kin does not follow: it looks after it for a while. */
  lost: boolean
  /** Set by whoever strokes it. */
  stroked: boolean
  /** The thing has bounced off its forehead once. */
  bumped: boolean
  /** Seconds since it last got any nearer. */
  stuck: number
  /** Where it last saw the thing. */
  last?: Point
  to?: Point
}
export const freshFetch = (thing: number): Fetch => ({
  thing,
  phase: 'run',
  t: 0,
  got: false,
  lost: false,
  stroked: false,
  bumped: false,
  stuck: 0,
})

export interface FetchWorld {
  id?: Id
  /** The thing, or nothing once it is out of sight. Up is known too while it flies. */
  thing?: { x: number; y: number; z: number; vx: number; vy: number; vz?: number; state: HeavyState }
  hero: Point
  open: LifeWorld['open']
  grip: LifeWorld['grip']
  water: (x: number, y: number) => boolean
  /** A seed is floating by. */
  seedNear: boolean
  route?: LifeWorld['route']
  /** Not for a kin to take: on the step of the cottage, or part of something the child is building. */
  leave?: (p: Point) => boolean
  rand: () => number
}

export type FetchEvent =
  /** It has it now: `air` when it took it out of the air. */
  | { kind: 'took'; air?: boolean }
  | { kind: 'gave'; at: Point }
  | { kind: 'tossed'; to: Point }
  | { kind: 'gaveUp' }

/**
 * How near a kin must be to take a thing, and to catch one in the air (the pounce of `shy.ts`). It stops up to 12 units
 * from a thing (6 beside it, and 6 short of that), so it reaches a little farther.
 */
const TAKE = 14
const CATCH = 14
const CATCH_UP = 13
/** The middle of its mouth, above its feet. */
const MOUTH = 9
/** A leap for a thing that comes over. */
const LEAP = 14
/** What it brings, it puts down this near the child. */
export const GIVE = 17
/** Seconds it lies on a thing it keeps, if nobody strokes it; and how long the one that never moves waits. */
export const KEEP_FOR = 45
export const LATER = 60
/** How long it looks after what the river takes, and then at the child. */
const WATCHES = 2.4
const LOOKS = 0.9
/** The height it flies at with a thing in its claws: it lets go from up there. */
const HIGH = 24
/** The child is this far off: a kin that lies on a stick gets up and comes. */
const GONE = 120
/** How fast a Rillip swims, and how the patient one walks. */
const SWIM = 96
const STROLL = 105

/** One fixed step of a game of fetch. */
export function stepFetch(f: Fetch, k: Life, way: Way, h: number, w: FetchWorld): FetchEvent[] {
  const out: FetchEvent[] = [],
    q = w.thing
  f.t += h
  if (q) f.last = { x: q.x, y: q.y }
  const next = (phase: Fetch['phase']) => {
      f.phase = phase
      f.t = 0
      f.stuck = 0
      k.way = undefined
    },
    done = () => next('done'),
    giveUp = () => {
      out.push({ kind: 'gaveUp' })
      f.got = false
      done()
    },
    /** The thing goes its own way, and the kin stands and looks after it. */
    lose = () => {
      f.lost = true
      next('wait')
    },
    swims = way === 'nose',
    swimming = swims && w.water(k.x, k.y),
    foot = swims ? { ...w, open: (x: number, y: number) => w.open(x, y) || w.water(x, y), id: w.id } : w,
    rest = () => {
      halt(k, h, foot)
      gait(k, h, w.id, false)
    },
    take = (air = false) => {
      f.got = true
      out.push(air ? { kind: 'took', air } : { kind: 'took' })
      next('hold')
    },
    go = (to: Point, top?: number) => trot(k, to, h, foot, swimming ? SWIM : top)

  if (f.phase === 'done') return out
  // In somebody's hand it is theirs: a kin never takes a thing out of one.
  if (!f.got && q?.state === 'held') {
    done()
    out.push({ kind: 'gaveUp' })
    return out
  }
  // A seed! What was it doing? It has forgotten.
  if (way === 'bring' && w.seedNear && !f.lost && f.phase !== 'wait') {
    giveUp()
    return out
  }

  switch (f.phase) {
    case 'run':
    case 'leap': {
      if (way === 'watch') {
        next('wait')
        return out
      }
      if (!q || q.state === 'sunk') {
        lose()
        return out
      }
      const over = distance(k, q),
        air = q.state === 'air'
      // It goes for where the thing will be, and it leaps for one that comes over.
      if (air && (way === 'snatch' || way === 'keep')) {
        const lift = q.z - (k.hop + MOUTH)
        if (over < CATCH && Math.abs(lift) < CATCH_UP) {
          take(true)
          return out
        }
        if (over < 26 && q.z < 52 && lift > 0 && f.phase === 'run') {
          f.phase = 'leap'
          if (way === 'keep') jump(k, LEAP)
        }
      }
      if (way === 'butt' && air && !f.bumped && over < CATCH && q.z < 24) {
        // Tok. It has not even blinked.
        f.bumped = true
        faceTo(k, w.hero)
        const d = distance(k, w.hero) || 1
        out.push({ kind: 'tossed', to: { x: k.x + ((w.hero.x - k.x) / d) * 30, y: k.y + ((w.hero.y - k.y) / d) * 30 + 4 } })
      }
      if (q.state === 'float' && !swims) {
        // As far as the brink, and no farther.
        const near = over < 30 || !w.open(k.x + Math.sign(q.x - k.x) * 6, k.y)
        if (near || go(q)) lose()
        else watchStuck(f, k, h)
        if (f.stuck > 0.4) lose()
        return out
      }
      if (!air && over < TAKE && (q.state !== 'roll' || Math.hypot(q.vx, q.vy) < 80)) {
        if (w.leave?.(q)) {
          giveUp()
          return out
        }
        if (way === 'butt') {
          next('hold')
          return out
        }
        take()
        return out
      }
      const aim = air ? comesDown({ ...q, vz: q.vz ?? 0 }) : q,
        // It stops with its nose at the thing and does not stand on it.
        side = k.x <= aim.x ? -1 : 1,
        to = air || !foot.open(aim.x + side * 6, aim.y) ? aim : { x: aim.x + side * 6, y: aim.y }
      if (way === 'snatch') {
        // On the wing: over whatever is in between, and up to meet it.
        fly(k, aim, h, 170)
        k.hop = relax(k.hop, air ? Math.min(34, Math.max(8, q.z - MOUTH)) : over < 24 ? 0 : 10, 0.12, h)
      } else if (go(to, way === 'butt' ? STROLL : undefined)) {
        if (k.hop <= 0 && k.vz === 0) f.phase = 'run'
        if (!air && over >= TAKE) f.stuck += h
      }
      watchStuck(f, k, h)
      if (f.stuck > 1.1 || f.t > 9) lose()
      return out
    }
    case 'hold': {
      if (way === 'butt') {
        // A long pause. It thinks about it. It looks at the child, and at the thing.
        rest()
        if (!q || q.state === 'sunk' || q.state === 'float') {
          lose()
          return out
        }
        faceTo(k, f.t < 0.9 ? q : w.hero)
        if (f.t < 2 || q.state !== 'rest') return out
        next('back')
        return out
      }
      if (way === 'snatch') fly(k, { x: k.x, y: k.y }, h, 170)
      else rest()
      if (f.t < 0.28) return out
      next(way === 'keep' ? 'guard' : 'back')
      return out
    }
    case 'guard': {
      // It lies on it, with its eyes on the child.
      rest()
      if (f.t > 0.3) faceTo(k, w.hero)
      if (f.stroked) {
        next('back')
        return out
      }
      if (f.t > KEEP_FOR || distance(k, w.hero) > GONE) giveUp()
      return out
    }
    case 'back': {
      if (way === 'butt') {
        if (!q || q.state !== 'rest') {
          giveUp()
          return out
        }
        // Round behind it, and then a push with the forehead.
        const d = distance(q, w.hero) || 1,
          ux = (w.hero.x - q.x) / d,
          uy = (w.hero.y - q.y) / d,
          back = { x: q.x - ux * 13, y: q.y - uy * 13 },
          there = !w.open(back.x, back.y) || go(back, STROLL)
        if (!there && f.t < 4) return out
        rest()
        faceTo(k, w.hero)
        f.stuck += h
        if (f.stuck < 0.35) return out
        out.push({ kind: 'tossed', to: { x: w.hero.x - ux * GIVE, y: w.hero.y - uy * GIVE } })
        k.vx += ux * 60
        k.vy += uy * 60
        next('wait')
        return out
      }
      if (way === 'watch' && !f.got) {
        // Nobody saw it go.
        if (!q || q.state !== 'rest' || w.leave?.(q)) {
          giveUp()
          return out
        }
        fly(k, q, h, 150)
        k.hop = relax(k.hop, 8, 0.2, h)
        if (distance(k, q) < TAKE) {
          f.got = true
          // From the other side than the one it was thrown to.
          const side = q.x > w.hero.x ? -1 : 1
          f.to = { x: side * GIVE, y: 3 }
          out.push({ kind: 'took' })
          f.t = 0
        } else if (f.t > 6) giveUp()
        return out
      }
      const side = k.x >= w.hero.x ? 1 : -1,
        by = f.to ?? { x: side * (GIVE + 8), y: 4 },
        to = { x: w.hero.x + by.x, y: w.hero.y + by.y },
        flying = way === 'snatch' || way === 'watch'
      let there: boolean
      if (flying) {
        there = fly(k, to, h, way === 'watch' ? 120 : 160)
        k.hop = relax(k.hop, way === 'snatch' ? HIGH : 8, 0.25, h)
      } else there = go(to, swims && !swimming ? 130 : undefined)
      watchStuck(f, k, h)
      if (!there && f.t < 12 && f.stuck < 1) return out
      if (!w.open(k.x, k.y)) {
        // It cannot get out of the water with it here.
        giveUp()
        return out
      }
      if (!flying) rest()
      faceTo(k, w.hero)
      const at = { x: k.x + k.face * 9, y: k.y + 2 }
      f.got = false
      out.push({ kind: 'gave', at: w.open(at.x, at.y) ? at : { x: k.x, y: k.y } })
      next('wait')
      return out
    }
    case 'wait': {
      if (way === 'watch' && !f.lost) {
        if (f.to) {
          // Put down. It is already looking somewhere else.
          k.hop = relax(k.hop, 0, 0.16, h)
          rest()
          if (f.t > 1) done()
          return out
        }
        // Whoever runs this lets the kin do as it likes meanwhile.
        if (!q || q.state === 'sunk') done()
        else if (f.t >= LATER) next(q.state === 'rest' ? 'back' : 'done')
        return out
      }
      rest()
      if (!f.lost) {
        faceTo(k, w.hero)
        if (f.t <= h && way !== 'butt' && w.id !== 'volt') jump(k, 6)
        if (f.t > 1.1) done()
        return out
      }
      // Away it goes. It looks after it for as long as there is something to see, and then round at the child.
      if (f.last && f.t < WATCHES) faceTo(k, f.last)
      else faceTo(k, w.hero)
      if (f.t > WATCHES + LOOKS) giveUp()
      return out
    }
  }
  return out
}

/** Counts the seconds that it has not got on. */
function watchStuck(f: Fetch, k: Life, h: number) {
  if (Math.hypot(k.vx, k.vy) < 10 && k.hop <= 0.5) f.stuck += h
  else f.stuck = Math.max(0, f.stuck - 2 * h)
}

/** On the wing: straight there, over whatever stands in between, and it brakes in the air. True once it is there. */
function fly(k: Life, to: Point, h: number, top: number): boolean {
  const dx = to.x - k.x,
    dy = to.y - k.y,
    d = Math.hypot(dx, dy),
    v = Math.min(top, d * 6)
  k.vx = relax(k.vx, d > 0.01 ? (dx / d) * v : 0, 0.07, h)
  k.vy = relax(k.vy, d > 0.01 ? (dy / d) * v : 0, 0.07, h)
  k.x += k.vx * h
  k.y += k.vy * h
  if (Math.abs(k.vx) > 6) k.face = k.vx > 0 ? 1 : -1
  return d < 4 && Math.hypot(k.vx, k.vy) < 26
}

/** How it holds itself in a game. */
export function fetchPose(f: Fetch, k: Life, way: Way, wet: boolean): Pose {
  const down = (rot: number, sy = 0.9): Pose => ({ sy, rot: k.face * rot, dx: 0, lie: false })
  if (wet) return { ...UPRIGHT, dip: 13 }
  switch (f.phase) {
    case 'guard':
      return { sy: 0.7, rot: 0, dx: 0, lie: true }
    case 'hold':
      return way === 'snatch' ? UPRIGHT : way === 'butt' ? UPRIGHT : down(0.2)
    case 'leap':
      return { sy: 1.08, rot: -k.face * 0.18, dx: 0, lie: false }
    case 'back':
      // The push: head down behind the thing.
      return way === 'butt' && f.stuck > 0 ? down(0.24, 0.94) : UPRIGHT
    case 'wait':
      if (f.lost) return f.t < WATCHES ? { sy: 1.05, rot: k.face * 0.06, dx: 0, lie: false } : UPRIGHT
      return way === 'butt' && f.t < 0.25 ? down(0.24, 0.94) : f.t < 0.4 && way !== 'watch' ? down(0.16) : UPRIGHT
    default:
      return UPRIGHT
  }
}
