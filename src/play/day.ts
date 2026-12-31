/**
 * The day of the companion: runs what it likes to do (`kinlife.ts`) and its games with what the child throws
 * (`romp.ts`) on the body that walks beside the child.
 *
 * It is the last in the line for that body but for following (the order is in the play view's `step`). It takes the
 * body over where it is, at the speed it has, and hands it on the same way. While the kin only follows or stands by,
 * the world walks it as it always did, and this keeps nothing.
 *
 * Nothing here is saved. A kin that has been alone for a minute or for a year does the same when the page opens, and
 * nothing ever says how long it was.
 */
import { distance, home, onBridge, type Point } from '../land'
import type { Id } from '../game'
import type { Hop } from '../physics/walker'
import { DOOR_REACH, NEAR_CHILD } from './habits'
import { doorStep } from './legs'
import {
  CROWN_REACH,
  LEASH,
  SIT_AFTER,
  SLEEP_AFTER,
  STRAY,
  TOUCHING,
  TOY_REACH,
  UPRIGHT,
  clearRun,
  freshLife,
  greet,
  poseOf,
  shiver,
  prance,
  stepLife,
  type Body,
  type Life,
  type LifeEvent,
  type LifeWorld,
  type Pose,
} from './kinlife'
import type { LooseThing } from './loose'
import { WAYS, comesDown, fetchPose, freshFetch, stepFetch, type Fetch, type FetchEvent } from './romp'
import type { Emote } from './shy'
import type { PlayEnv } from './view'

export interface DayHost {
  rand: () => number
  /** What its body feels now (it is stepped in `life.ts`). */
  body: () => Body | undefined
  /** How high off the ground the companion is, whoever has its body. */
  leap: () => Hop
  /** The child, or the page, has something in hand. */
  handsFull: () => boolean
  /** The kin has something of its own to show the child, and waits beside them for it: no rock and no tree draws it off. */
  waits?: (env: PlayEnv) => boolean
  sound: (s: 'chirp' | 'purr' | 'pick' | 'shake' | 'skid' | 'tok' | 'catch') => void
  /** It sings the call of its kind. */
  call: (id: Id) => void
  glad: (at: Point) => void
  dust: (at: Point, n: number) => void
  drips: (at: Point) => void
  ring: (at: Point) => void
  zed: (at: Point) => void
  /** Something meant to be seen may begin; it has; it is over. */
  mayAsk: (env: PlayEnv) => boolean
  begun: (env: PlayEnv) => void
  over: () => void
  /** How much warmer sunlit rock is than the air, K. */
  rockK: () => number
  /** The loose things, and what a mouth can do with them. */
  thing: (id: number) => LooseThing | undefined
  near: (at: Point, within: number, fit: (t: LooseThing) => boolean) => LooseThing | undefined
  lift: (id: number, underway?: boolean) => boolean
  carry: (id: number, at: Point, z: number) => void
  letFall: (env: PlayEnv, id: number) => void
  toss: (env: PlayEnv, id: number, to: Point) => void
  water: (x: number, y: number) => boolean
  /** A seed is floating by, near enough to be more interesting than anything else. */
  seedNear: (at: Point) => boolean
  seen: (env: PlayEnv, p: Point, pad: number) => boolean
}

/** Nothing within this far of the step of the cottage is for a kin to take. */
export const STEP_NEAR = 70
/** Two pebbles this close together are something a child is building. */
const STACKED = 16
/** A throw that comes down nearer than this to the child is no throw. */
const TOSSED = 34
/** The longest throw there is ends within this. */
const FAR = 440
/** Seconds after it has met the child, been stroked or given a thing back in which it only has eyes for the child. */
const DEVOTED = 9
/** Its lids hang for this many seconds before it sleeps. */
const DROWSY = 14
/** How long a stroke is felt. */
const STROKED = 1.3
/** The places it knows of are looked for again after this many seconds. */
const LOOK_AGAIN = 0.5

