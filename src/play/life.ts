/**
 * What the companion does of its own accord: the runner of `habits.ts`.
 *
 * It feels the wind on its fur every step (`kinlife.ts`), makes up its mind at most once every few seconds, and walks
 * its own legs through the script: the same walker, air, water and loose things as everybody else. It never says a
 * word and it opens nothing. A child who is busy, or walks off, has missed nothing and is asked for nothing: the kin
 * trots after them.
 *
 * It has the body only when nothing above it does (the order is in the play view's `step`), and it hands the body on
 * with the place and the speed it has.
 *
 * Nothing here is saved but the minute an idea first worked out in front of the child, and that is the view's to write.
 */
import { distance, home, type Point } from '../land'
import type { Explained } from '../field/teach'
import type { Id } from '../game'
import type { Vec } from '../physics/num'
import { clamp, relax } from '../physics/num'
import { shelterFactor } from '../physics/air'
import { tagged } from '../physics/shows'
import { AIR, G_BODY } from '../physics/units'
import { KIN_FOLLOW, hopStart, type Hop } from '../physics/walker'
import { MIND } from './calm'
import {
  CALM_AFTER,
  CLOCK_REACH,
  DOOR_REACH,
  LEE_REACH,
  RIVER_REACH,
  ROCK_REACH,
  WARM_FROM,
  WARM_REACH,
  habitDue,
  inPlace,
  inReach,
  knownBy,
  leeSpot,
  planHabit,
  sunkIn,
  workedOut,
  type HabitCtx,
  type HabitId,
  type LeeSpot,
  type LifeStep,
} from './habits'
import { GUST_FROM, KIN_Z, UPRIGHT, braced, freshBody, gusty, stepBody, type Body, type Pose } from './kinlife'
import { TROT_HOP, doorStep, hopUp, legsFrom, lookAt, walk, type Legs } from './legs'
import { HAND } from './seeds'
import type { Clock, Seed } from './types'
import type { PlayEnv } from './view'
import { climb } from './show'
import { downwind } from './wind'

export interface LifeHost {
  explained: () => readonly Explained[] | undefined
  /** The first times: `play.habits`. */
  done: () => Record<string, number>
  /** A thing to be seen may begin; it has; it is over (src/play/calm.ts). */
  mayBegin: (env: PlayEnv) => boolean
  begun: (id: HabitId, env: PlayEnv) => void
  over: () => void
  /** An idea of the child's worked out for the first time, in view of them. */
  remembered: (kin: Id, id: HabitId, at: Point) => void
  minute: () => number
  damp: (env: PlayEnv) => boolean
  /** How much warmer sunlit rock is than grass now, K. */
  warmer: () => number
  clockNear: (env: PlayEnv, at: Point, within: number, fit?: (c: Clock) => boolean) => Clock | undefined
  /** Where the seeds of a clock would come down now. */
  guess: (c: Point, env: PlayEnv) => Point
  bend: (env: PlayEnv) => HabitCtx['bend']
  /** Shakes up to `n` seeds off a head, as the kin's own. Returns their numbers. */
  shake: (env: PlayEnv, c: Clock, n: number, tag: string) => number[]
  /** Takes one seed from a head. */
  pluck: (env: PlayEnv, c: Clock) => void
  seed: (env: PlayEnv, at: Point, h: number, tag?: string) => number
  seeds: () => readonly Seed[]
  /** It has caught this seed out of the air. */
  snap: (env: PlayEnv, s: Seed) => void
  /** The nearest thing that floats, lying about and not at the child's feet; and what a mouth can do with it. */
  floats: (at: Point, within: number, env: PlayEnv) => { id: number; at: Point } | undefined
  lift: (id: number) => boolean
  carry: (id: number, at: Point, z: number) => void
  toss: (env: PlayEnv, id: number, to: Point, tag: string) => boolean
  letFall: (env: PlayEnv, id: number) => void
  sound: (s: 'chirp' | 'purr' | 'pick') => void
  glad: (at: Point) => void
  seen: (env: PlayEnv, p: Point, pad: number) => boolean
  /** How high off the ground the companion is now, and how fast it is going up. */
  leap: () => Hop
  /** What is over its head and under its belly: leaves that keep the rain off, and the warmth of the ground, K. */
  shelter: (env: PlayEnv, at: Point) => boolean
  groundK: (env: PlayEnv, at: Point) => number
  /** It lies down in the course of its own day. */
  lying: () => boolean
}

interface Live {
  id: HabitId
  kin: Id
  taught: boolean
  first: boolean
  /** It went where one goes in a thunderstorm, and not where it was told. */
  storm: boolean
  plan: LifeStep[]
  i: number
  stepAge: number
  age: number
  legs: Legs
  since: number
  mine: Set<number>
  /** The place it left, and what a body there would feel: how the kin knows that the gust is over, and that it was right. */
  left: Point
  there: Body
  calmed: number
  lee?: LeeSpot
  /** What it has in its mouth. */
  mouth?: { seed: true } | { loose: number }
  hops: number
  /** The top of a rock it has hopped onto, or is hopping onto; and the ground it left for that. */
  perch?: { x: number; y: number; top: number; foot: Point; up: boolean }
  worked: boolean
  /** The child has come and sits by it. */
  company: boolean
  /** Seconds since its seed rose, or since it saw there was no more to see. */
  saw?: number
  /** Seconds the child has been walking away. */
  alone: number
}

/** The kin gives up what it does when the child is this far off, and sooner when they walk away. */
const AWAY = 190
const WALKED = 110
/** How near a kin must be to a thing to take it, and to a clock. */
const TAKE = 16
const TOUCH = 48
/** It leaps for one of its seeds that comes past this near and this low. */
const SNAP = 13
const SNAP_H = 20
/** Seconds it holds a seed over the rock at most, for a lull. */
const LULL = 8
/** The rocks have all been looked at in this many seconds. */
const TURNS = 6
const LYING: Pose = { sy: 0.72, rot: 0, dx: 0, lie: true }
const SITTING: Pose = { sy: 0.9, rot: 0, dx: 0, lie: false, sits: true }
const BOWED: Pose = { sy: 0.86, rot: 0, dx: 0, lie: false }