export function createDay(host: DayHost) {
  let k: Life | undefined,
    who: Id | undefined,
    f: Fetch | undefined,
    /** What it has in its mouth, at its nose or under it. */
    mouth: number | undefined,
    toy: number | undefined,
    asking = false,
    pride = false,
    /** The child has met it since the page opened. */
    met = false,
    strokeAt = -1e9,
    /** The sim second it last met the child, was stroked, or gave a thing back. */
    nearAt = -1e9,
    emote: { kind: Emote; left: number } | undefined,
    lookedAt = -1e9,
    places: Pick<LifeWorld, 'crown' | 'door' | 'rock' | 'toy' | 'side'> = {},
    still = 0,
    speed = 0,
    zed = 0,
    wash = 0,
    was: Point | undefined,
    /** Nothing above it in the order had the body in the last step. */
    able = false

  const free = (env: PlayEnv) => (x: number, y: number) => env.open(x, y) || onBridge(x, y)
  const watching = () => !!f && WAYS[who!] === 'watch' && f.phase === 'wait' && !f.to && !f.lost
  const playing = () => !!f && !watching()
  const felt = (env: PlayEnv) => env.sim - strokeAt < STROKED
  /** It has just met the child, been stroked or brought something back: no seed on the wind and no warm rock draws it off. */
  const devoted = (t: number) => !!k && !playing() && t - nearAt < DEVOTED
  const own = () => !!k && (playing() || (k.act !== 'follow' && k.act !== 'idle'))
  /** On the step of the cottage, or part of something. */
  const leave = (p: Point, id?: number) =>
    distance(p, { x: home.x - 16, y: home.y + 16 }) < STEP_NEAR ||
    !!host.near(p, STACKED, (q) => q.id !== id && q.kind === 'pebble' && q.moved && host.thing(id ?? -1)?.kind === 'pebble')

  // ---------- what there is ----------

  /** A place where all of it is seen, with not even flowers in front of its feet. */
  const whole = (env: PlayEnv, x: number, y: number) => env.clear(x, y) && (env.ground?.clear(x, y, true) ?? true)

  /** A dry place under leaves: beside the trunk, a little in front of it, with room left on the other side. */
  function crown(env: PlayEnv, k: Life): Point | undefined {
    let best: Point | undefined,
      least = CROWN_REACH
    for (const t of env.ground?.trees ?? []) {
      if (t.porosity > 0.5 || distance(t, k) > CROWN_REACH + 30 || distance(t, env.hero) > STRAY) continue
      for (const side of k.x <= t.x ? [-1, 1] : [1, -1]) {
        const p = { x: t.x + side * (t.r + 9), y: t.y + 7 },
          d = distance(p, k)
        if (d < least && whole(env, p.x, p.y)) {
          least = d
          best = p
          break
        }
      }
    }
    return best
  }
  const underLeaves = (env: PlayEnv, p: Point) =>
    (env.ground?.trees ?? []).some((t) => t.porosity <= 0.5 && Math.abs(p.x - t.x) < t.r + 22 && Math.abs(p.y - t.y) < t.r + 22)
  /** Beside a rock that the Sun has warmed, on the side the kin comes from. */
  function rock(env: PlayEnv, k: Life): LifeWorld['rock'] {
    const warmer = host.rockK()
    if (warmer < 0.3) return undefined
    let best: LifeWorld['rock'],
      least = TOY_REACH
    for (const r of env.ground?.rocks ?? []) {
      if (distance(r, env.hero) > TOY_REACH || distance(r, k) > TOY_REACH + 20) continue
      for (const [x, y] of [
        [r.x, r.y + r.r * 0.6 + 4],
        [r.x - r.r - 3, r.y + 4],
        [r.x + r.r + 3, r.y + 4],
      ]) {
        const d = distance({ x, y }, k)
        if (d < least && whole(env, x, y)) {
          least = d
          best = { x, y, warmer }
        }
      }
    }
    return best
  }
  /** Beside the child, on the side it is on already unless a tree would hide it there. */
  function seenSide(env: PlayEnv, k: Life): 1 | -1 | undefined {
    const on = k.x >= env.hero.x ? 1 : -1
    return ([on, -on] as (1 | -1)[]).find((s) => env.clear(env.hero.x + s * TOUCHING, env.hero.y + 1))
  }
  /** A stick or a cone that lies about, with an open run to it. What is at the feet of the child is theirs to pick up. */
  function toyNear(env: PlayEnv, k: Life) {
    const open = free(env),
      q = host.near(
        env.hero,
        TOY_REACH,
        (q) =>
          q.state === 'rest' && (q.kind === 'cone' || q.kind === 'stick') && distance(q, env.hero) > TOSSED && open(q.x, q.y) && !leave(q, q.id) && clearRun(k, q, open),
      )
    return q && { id: q.id, x: q.x, y: q.y }
  }

  /** Where it goes in thunder, if that is near enough to the child: no farther than it would follow them anyway. */
  function porch(env: PlayEnv, k: Life): Point | undefined {
    const p = distance(home, k) <= DOOR_REACH ? doorStep(free(env)) : undefined
    return p && distance(p, env.hero) <= NEAR_CHILD ? p : undefined
  }
  function worldOf(env: PlayEnv, k: Life): LifeWorld {
    const sky = env.sky,
      open = free(env)
    if (env.sim - lookedAt >= LOOK_AGAIN) {
      lookedAt = env.sim
      const calm = k.act === 'idle' || k.act === 'follow' || k.act === 'sit' || k.act === 'lean'
      // A place it is at stays its place, for as long as that is one.
      places = {
        crown:
          sky.weather.rain > 0 && !sky.weather.thunder && !host.waits?.(env)
            ? k.act === 'cover' && places.crown && underLeaves(env, places.crown)
              ? places.crown
              : crown(env, k)
            : undefined,
        door: sky.weather.thunder ? porch(env, k) : undefined,
        rock:
          !sky.sunny || host.waits?.(env) || (k.act !== 'bask' && (!calm || devoted(env.sim)))
            ? undefined
            : k.act === 'bask' && places.rock
              ? { ...places.rock, warmer: host.rockK() }
              : rock(env, k),
        side: still >= SIT_AFTER - 1 || sky.weather.thunder ? seenSide(env, k) : undefined,
        toy: calm && host.mayAsk(env) ? toyNear(env, k) : undefined,
      }
    }
    const mine = toy === undefined ? undefined : host.thing(toy),
      there = mine && (mine.state !== 'held' || mouth === toy) && mine.state !== 'float' && mine.state !== 'sunk'
    return {
      t: env.sim,
      id: who!,
      hero: env.hero,
      heroSpeed: speed,
      still,
      rain: sky.weather.rain,
      thunder: sky.weather.thunder,
      daylight: sky.daylight,
      sunny: sky.sunny,
      open,
      grip: (x, y) => env.fields.ground(x, y).grip,
      white: (x, y) => env.fields.ground(x, y).white ?? 0,
      ...places,
      ...(asking ? { toy: there ? { id: mine.id, x: mine.x, y: mine.y } : undefined } : {}),
      mayAsk: !!places.toy,
      covered: underLeaves(env, k),
      ...(env.ground ? { route: (a: Point, b: Point) => env.ground!.route(a, b) } : {}),
      rand: host.rand,
    }
  }

  // ---------- beginning and ending ----------

  const feel = (kind: Emote, left: number) => (emote = { kind, left })
  function drop(env: PlayEnv) {
    if (mouth === undefined) return
    host.letFall(env, mouth)
    mouth = undefined
  }
  function stopAsking() {
    if (!asking) return
    asking = false
    toy = undefined
    host.over()
  }
  /** Something above it in the order wants the body: it lets go of what it holds, and of what it was at. */
  function giveWay(env: PlayEnv) {
    if (!own()) return
    drop(env)
    if (playing()) f = undefined
    stopAsking()
    Object.assign(k!, { act: 'follow', t: 0, s: 0, step: 0, there: false, way: undefined, mouth: false, shake: 0 })
  }

  /** The world walks it, or somebody else does: this only looks on, so as to go on from there. */
  function lookOn(env: PlayEnv, k: Life) {
    const up = host.leap()
    Object.assign(k, { x: env.partner.x, y: env.partner.y, vx: env.partnerVel?.vx ?? 0, vy: env.partnerVel?.vy ?? 0, hop: up.z, vz: up.vz })
  }

  // ---------- what happens ----------

  function lived(e: LifeEvent, env: PlayEnv) {
    const b = k!
    switch (e.kind) {
      case 'called':
        host.call(who!)
        feel('note', 1.1)
        return
      case 'skidded':
        host.sound('skid')
        host.dust(b, env.fields.ground(b.x, b.y).grip <= 0.5 ? 8 : 5)
        return
      case 'arrived':
        nearAt = env.sim
        host.sound('purr')
        feel('heart', 1.5)
        return
      case 'leaned':
        return host.sound('purr')
      case 'shook':
        host.sound('shake')
        return host.drips(b)
      case 'lapped':
        return host.sound('chirp')
      case 'asked':
        return host.sound('chirp')
      case 'took':
        if (!host.lift(e.id)) return giveWay(env)
        toy = mouth = e.id
        return host.sound('pick')
      case 'put':
        return drop(env)
      case 'nudged':
        if (host.lift(e.id)) host.toss(env, e.id, e.to)
        return
    }
  }
  function played(e: FetchEvent, env: PlayEnv) {
    const b = k!,
      id = f!.thing
    switch (e.kind) {
      case 'took': {
        if (!host.lift(id, true)) {
          f = undefined
          return
        }
        mouth = id
        host.sound(e.air ? 'catch' : 'pick')
        if (e.air) {
          host.glad({ x: b.x, y: b.y - b.hop - 8 })
          pride = true
        }
        return
      }
      case 'gave':
        if (mouth !== undefined) {
          // A thing that is dropped from up there falls from up there.
          host.carry(mouth, e.at, WAYS[who!] === 'snatch' ? Math.max(6, b.hop) : 5)
          drop(env)
        }
        b.playedAt = nearAt = env.sim
        return
      case 'tossed':
        host.sound('tok')
        if (host.lift(id, true)) host.toss(env, id, e.to)
        b.playedAt = env.sim
        return
      case 'gaveUp':
        return drop(env)
    }
  }

  // ---------- one step ----------

  /**
   * One fixed step. `may`: nothing above it in the order wants the body. `hops`: only a stroke has it, and the child is
   * as still as before.
   */
  function step(dt: number, env: PlayEnv, may: boolean, hops = false) {
    able = may
    if (emote && (emote.left -= dt) <= 0) emote = undefined
    if (was && dt > 0) {
      const d = distance(was, env.hero),
        v = d < 20 ? d / dt : 0
      speed += (v - speed) * (1 - Math.exp(-dt / 0.1))
    }
    was = { x: env.hero.x, y: env.hero.y }
    if (!env.lead || env.lead !== who) {
      if (k && own()) giveWay(env)
      f = undefined
      k = undefined
      who = env.lead
      if (!who) return
    }
    const body = host.body()
    if (!k) {
      k = freshLife(env.partner)
      k.playedAt = env.sim
    }
    if (body) k.body = body
    if (env.hold || !able) giveWay(env)
    if (env.hold) return
    if (!own()) {
      lookOn(env, k)
      if (!able && !hops) return
    }
    still = env.moving || host.handsFull() ? 0 : still + dt
    if (!able) return
    // Thunder ends every game, and nobody goes out for a stick in it.
    if (env.sky.weather.thunder && f) {
      giveWay(env)
      f = undefined
    }
    if (watching()) {
      // It does as it likes for a minute. Then there the thing lies.
      for (const e of stepFetch(f!, { ...k }, 'watch', dt, thrownWorld(env))) if (e.kind === 'gaveUp') f = undefined
      if (f?.phase === 'done') f = undefined
      if (f && f.phase === 'back' && (distance(k, env.hero) > STRAY || k.act === 'sleep')) f = undefined
    }
    if (playing()) {
      const g = f!
      for (const e of stepFetch(g, k, WAYS[who!], dt, thrownWorld(env))) played(e, env)
      // The child has gone on without it: it lets the thing be. A throw as far as an arm can is not too far to run.
      const off = distance(k, env.hero)
      if (off > FAR || (off > LEASH && speed > 20 && !g.got)) giveWay(env)
      else if (g.phase === 'done') {
        drop(env)
        if (f === g) f = undefined
      }
    } else {
      const w = worldOf(env, k)
      if (pride && (k.act === 'idle' || k.act === 'follow') && speed < 60 && distance(k, env.hero) < 90) {
        pride = false
        prance(k, w)
      }
      const act = k.act
      for (const e of stepLife(k, dt, w)) lived(e, env)
      if (k.act === 'ask' && act !== 'ask') {
        asking = true
        toy = w.toy?.id
        host.begun(env)
      } else if (k.act !== 'ask' && asking) {
        drop(env)
        stopAsking()
      }
    }
    if (mouth !== undefined) host.carry(mouth, ...mouthAt())
    // Small things about it: it dreams, and the water parts round it.
    if (k.act === 'sleep' && k.there && (zed -= dt) <= 0) {
      zed = 1.9
      if (!env.reduced) host.zed({ x: k.x + k.face * 7, y: k.y })
    }
    if (swims() && (wash -= dt) <= 0) {
      wash = 0.4
      host.ring({ x: k.x, y: k.y + 1 })
    }
  }
  const swims = () => !!k && playing() && WAYS[who!] === 'nose' && host.water(k.x, k.y)
  /** Where a thing in its mouth is: before it, under its claws, at its nose, or under its belly. */
  function mouthAt(): [Point, number] {
    const b = k!,
      way = WAYS[who!]
    if (f?.phase === 'guard') return [{ x: b.x + b.face * 9, y: b.y + 2 }, 0]
    if (way === 'snatch') return [{ x: b.x + b.face * 2, y: b.y + 1 }, Math.max(0, b.hop - 3)]
    if (way === 'nose') return [{ x: b.x + b.face * 13, y: b.y + 2 }, 0]
    return [{ x: b.x + b.face * 9, y: b.y + 1 }, 7 + b.hop]
  }
  const thrownWorld = (env: PlayEnv) => {
    const q = f && host.thing(f.thing),
      body = q?.body
    return {
      id: who!,
      thing: q && { x: q.x, y: q.y, z: q.z, vx: q.vx, vy: q.vy, vz: body && 'vz' in body ? body.vz : 0, state: q.state },
      hero: env.hero,
      open: free(env),
      grip: (x: number, y: number) => env.fields.ground(x, y).grip,
      water: host.water,
      seedNear: host.seedNear(k!),
      ...(env.ground ? { route: (a: Point, b: Point) => env.ground!.route(a, b) } : {}),
      leave: (p: Point) => leave(p, f!.thing),
      rand: host.rand,
    }
  }

  return {
    step,
    /** It has the body: not when it only follows, or stands beside the child as it always did. */
    get on() {
      return own()
    },
    get at() {
      return own() ? k : undefined
    },
    get asleep() {
      return !!k && k.act === 'sleep' && k.there
    },
    /** Its eyes are shut: against the child, or in the dark until it hears them. */
    get dozes() {
      return own() && !playing() && ((k!.act === 'sleep' && k!.there) || (k!.act === 'greet' && k!.step === 10))
    },
    /** About to sleep beside a child who has kept still for long, or only just awake. */
    get drowsy() {
      return own() && !playing() && (k!.act === 'stretch' || (k!.act === 'greet' && k!.step === 11) || (k!.act === 'lean' && still > SLEEP_AFTER - DROWSY))
    },
    /** It bows before the child, with something to play with put down between them. */
    get asks() {
      return own() && k!.act === 'ask' && k!.step === 4
    },
    /** It runs its lap. */
    get laps() {
      return own() && k!.act === 'proud'
    },
    /** Seconds the child has kept still. */
    get still() {
      return still
    },
    /** It has something of its own in hand: no time for a show, for an idea, or for something to notice. */
    get busy() {
      return own() && (playing() || !['sit', 'lean', 'bask', 'sleep'].includes(k!.act))
    },
    /** It has settled down, or is in the middle of something: a seed that the wind shook loose is only a seed. */
    get settled() {
      return own() && !playing() && k!.act !== 'sit' && k!.act !== 'bask'
    },
    /** A game with something the child threw goes on, and it has the thing. */
    get playing() {
      return playing()
    },
    get holding() {
      return playing() && f!.got
    },
    devoted,
    /** No breath left to run after anything. */
    get spent() {
      return !!k && own() && k.act === 'flop'
    },
    /** No time to notice something new. One that leans on the child has settled down with them for good. */
    get engaged() {
      return own() && (playing() || !['sit', 'bask'].includes(k!.act))
    },
    /** Its greeting goes on: nothing is asked of it meanwhile. */
    get greeting() {
      return own() && !playing() && k!.act === 'greet'
    },
    /** It has something in hand that an idea of its own does not break into. */
    get taken() {
      return own() && (playing() || ['ask', 'proud', 'greet', 'flop', 'stretch', 'cover'].includes(k!.act))
    },
    /** It lies on the ground, and the ground warms it. */
    get lying() {
      return own() && !playing() && k!.there && (k!.act === 'sleep' || (k!.act === 'bask' && k!.step === 0))
    },
    covers: underLeaves,
    /** How it stands is its own affair now. */
    poses: (env: PlayEnv) => own() || felt(env),
    /** How it wants to hold itself. */
    aim(env: PlayEnv): Pose {
      if (!k) return UPRIGHT
      const base = playing() ? fetchPose(f!, k, WAYS[who!], swims()) : own() ? poseOf(k, env.reduced) : UPRIGHT
      if (!felt(env)) return base
      // It leans into the hand, and purrs all through.
      const to = env.hero.x >= env.partner.x ? 1 : -1
      return { ...base, sy: base.sy * 0.93, rot: base.rot + 0.15 * to, dx: base.dx + 2 * to }
    },
    /** What is quicker than a pose: shivers, wet fur flung about, and the hum of a purr. */
    quiver(env: PlayEnv): { dx: number; rot: number } | undefined {
      if (!k || env.reduced) return undefined
      if (felt(env)) return { dx: Math.sin((env.sim - strokeAt) * 55) * 0.6, rot: 0 }
      // Wet fur is flung about wherever it stands, by the child too.
      return !playing() && (own() || k.shake > 0) ? shiver(k, false) : undefined
    },
    /** It feels a stroke still, and keeps still for that. */
    felt,
    /** It only keeps company, or waits out the rain. It gets up for the child, and settles down again after. */
    rise(env: PlayEnv): boolean {
      if (!own() || playing() || !['sit', 'lean', 'bask', 'cover'].includes(k!.act)) return false
      giveWay(env)
      return true
    },
    get emote(): Emote | undefined {
      return emote?.kind
    },
    /** The child has thrown something. */
    thrown(t: LooseThing, env: PlayEnv) {
      if (!k || !who || t.kind === 'leaf' || !t.body || !('vz' in t.body)) return
      k.playedAt = env.sim
      const to = comesDown(t.body)
      if (distance(to, env.hero) < TOSSED || leave(to, t.id)) return
      if (k.act === 'flop') {
        // It lifts its head, and puts it down again.
        k.nod = 0.8
        return
      }
      if (k.act === 'press' || k.act === 'greet' || env.sky.weather.thunder) return
      if (own()) giveWay(env)
      else lookOn(env, k)
      f = freshFetch(t.id)
    },
    /** What the child threw was a good one, or an idea of theirs came true: it would like to run. */
    proud: () => void (pride = true),
    /** The child strokes it. It is felt whatever it is at, and frees the thing under its paws. */
    stroked(env: PlayEnv) {
      if (!k || env.hold) return
      strokeAt = nearAt = env.sim
      k.body.tremble /= 2
      feel('heart', 1.4)
      if (f?.phase === 'guard') f.stroked = true
    },
    /**
     * The page has opened on a child who has a friend. By day it is some way off, busy, and gallops to meet them. In
     * the dark it is asleep close by. Where it starts, for the world to put it there; nothing when there is no room.
     */
    arrive(env: PlayEnv): Point | undefined {
      if (met || !env.lead || env.hold) return undefined
      met = true
      who = env.lead
      if (env.sky.weather.thunder) return undefined
      const open = free(env),
        dark = !env.sky.daylight,
        far = dark ? [34, 28] : [140, 130, 120, 110, 100, 90],
        turns = [0, 0.2, -0.2, 0.4, -0.4, 0.65, -0.65, 0.95, -0.95, 1.25, -1.25, 1.55, -1.55],
        // From the side with the wind behind it: that is the way its call carries.
        first = env.sky.weather.windFrom < 180 ? 0 : Math.PI
      for (const r of far)
        for (const turn of turns)
          for (const base of [first, first + Math.PI]) {
            const a = base + turn,
              p = { x: Math.round(env.hero.x + Math.cos(a) * r), y: Math.round(env.hero.y + Math.sin(a) * r) }
            if (!host.seen(env, p, -30) || p.y - 50 < env.cam.y + (env.roof ?? 0)) continue
            if (!whole(env, p.x, p.y) || onBridge(p.x, p.y) || !clearRun(p, env.hero, open)) continue
            k = freshLife(p)
            k.playedAt = env.sim
            greet(k, worldOf(env, k), dark)
            return p
          }
      return undefined
    },
    state: () =>
      k && {
        act: k.act,
        step: k.step,
        there: k.there,
        on: own(),
        x: k.x,
        y: k.y,
        hop: k.hop,
        speed: Math.hypot(k.vx, k.vy),
        still,
        breath: k.body.breath,
        wet: k.body.wet,
        warm: k.body.warm,
        tremble: k.body.tremble,
        fetch: f && { phase: f.phase, got: f.got, lost: f.lost, thing: f.thing },
        toy,
      },
    /** For the checks: it is at nothing. */
    settle(env: PlayEnv) {
      met = true
      giveWay(env)
    },
    /** For the checks: begins something now, with its waiting done. */
    force(act: 'ask' | 'proud' | 'tired' | 'rested', env: PlayEnv): boolean {
      if (!k) return false
      if (act === 'tired' || act === 'rested') {
        k.body.breath = act === 'tired' ? 0.1 : 1
        return true
      }
      if (act === 'proud') {
        k.provedAt = -1e9
        pride = true
        return true
      }
      k.askedAt = k.playedAt = -1e9
      return !!toyNear(env, k)
    },
  }
}
export type DayRunner = ReturnType<typeof createDay>