export function createLife(host: LifeHost) {
  let live: Live | undefined,
    body: Body | undefined,
    /** Whose body that is. */
    who: Id | undefined,
    /** The sim second a gust was last felt, and the last change of mind. */
    gustAt = -1e9,
    mindAt = -1e9,
    tick = 0,
    turn = 0,
    heroWas: Point | undefined,
    heroSpeed = 0,
    aim: Pose = UPRIGHT,
    bracing = false,
    /** The lee as it was last looked for: it is not looked for twice in a second. */
    leeAt = -1e9,
    lee: LeeSpot | undefined,
    known: ReturnType<typeof knownBy> = {}
  const last: Partial<Record<HabitId | 'any', number>> = {}

  // ---------- what there is ----------

  function findLee(env: PlayEnv, from: Point): LeeSpot | undefined {
    if (env.sim - leeAt < 1) return lee
    leeAt = env.sim
    lee = undefined
    const all = env.ground?.shelter
    if (!all) return undefined
    const down = downwind(env.sky.weather.windFrom),
      near = all.filter((s) => Math.abs(s.x - from.x) < 260 && Math.abs(s.y - from.y) < 260),
      // The share of the wind the trees and rocks let through: the same law as the air itself (src/physics/air.ts). A
      // passing front is left out of it, or the still place would only be where the front has not got to.
      speed = (x: number, y: number) => {
        let least = 1
        for (const s of near) least = Math.min(least, shelterFactor(x, y, down, s))
        return least
      },
      clear = env.ground!.clear,
      tried = near
        .map((s) => ({ s, d: distance(s, from) - s.r }))
        .filter((q) => q.d <= LEE_REACH)
        .sort((a, b) => a.d - b.d)
        .slice(0, 9)
        .map((q) => q.s)
    lee =
      leeSpot(speed, tried, from, down, // Down to the feet: two sitting there are for the child to see.
        (x, y) => distance({ x, y }, from) <= LEE_REACH + 30 && clear(x, y, true) && clear(x, y + 6, true),
      ) ?? undefined
    return lee
  }
  const findDoor = (env: PlayEnv, from: Point) => (distance(home, from) > DOOR_REACH ? undefined : doorStep(env.open))
  function findRock(env: PlayEnv, from: Point): HabitCtx['rock'] {
    const rocks = env.ground?.rocks ?? [],
      warmer = host.warmer(),
      low = env.sky.sun.elevation < 2,
      down = downwind(env.sky.weather.windFrom)
    let best: HabitCtx['rock'],
      least = Infinity
    for (const [i, r] of rocks.entries()) {
      const d = distance(r, from)
      if (d >= least || d > (low ? WARM_REACH : ROCK_REACH) || !stands(env, r)) continue
      if (low) {
        least = d
        best = { x: r.x, y: r.y, rise: 0, warmer }
        continue
      }
      if (i % TURNS !== turn % TURNS) continue
      const rise = env.fields.rise(r.x, r.y, HAND / AIR)
      if (rise * AIR < 3.5) continue
      // Let go a little upwind of the middle, so that the seed has the whole of the warm rock to cross.
      const at = [1, 0.5, 0].map((k) => ({ x: r.x - down.x * r.r * k, y: r.y - down.y * r.r * k })).find((p) => climb(() => env.fields, p) >= 6)
      if (!at) continue
      least = d
      best = { ...at, rise, warmer }
    }
    return best
  }
  /** Feet can get to the near side of the rock, and the kin is seen there. */
  const stands = (env: PlayEnv, r: Point & { r: number }) => {
    const clear = env.ground?.clear ?? env.clear
    return clear(r.x, r.y + r.r * 0.6 + 4) || clear(r.x, r.y + r.r + 4)
  }

  function context(env: PlayEnv, force = false): HabitCtx {
    const kin = { x: env.partner.x, y: env.partner.y },
      found: Record<string, unknown> = {}
    const once = <T>(key: string, find: () => T): T => {
      if (!(key in found)) found[key] = find()
      return found[key] as T
    }
    const clock = () =>
      once('clock', () => {
        const fit = (c: Clock) => {
          const p = host.guess(c, env)
          return env.open(p.x, p.y) && distance(p, c) > 24 && host.seen(env, c, -10)
        }
        const c = host.clockNear(env, kin, Math.max(CLOCK_REACH.rise, CLOCK_REACH.downwind), fit)
        return c && { x: c.x, y: c.y }
      })
    return {
      t: env.sim,
      minute: host.minute(),
      hero: { x: env.hero.x, y: env.hero.y },
      heroSpeed,
      kin,
      inView: host.seen(env, kin, -16),
      daylight: env.sky.daylight,
      low: env.sky.sun.elevation < 2,
      damp: host.damp(env),
      thunder: env.sky.weather.thunder,
      gust: force || (!!body && gusty(body, env.sky.weather.windSpeed)),
      calmed: env.sim - gustAt,
      down: downwind(env.sky.weather.windFrom),
      get lee() {
        // Never a tree, nor anything else that stands up, while there is thunder about.
        return env.sky.weather.thunder ? undefined : once('lee', () => findLee(env, kin))
      },
      get door() {
        return once('door', () => findDoor(env, kin))
      },
      get clock() {
        return clock()
      },
      get guess() {
        const c = clock()
        return c && host.guess(c, env)
      },
      get rock() {
        return once('rock', () => findRock(env, kin))
      },
      get bend() {
        return once('bend', () => host.bend(env))
      },
      get floats() {
        return once('floats', () => host.floats(kin, RIVER_REACH.float, env))
      },
      get tender() {
        return once('tender', () => host.mayBegin(env))
      },
    }
  }

  // ---------- beginning and ending ----------

  function start(id: HabitId, taught: boolean, first: boolean, ctx: HabitCtx, env: PlayEnv): boolean {
    const plan = planHabit(id, taught, first, ctx)
    if (!plan || (plan.length === 1 && plan[0].do === 'ears')) return false
    last[id] = env.sim
    if (id !== 'show-lee') last.any = env.sim
    mindAt = env.sim
    live = {
      id,
      kin: env.lead!,
      taught,
      first,
      storm: id === 'show-lee' && ctx.thunder,
      plan,
      i: 0,
      stepAge: 0,
      age: 0,
      legs: legsFrom(env, env.hero.x >= env.partner.x ? 1 : -1, host.leap()),
      since: env.sim,
      mine: new Set(),
      left: { x: env.partner.x, y: env.partner.y },
      there: { ...(body ?? freshBody()) },
      calmed: 0,
      lee: id === 'show-lee' && !ctx.thunder ? ctx.lee : undefined,
      hops: 0,
      worked: false,
      company: false,
      alone: 0,
    }
    if (first) host.begun(id, env)
    return true
  }
  /** The body is wanted for something else, or this is over. What it carries falls where it is. */
  function stop(env?: PlayEnv) {
    const l = live
    if (!l) return
    live = undefined
    if (l.first) host.over()
    if (!env) return
    mindAt = env.sim
    if (!l.mouth) return
    if ('loose' in l.mouth) host.letFall(env, l.mouth.loose)
    else host.seed(env, mouthOf(l.legs), HAND * 0.6)
  }

  const mouthOf = (b: Legs): Point => ({ x: b.x + b.face * 9, y: b.y + 1 })
  const factsOf = (l: Live, env: PlayEnv) =>
    env.log.since(l.since).filter((f) => f.by === 'kin' && l.mine.has(f.id) && tagged(f, l.id))

  function next(l: Live) {
    l.i++
    l.stepAge = 0
    l.hops = 0
    l.saw = undefined
    l.legs.route = undefined
  }

  /** What the child told it came true. The first time, with the child looking on, that is a thing to be glad about. */
  function judge(l: Live, env: PlayEnv) {
    if (l.worked || l.storm) return
    const b = l.legs,
      sits = l.plan[l.i]?.do === 'lie'
    // The lee and the warm rock are felt only once it sits there.
    if ((l.id === 'show-lee' || l.id === 'rockHeat') && !(sits && l.stepAge > 1)) return
    const warm = l.id === 'rockHeat' ? (l.perch?.up ? host.warmer() : 0) : 0
    if (!workedOut(l.id, factsOf(l, env), { felt: body!.felt, openHere: l.there.felt, warmer: warm })) return
    l.worked = true
    if (!l.taught || !l.first || !host.seen(env, b, 0)) return
    host.remembered(l.kin, l.id, b)
    host.glad(b)
    host.sound('chirp')
    if (!l.perch) hopUp(b, 9)
  }

  // ---------- on top of a rock ----------

  /** The rock at a place, if it is one that can be lain on. */
  const rockAt = (env: PlayEnv, p: Vec) =>
    env.ground?.rocks.find((r) => r.top !== undefined && distance(r, p) <= r.r * 1.1)

  /** One step of the hop onto the rock or down from it. True once it is over. */
  function hopTo(l: Live, to: Point, z: number, dt: number): boolean {
    const b = l.legs,
      d = distance(b, to)
    if (l.hops === 0) {
      l.hops = 1
      b.leap.vz = hopStart(Math.max(z, b.leap.z) - b.leap.z + 7)
      // It is there as it comes down.
      const v = b.leap.vz,
        time = (v + Math.sqrt(Math.max(0, v * v - 2 * G_BODY * (z - b.leap.z)))) / G_BODY
      b.vel = { vx: (to.x - b.x) / time, vy: (to.y - b.y) / time }
      if (d > 3) b.face = to.x > b.x ? 1 : -1
    }
    b.x += b.vel.vx * dt
    b.y += b.vel.vy * dt
    b.leap.vz -= G_BODY * dt
    b.leap.z += b.leap.vz * dt
    if (b.leap.vz > 0 || b.leap.z > z) return false
    Object.assign(b, { x: to.x, y: to.y })
    b.leap.z = z
    b.leap.vz = b.vel.vx = b.vel.vy = 0
    l.hops = 0
    return true
  }

  // ---------- one step of the script ----------

  function running(l: Live, dt: number, env: PlayEnv, ctx: { gust: boolean }) {
    const b = l.legs,
      s = l.plan[l.i]
    if (!s) return stop(env)
    if (s.do === 'go') {
      race(l, env)
      if (!walk(b, s.to, env, dt) && l.stepAge < 12) return
      return next(l)
    }
    if (s.do === 'lie') return lying(l, s, dt, env, ctx)
    walk(b, undefined, env, dt)
    switch (s.do) {
      case 'look':
        lookAt(b, s.at === 'hero' ? env.hero : s.at)
        if (l.stepAge >= s.s) next(l)
        return
      case 'hop':
        lookAt(b, env.hero)
        if (b.leap.z > 0 || b.leap.vz > 0) return
        if (l.hops++ >= s.n) return next(l)
        return hopUp(b, 7)
      case 'take': {
        if (l.stepAge < 0.3) return
        // It really is there, and nobody else has picked it up in the meantime.
        const lay = l.plan[l.i - 1]
        if ((lay?.do === 'go' && distance(b, lay.to) > TAKE) || !host.lift(s.id)) return stop(env)
        l.mouth = { loose: s.id }
        host.sound('pick')
        return next(l)
      }
      case 'pluck': {
        lookAt(b, s.at)
        if (l.stepAge < 0.4) return
        // The wind may have emptied it on the way there.
        const c = distance(b, s.at) <= TOUCH ? host.clockNear(env, s.at, 12) : undefined
        if (!c) return stop(env)
        host.pluck(env, c)
        l.mouth = { seed: true }
        return next(l)
      }
      case 'shake': {
        lookAt(b, s.at)
        if (l.stepAge < 0.35) return
        const c = distance(b, s.at) <= TOUCH ? host.clockNear(env, s.at, 12) : undefined
        if (!c) return stop(env)
        hopUp(b, TROT_HOP + 2)
        for (const n of host.shake(env, c, 3, s.tag)) l.mine.add(n)
        return next(l)
      }
      case 'drop': {
        // It holds the seed until the air over the rock goes up as it should, or for as long as it can wait.
        if (l.stepAge < 0.4 || (l.stepAge < LULL && l.stepAge % 0.2 >= dt)) return
        if (l.stepAge < LULL && climb(() => env.fields, s.at, 7) < 7) return
        if (distance(b, s.at) > TOUCH) return stop(env)
        l.mouth = undefined
        l.mine.add(host.seed(env, s.at, s.h, s.tag))
        return next(l)
      }
      case 'toss': {
        lookAt(b, s.to)
        if (l.stepAge < 0.45) return
        const m = l.mouth
        if (!m || !('loose' in m) || !host.toss(env, m.loose, s.to, s.tag)) return stop(env)
        l.mine.add(m.loose)
        l.mouth = undefined
        hopUp(b, TROT_HOP + 3)
        return next(l)
      }
      case 'until': {
        race(l, env)
        const facts = factsOf(l, env),
          got = facts.filter((f) => f.kind === s.fact || (s.fact === 'landed' && (f.kind === 'left' || f.kind === 'caught'))).length,
          mine = host.seeds().filter((q) => l.mine.has(q.n))
        if (mine[0]) lookAt(b, mine[0])
        if (l.id === 'show-rise') {
          const up = got >= s.count,
            down = !mine.length
          if (!up && !down && l.stepAge < s.timeout) return
          if (l.saw === undefined) {
            l.saw = l.stepAge
            if (up) hopUp(b, 11)
          }
          // It rose: up after it with the whole head for a while, and that was all it wanted. It fell: a look at the sky.
          if (l.stepAge - l.saw < (up ? 2.4 : 1.2)) return
          return up ? stop(env) : next(l)
        }
        if (got < s.count && l.stepAge < s.timeout) return
        return next(l)
      }
      default:
        next(l)
    }
  }

  /** Its own seeds are the best to chase: it leaps for any that comes past. */
  function race(l: Live, env: PlayEnv) {
    if (l.id !== 'show-downwind') return
    const b = l.legs
    for (const s of host.seeds())
      if (l.mine.has(s.n) && s.age > 0.9 && s.h < SNAP_H && distance(s, b) < SNAP) {
        hopUp(b, 11)
        if (Math.abs(s.h - b.leap.z) < 12) return host.snap(env, s)
      }
  }

  function lying(l: Live, s: LifeStep & { do: 'lie' }, dt: number, env: PlayEnv, ctx: { gust: boolean }) {
    const b = l.legs,
      rock = s.until === 'cool' && l.taught ? rockAt(env, s.at) : undefined
    if (rock && !l.perch) l.perch = { x: rock.x, y: rock.y + 1, top: rock.top!, foot: { x: b.x, y: b.y }, up: false }
    if (l.perch && !l.perch.up) {
      l.stepAge = 0
      if (l.hops === 0 && Math.hypot(b.vel.vx, b.vel.vy) > 20) return void walk(b, undefined, env, dt)
      if (hopTo(l, l.perch, l.perch.top, dt)) l.perch.up = true
      return
    }
    if (!l.perch) walk(b, undefined, env, dt)
    lookAt(b, env.hero)
    // The child steps into the still air, or sits down by the rock: that is the best of it.
    const near = l.lee ? inPlace(l.lee, env.hero) || distance(env.hero, b) < 22 : distance(env.hero, b) < 34,
      with0 = near && !env.moving
    if (with0 && !l.company) {
      host.sound('purr')
      if (!l.perch) hopUp(b, 5)
      if (l.first) host.glad(b)
    }
    l.company = with0
    const over =
      s.until === 'calm'
        ? !ctx.gust && l.calmed >= CALM_AFTER && (l.storm ? !env.sky.weather.thunder : !l.company)
        : l.id === 'rockHeat' && l.taught && host.warmer() < WARM_FROM
    // In the place it chose it stays for as long as the child sits there with it.
    const stays = l.company && l.taught && (l.id === 'show-lee' || l.id === 'rockHeat')
    if ((l.stepAge >= s.max && !stays) || over) leave(l, env)
  }

  /** It gets up. From a rock it hops down first, to the ground it came from. */
  function leave(l: Live, env: PlayEnv) {
    if (!l.perch) return stop(env)
    if (l.i < l.plan.length) {
      l.i = l.plan.length
      l.hops = 0
    }
  }

  // ---------- one step ----------

  /**
   * One fixed step. `free`: nothing above it in the order wants the body. `idle`: nor is it after a seed. A gust is
   * not a time to run after what the wind shook loose, so a walk to the lee needs only the first.
   */
  function step(dt: number, env: PlayEnv, free: boolean, idle: boolean) {
    if (heroWas && dt > 0) {
      const d = distance(heroWas, env.hero)
      // A hero that was put somewhere has not run there.
      heroSpeed = relax(heroSpeed, d < 20 ? d / dt : 0, 0.12, dt)
    }
    heroWas = { x: env.hero.x, y: env.hero.y }
    if (!env.lead || env.lead !== who) {
      if (live) stop(env)
      who = env.lead
      body = undefined
      // Known from the first moment: a page may open with a clock in the child's hand.
      known = env.lead ? knownBy(host.explained(), env.lead) : {}
      if (!env.lead) {
        aim = UPRIGHT
        bracing = false
        return
      }
    }
    const at = live?.legs ?? env.partner,
      blows = (p: Point) => {
        const w = env.fields.wind(p.x, p.y, KIN_Z)
        return Math.hypot(w.x, w.y)
      },
      wind = blows(at),
      open = env.sky.weather.windSpeed
    body ??= freshBody(wind)
    stepBody(body, feel(wind, live, env), dt)
    const gust = gusty(body, open)
    if (gust) gustAt = env.sim

    // From the top of a rock it hops down before anything else has the body. Only a battle or a moment does not wait.
    if (live && (env.hold || (!free && !live.perch))) stop(env)
    else if (live && !free && live.i < live.plan.length) leave(live, env)
    const l = live
    if (l) {
      l.age += dt
      l.stepAge += dt
      stepBody(l.there, feel(blows(l.left), l, env), dt)
      const still = gusty(l.there, open) || l.there.felt >= Math.max(GUST_FROM, 1.25 * l.there.usual)
      l.calmed = still ? 0 : l.calmed + dt
      // Thunder: whatever it was told about the lee, it is out from under that tree.
      if (l.id === 'show-lee' && !l.storm && env.sky.weather.thunder) {
        stop(env)
        start('show-lee', l.taught, false, context(env, true), env)
      } else {
        const off = distance(env.hero, l.legs)
        // Pressed up against the child in a storm, it goes where they go.
        l.alone = env.moving && off > (l.storm && distance(home, l.legs) > 90 ? 40 : WALKED) ? l.alone + dt : 0
        if (off > AWAY && !l.perch) stop(env)
        else if (l.i >= l.plan.length && l.perch) {
          if (hopTo(l, l.perch.foot, 0, dt)) {
            l.perch = undefined
            stop(env)
          }
        } else if (l.alone > 0.8 || off > AWAY) leave(l, env)
        else {
          running(l, dt, env, { gust: still })
          if (live) judge(l, env)
        }
        const mouth = live?.mouth
        if (mouth && 'loose' in mouth) host.carry(mouth.loose, mouthOf(l.legs), 8 + l.legs.leap.z)
      }
    } else if (free && !env.hold && !env.noticing && (tick += dt) >= (gust ? 0.25 : 1)) {
      tick = 0
      turn++
      known = knownBy(host.explained(), env.lead)
      if (env.sim - mindAt >= MIND && distance(env.hero, env.partner) <= AWAY) {
        const due = habitDue(known, host.done(), env.lead, last, context(env))
        if (due && (idle || due.id === 'show-lee')) start(due.id, due.taught, due.first, context(env), env)
      }
    }

    // How it holds itself.
    // Once down against a gust it stays so until the front has really gone by.
    bracing = !live && (gust || (bracing && body.felt >= 1.2 * body.usual)) && heroSpeed < 20 && !env.hold && free && idle
    aim = wanted(env)
  }
  /** What reaches the body now, whoever moves it. */
  const feel = (wind: number, l: Live | undefined, env: PlayEnv) => {
    const at = l?.legs ?? env.partner,
      v = l?.legs.vel ?? env.partnerVel ?? { vx: 0, vy: 0 },
      lying = l ? l.plan[l.i]?.do === 'lie' : host.lying()
    return {
      speed: Math.hypot(v.vx, v.vy),
      top: KIN_FOLLOW.top,
      wind,
      groundK: lying ? (l?.perch?.up ? host.warmer() : host.groundK(env, at)) : 0,
      lying,
      rain: env.sky.weather.rain,
      covered: env.sky.weather.rain > 0 && host.shelter(env, at),
    }
  }

  /** The pose it is on its way to. */
  function wanted(env: PlayEnv): Pose {
    const l = live
    if (!l) {
      if (!bracing) return UPRIGHT
      const w = env.fields.wind(env.partner.x, env.partner.y, KIN_Z)
      return braced(w.x, Math.hypot(w.x, w.y))
    }
    const s = l.plan[l.i],
      b = l.legs
    if (!s) return UPRIGHT
    if (s.do === 'lie') {
      if (l.perch && !l.perch.up) return UPRIGHT
      // Beside the child it leans on them.
      const to = l.company ? (env.hero.x > b.x ? 1 : -1) : 0,
        base = s.until === 'cool' ? LYING : SITTING
      return to ? { ...base, rot: 0.13 * to, dx: 2 * to } : base
    }
    if (s.do === 'take' || s.do === 'pluck') return BOWED
    if (s.do === 'until' && l.id === 'show-rise') {
      // Its whole head goes up with the seed.
      const q = host.seeds().find((x) => l.mine.has(x.n)),
        up = q ? clamp((q.h + 14 - distance(q, b) * 0.1) / 60, 0, 1) : 0.8
      return { sy: 1 + 0.06 * up, rot: -b.face * 0.26 * up, dx: 0, lie: false }
    }
    return UPRIGHT
  }

  return {
    step,
    get on() {
      return !!live
    },
    /** It is on top of a rock, and has to hop down before anything else can have the body. */
    get up() {
      return !!live?.perch
    },
    down: (env: PlayEnv) => void (live && leave(live, env)),
    get legs() {
      return live?.legs
    },
    /** The idea has become this kin's own. */
    knows: (id: HabitId) => sunkIn(known, id, host.minute()),
    /** How it wants to hold itself now, and whether it stands braced against a gust with its ears flying. */
    get aim() {
      return aim
    },
    get bracing() {
      return bracing
    },
    /** The body itself, for whoever else lives in it (`day.ts`). */
    feels: () => body,
    /** The seed it carries, for the view to draw. */
    carries: (): Point | undefined => (live?.mouth && 'seed' in live.mouth ? mouthOf(live.legs) : undefined),
    /**
     * For the checks and playtest links: this one now, with all the waiting done. False when its place is not in
     * reach, or when there is nothing for this kin to go and do.
     */
    force(id: HabitId, env: PlayEnv): boolean {
      if (!env.lead || env.hold) return false
      if (env.lead !== who) {
        who = env.lead
        body = undefined
      }
      known = knownBy(host.explained(), env.lead)
      leeAt = -1e9
      const taught = !!known[id],
        first = taught && host.done()[`${env.lead}:${id}`] === undefined && !(id === 'show-lee' && env.sky.weather.thunder)
      // Every rock is asked, and not only those whose turn it is.
      for (let i = 0; i < TURNS; i++) {
        turn++
        const ctx = context(env, true)
        if (!inReach(id, taught, ctx) || !planHabit(id, taught, first, ctx)) continue
        stop(env)
        return start(id, taught, first, ctx, env)
      }
      return false
    },
    state: () => {
      const l = live
      return l
        ? { id: l.id, first: l.first, taught: l.taught, step: l.i, do: l.plan[l.i]?.do, x: l.legs.x, y: l.legs.y, worked: l.worked, storm: l.storm, company: l.company, up: !!l.perch?.up, best: l.lee?.best, left: l.left }
        : undefined
    },
    body: () => body && { ...body, gust: gustAt, bracing },
  }
}
export type LifeRunner = ReturnType<typeof createLife>
