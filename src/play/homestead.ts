/**
 * Home. Out in the valley the other kin walk along behind the child. At the cottage each has a place of its own, and
 * goes there on its own legs or wings when the child is home, and comes along again when the child leaves. One that
 * needs rest stays behind, asleep.
 *
 * Where a kin sits is worked out from the hour and the weather: Spriglet in the grass where the Sun is, Cindrift on the
 * step while the stone is warm, Rillip in the rain barrel, Zipfinch on the ridge upwind of the smoke, Shardle among the
 * stones, Horolune under the eave by day and on the gable on a clear night.
 *
 * SAFETY: a thunderstorm is no time to be on a roof or in water. Whoever is up there comes down as soon as it rains,
 * and Rillip is out of its barrel for as long as there is thunder. None of these places is under a tree.
 *
 * Every place is measured on the picture of the cottage (src/art/village.ts), which is 120 by 104 pixels with the
 * middle of its foot at `home`. Rules only (no drawing and no page), so it runs in the node tests.
 */
import type { Look } from '../art/creatures'
import type { Id } from '../game'
import { distance, home, type Point } from '../land'
import { clamp, critStep, relax } from '../physics/num'
import { G_BODY } from '../physics/units'
import { KIN_FOLLOW, arriveSpeed, hopStart, hopStep, slideMove, stepWalker, type WalkTune } from '../physics/walker'
import { WARM_FROM } from './habits'
import { BREATH_CYCLE, clearRun, faceTo, freshLife, halt, trot, type Life } from './kinlife'
import { STEP_AT, type Block } from './porch'

const RAD = Math.PI / 180

// ---------- places ----------

export interface HomeSpot extends Point {
  id: Id
  /** Its feet are drawn this far above (x, y). By y it is sorted among everything else: always before the cottage. */
  z: number
  face: 1 | -1
  look: Look
  /** 0 to 1: how much of its height is in view. The rest is under the water of the barrel. */
  show: number
  /** 1, or less for one that is faint. */
  alpha: number
  /** The open ground it hops up from, for a place that feet cannot walk to. */
  from?: Point
}

export interface HomeSky {
  /** Where the Sun is, in degrees: clockwise from north, and above the horizon. */
  sun: { azimuth: number; elevation: number }
  /** Direct light reaches the ground. */
  sunny: boolean
  /** Rain, mm an hour. */
  rain: number
  thunder: boolean
  daylight: boolean
  /** An open sky, for the one that likes stars. */
  clear: boolean
  /** Degrees the wind blows from, as `stepVane` holds it. */
  windFrom: number
  /** How much warmer the stone of the step is than the air, K. */
  stepWarm: number
  hero?: Point
  /** These need rest: they sleep. */
  tired?: readonly Id[]
  /** Where they were the last time, so that nobody gets up while its place is still good. */
  was?: readonly HomeSpot[]
  /** Whether a place is in shade. Without it only the shadow of the cottage counts. */
  shade?: (x: number, y: number) => boolean
}

/** A place on the picture of the cottage as it stands in the valley: `v` is its row, counted from the top. */
const at = (u: number, v: number, y = home.y + 1) => ({ x: home.x - 60 + u, y, z: y - (home.y - 104 + v) })

/** The rain barrel at the west end of the front, where the gable drips. It is not on the picture: see `barrelBlocks`. */
export const BARREL = Object.freeze({ x: home.x - 40, y: home.y + 1, w: 18, h: 19 })
/** How far above its foot the water stands. */
export const BARREL_WATER = 16

const PLACE = {
  /** The grass before the house, to the west of the steps and to the east. */
  grass: [
    { x: home.x - 28, y: home.y + 24, z: 0 },
    { x: home.x + 25, y: home.y + 12, z: 0 },
  ],
  /** At the foot of the wall, under the overhang of the roof. */
  wall: at(74, 104),
  step: at(46, 102),
  barrel: { x: BARREL.x, y: BARREL.y + 0.1, z: BARREL_WATER },
  /** On the ridge to the west of the chimney, and on the hip of the roof to the east of it. */
  ridge: { west: at(62, 18), east: at(104, 35) },
  /** On the lamp by the door, under the gable. */
  lamp: at(59, 79),
  stones: at(94, 103),
  eave: at(98, 86),
  gable: at(38, 37),
} as const

/** The open ground in front of a place at the wall. */
const before = (p: Point): Point => ({ x: p.x, y: home.y + 6 })

/**
 * The shadow of the cottage on the ground: its footprint swept away from the Sun, as `sunlit` in src/world.ts has it
 * and as it is drawn.
 */
export function houseShade(sun: HomeSky['sun'], x: number, y: number): boolean {
  if (!(sun.elevation > 0)) return true
  const stretch = Math.min(4, 1 / Math.tan(Math.max(sun.elevation, 1) * RAD)),
    away = (sun.azimuth + 180) * RAD,
    vx = Math.sin(away) * stretch,
    vy = -Math.cos(away) * stretch
  for (let t = 0; t <= 1; t += 0.125) {
    const qx = x - home.x - t * 62 * vx,
      qy = y - home.y - t * 62 * vy
    if (Math.abs(qx) <= 47 && qy >= -46 && qy <= -2) return true
  }
  return false
}

const LOOK: Look = { face: 'open', ear: 0, tilt: 0, stance: 'stand', breath: 0 }
const look = (stance: Look['stance'], face: Look['face'] = 'open'): Look => ({ ...LOOK, stance, face })
const ASLEEP = look('asleep', 'shut')
/** Shardle opens an eye at a child this near. */
export const EYE_OPENS = 48

/** Where each of these kin is at home now, and what it is at. One place for each, in the order they were asked for. */
export function homeSpots(ids: readonly Id[], w: HomeSky): HomeSpot[] {
  const night = !w.daylight,
    wet = w.rain > 0 || w.thunder,
    shade = w.shade ?? ((x: number, y: number) => houseShade(w.sun, x, y)),
    near = !!w.hero && distance(w.hero, PLACE.stones) < EYE_OPENS
  const place = (id: Id): Omit<HomeSpot, 'id'> => {
    const was = w.was?.find((s) => s.id === id)
    const one = (p: Point & { z: number }, l: Look, face: 1 | -1, more: Partial<HomeSpot> = {}) => ({
      x: p.x,
      y: p.y,
      z: p.z,
      look: l,
      face,
      show: 1,
      alpha: 1,
      ...more,
    })
    switch (id) {
      case 'pip': {
        // Dry under the roof in the rain. Else in the grass, on the side that has the Sun, and it stays where it is
        // for as long as that is in the light, or if neither side is.
        if (wet) return one(PLACE.wall, night ? ASLEEP : look('sit'), -1, { from: before(PLACE.wall) })
        const [west, east] = PLACE.grass,
          here = was && was.x === east.x && was.y === east.y ? east : west,
          there = here === west ? east : west,
          p = w.sunny && shade(here.x, here.y) && !shade(there.x, there.y) ? there : here
        return one(p, night ? ASLEEP : look('sit', w.sunny && !shade(p.x, p.y) ? 'glad' : 'open'), p === west ? 1 : -1)
      }
      case 'ember':
        // Flat on the stone while that is warmer than the air. Else it sits, and at night it is curled up there.
        return one(
          PLACE.step,
          w.stepWarm >= WARM_FROM ? look('asleep', night ? 'shut' : 'sleepy') : night ? ASLEEP : look('sit'),
          -1,
          { from: before(PLACE.step) },
        )
      case 'dew':
        // Under thunder nobody stays in water: it sits on the grass before its barrel.
        if (w.thunder) return one({ ...before(PLACE.barrel), z: 0 }, night ? ASLEEP : look('sit'), 1)
        // In dry weather only its frills are out of the water. In the rain it has its whole head up.
        return one(PLACE.barrel, night ? look('sit', 'shut') : look('sit', wet ? 'up' : 'open'), 1, {
          from: before(PLACE.barrel),
          show: wet ? 0.86 : night ? 0.45 : 0.62,
        })
      case 'volt': {
        // Upwind of the smoke, with its beak to the wind, as birds sit.
        const east = Math.sin(w.windFrom * RAD) > 0,
          l = night ? ASLEEP : look('sit')
        return one(wet ? PLACE.lamp : east ? PLACE.ridge.east : PLACE.ridge.west, l, wet ? -1 : east ? 1 : -1)
      }
      case 'stone':
        // A stone among stones, until it opens an eye.
        return one(PLACE.stones, look('asleep', near && !night ? 'open' : 'shut'), -1, { from: before(PLACE.stones) })
      case 'luna':
        // Asleep under the eave by day, hardly to be seen. It is up at night, and on the gable when there are stars.
        if (!night) return one(PLACE.eave, ASLEEP, -1, { alpha: 0.62 })
        return w.clear && !wet ? one(PLACE.gable, look('sit', 'up'), -1) : one(PLACE.eave, look('sit'), -1)
    }
  }
  return ids.map((id) => {
    const s = { id, ...place(id) }
    if (!w.tired?.includes(id)) return s
    // One that needs rest is left to sleep where it lies, whatever the Sun and the wind do. Only the rain moves it.
    return { ...((!wet && w.was?.find((q) => q.id === id)) || s), look: ASLEEP }
  })
}

/** What a barrel is made of, as blocks of colour from the top left of its picture (`BARREL.w` by `BARREL.h` pixels). */
export function barrelBlocks(): Block[] {
  const ink = '#292333',
    { w, h } = BARREL,
    out: Block[] = [],
    box = (x: number, y: number, bw: number, bh: number, c: string) => out.push([x, y, bw, bh, c])
  // Staves, wider in the middle than at the ends.
  const inset = (y: number) => (y < 3 || y > h - 4 ? 1 : 0)
  for (let y = 1; y < h; y++) box(inset(y), y, w - 2 * inset(y), 1, ink)
  for (let y = 4; y < h - 1; y++) {
    const i = inset(y) + 1
    box(i, y, w - 2 * i, 1, '#8e5b48')
    box(i, y, 3, 1, '#a9714f')
    box(w - i - 4, y, 4, 1, '#62403d')
  }
  for (const x of [5, 9, 13]) box(x, 4, 1, h - 5, '#62403d')
  // Two iron hoops.
  for (const y of [7, 14]) {
    box(1, y, w - 2, 2, '#4c4a5a')
    box(2, y, 6, 1, '#8b8a9b')
  }
  // The rim, and the water in it.
  box(3, 0, w - 6, 1, ink)
  box(2, 1, w - 4, 3, '#a9714f')
  box(3, 1, w - 6, 1, ink)
  box(3, 2, w - 6, 2, '#3f7f9e')
  box(4, 2, 5, 1, '#8fd0de')
  return out
}

/** How long, and how far, the wind has to have turned before a bird on a roof gets up for it. */
export const VANE_TURN = 60
export const VANE_WAIT = 60
export interface Vane {
  /** The wind it sits by, degrees, and the seconds since that was last nearly right. */
  from: number
  off: number
}
export const freshVane = (windFrom: number): Vane => ({ from: Number.isFinite(windFrom) ? windFrom : 0, off: 0 })
/** The wind a bird sits by: that of a while ago, until it has turned a long way and stayed there. */
export function stepVane(v: Vane, windFrom: number, h: number): number {
  if (!Number.isFinite(windFrom) || !(h > 0)) return v.from
  const turn = Math.abs(((windFrom - v.from + 540) % 360) - 180)
  v.off = turn >= VANE_TURN ? v.off + h : 0
  if (v.off >= VANE_WAIT) {
    v.from = windFrom
    v.off = 0
  }
  return v.from
}

// ---------- home, or away ----------

/** The child is home once they have been this near to the steps for this long, and away when they are this far off. */
export const HOME_IN = 110
export const HOME_WAIT = 3
export const HOME_OUT = 160
export interface Homing {
  home: boolean
  /** Seconds they have been near. */
  near: number
}
export const freshHoming = (hero: Point): Homing => ({ home: distance(hero, STEP_AT) <= HOME_IN, near: 0 })
/**
 * Whether the child is at home. Someone who only walks by, straight through and at full pace, takes little over two
 * seconds, and nobody leaves the line for that. Between the two distances it stays as it is, so nobody runs to and fro.
 */
export function atHome(s: Homing, hero: Point, h: number): boolean {
  const d = distance(hero, STEP_AT)
  if (!Number.isFinite(d) || !(h > 0)) return s.home
  if (s.home) {
    if (d > HOME_OUT) s.home = false
    s.near = 0
  } else {
    s.near = d <= HOME_IN ? s.near + h : 0
    if (s.near >= HOME_WAIT) {
      s.home = true
      s.near = 0
    }
  }
  return s.home
}

// ---------- the way between ----------

/**
 * What a kin is at between the line and its place. `going` home, in a `leap` up or down, at `home`, or `coming` along.
 */
export type Going = 'going' | 'leap' | 'home' | 'coming'
export interface Homer {
  id: Id
  /** Its body. For one at its place, `body.hop` is how high that place is. */
  body: Life
  going: Going
  /** Seconds until it gets up, or tries again. */
  wait: number
  /** Where a leap comes down, and what it does then. */
  leap?: { to: Point & { z: number }; then: Going }
  /** The place it sits at. */
  place?: Point & { z: number }
  /** The place in the line it runs for, and since when. */
  aim?: Point & { t: number }
  /** Seconds it still goes round by the way that was found for it, after it ran into something. */
  round: number
  /** What is seen of it now, on its way to what its place says. */
  show: number
  alpha: number
  /** A little hop where it sits, and the seconds it is still glad for. */
  bounce: { z: number; vz: number }
  glad: number
  /** The seconds it has been at this. */
  t: number
}

export type HomeEvent = 'settled' | 'joined'
export interface HomeWorld {
  /** The child is at home (`atHome`). */
  home: boolean
  /** Its place, out of `homeSpots`. */
  spot: HomeSpot
  /** Its place in the line behind the child, and how fast that moves. */
  line: Point & { vx?: number; vy?: number }
  /** It needs rest: once it is home it stays. */
  tired: boolean
  open: (x: number, y: number) => boolean
  grip: (x: number, y: number) => number
  route?: (from: Point, to: Point) => Point[]
  /** Its number in the line, so that they get up one after the other. */
  order?: number
  /** Whether a place is in view. What nobody can see may happen at once, when the way is very long. */
  seen?: (p: Point) => boolean
}

/** Nobody hurries home: a trot that a kin keeps up all day. Coming along it runs, as when it follows the child. */
export const HOME_PACE = 100
/** Wings: gentler than paws on the ground, and as fast as a kin that follows when there is somebody to catch up with. */
const WINGS: WalkTune = { top: 120, a0: 420, tau: 0.16 }
const WINGS_FAST: WalkTune = { ...WINGS, top: KIN_FOLLOW.top }
/** How stiffly it climbs and sinks, and how high it flies over grass and over the place it is going to. */
const CLIMB = 3
const FLY_AT = 8
const OVER = 7
/** Near enough to the line to be walking in it. Whoever moves the line goes on from the speed it has. */
export const JOINED = 24
/** The ground one who follows a moving place is behind it, in seconds of its speed: on paws, and on softer wings. */
const LEAD = 0.2
const LEAD_WINGS = 0.55
/** Finding a way round things is slow, so a runner who needs one keeps to it this long while the line moves on. */
const AIM_KEEP = 0.5
/** After it has run into the corner of something it goes round by the found way for this long. */
const GO_ROUND = 3
/** How long after the first the next one gets up. */
const AFTER = 0.35
const STRETCH = 0.45
/** A leap goes this far over the higher end of it, and a kin that is farther off than this from where it leaps does not. */
const LEAP_OVER = 7
const LEAP_FAR = 26
/** With a way this long, and both ends out of sight, it is simply there. */
export const LONG_WAY = 600
/** Its place has moved: more than this and it gets up. */
const MOVED = 3

const flies = (id: Id) => id === 'volt' || id === 'luna'
const flat = (p: Point & { z: number }) => ({ x: p.x, y: p.y, z: p.z })

/** One that goes home from the line, with the body it has there. */
export function settle(
  id: Id,
  from: Point & { vx?: number; vy?: number; hop?: number; vz?: number; face?: 1 | -1 },
  order = 0,
): Homer {
  const body = freshLife(from)
  body.vx = from.vx ?? 0
  body.vy = from.vy ?? 0
  body.hop = Math.max(0, from.hop ?? 0)
  body.vz = from.vz ?? 0
  body.face = from.face ?? 1
  return { id, body, going: 'going', wait: order * AFTER, show: 1, alpha: 1, bounce: { z: 0, vz: 0 }, glad: 0, round: 0, t: 0 }
}

/** One that is there already, as the page opens. */
export function housed(spot: HomeSpot): Homer {
  const k = settle(spot.id, { x: spot.x, y: spot.y, hop: spot.z, face: spot.face })
  return { ...k, going: 'home', place: flat(spot), show: spot.show, alpha: spot.alpha }
}

const turnTo = (k: Homer, going: Going, wait = 0) => {
  k.going = going
  k.wait = wait
  k.t = 0
  k.aim = k.body.way = undefined
}

/** Off the ground in one leap, and down on `to`: thrown up by the legs, and then only gravity has a say. */
function leapTo(k: Homer, to: Point & { z: number }, then: Going) {
  const b = k.body,
    up = hopStart(Math.max(b.hop, to.z) + LEAP_OVER - b.hop),
    // Up, over, and down to the height of the place.
    time = (up + Math.sqrt(Math.max(0, up * up - 2 * G_BODY * (to.z - b.hop)))) / G_BODY
  b.vz = up
  b.vx = (to.x - b.x) / time
  b.vy = (to.y - b.y) / time
  faceTo(b, to)
  turnTo(k, 'leap')
  k.leap = { to, then }
}
function stepLeap(k: Homer, h: number) {
  const b = k.body,
    { to, then } = k.leap!
  // The same free fall as `hopStep`, but the ground it ends on may be higher than the grass.
  b.hop += b.vz * h - 0.5 * G_BODY * h * h
  b.vz -= G_BODY * h
  b.x += b.vx * h
  b.y += b.vy * h
  if (b.vz > 0 || b.hop > to.z) return
  b.hop = to.z
  b.vx = b.vy = b.vz = 0
  k.leap = undefined
  if (then === 'home') k.place = to
  turnTo(k, then)
}

/** One step of a flight: over the ground as a walker with softer legs, and up or down on a spring. */
function fly(k: Homer, to: Point, z: number, tune: WalkTune, h: number): boolean {
  const b = k.body,
    d = distance(b, to),
    vel = { vx: b.vx, vy: b.vy },
    share = d > 1e-6 ? Math.min(1, arriveSpeed(d, tune, 1) / tune.top) / d : 0
  stepWalker(vel, { x: (to.x - b.x) * share, y: (to.y - b.y) * share }, tune, 1, 1, h)
  Object.assign(b, vel)
  slideMove(b, vel, h, () => true)
  if (Math.abs(b.vx) > 6) b.face = b.vx > 0 ? 1 : -1
  // It comes in from above the place, and touches down on it.
  const height = { x: b.hop, v: b.vz }
  critStep(height, d > 26 ? Math.max(FLY_AT, z + OVER) : z, CLIMB, h)
  b.hop = Math.max(0, height.x)
  b.vz = height.v
  return d < 1.5 && Math.abs(b.hop - z) < 1.2 && Math.hypot(b.vx, b.vy) < 20
}

/**
 * One step on paws. `trot` runs straight where the way looks clear, and it can miss the corner of a fence that way. So
 * a kin that got stuck like this goes round it by the way that was found. `stuck`: that did not help either.
 */
function run(k: Homer, to: Point, h: number, w: HomeWorld, near: number, top?: number): 'there' | 'stuck' | undefined {
  const b = k.body
  k.round = Math.max(0, k.round - h)
  if (k.round > 0 && w.route && (!b.way || distance(b.way.to, to) > 5))
    b.way = { to: { x: to.x, y: to.y }, route: [...w.route(b, to), { x: to.x, y: to.y }], stuck: 0 }
  if (!trot(b, to, h, w, top)) return undefined
  if (distance(b, to) <= near) return 'there'
  b.way = undefined
  if (!w.route || k.round > 0) {
    k.round = 0
    return 'stuck'
  }
  k.round = GO_ROUND
  return undefined
}

/** One step on the way to a place at home. True once it is there. */
function goHome(k: Homer, h: number, w: HomeWorld): boolean {
  const b = k.body,
    s = w.spot
  if (flies(k.id)) return fly(k, s, s.z, WINGS, h)
  const foot = s.from ?? s
  const got = run(k, foot, h, w, s.from ? LEAP_FAR : MOVED, HOME_PACE)
  // Something is in the way. It stands a little, and tries again.
  if (got === 'stuck') turnTo(k, 'going', 1.5)
  if (got !== 'there') return false
  if (!s.from) return b.hop <= 0
  if (b.hop <= 0) leapTo(k, flat(s), 'home')
  return false
}

/**
 * One step of a kin between the line and its place at home. `joined`: it walks in the line again, and whoever moves the
 * line has its body from here on, with its speed. Until then the body is this one's alone.
 */
export function stepHomer(k: Homer, h: number, w: HomeWorld): HomeEvent | undefined {
  if (!(h > 0)) return undefined
  const b = k.body,
    s = w.spot,
    stays = w.home || (w.tired && k.going !== 'coming')
  k.t += h
  k.glad = Math.max(0, k.glad - h)
  if (k.bounce.vz !== 0 || k.bounce.z > 0) hopStep(k.bounce, h)
  const inside = k.going === 'home' && k.wait <= 0
  k.show = relax(k.show, inside ? s.show : 1, 0.25, h)
  k.alpha = relax(k.alpha, inside ? s.alpha : 1, 0.6, h)

  if (k.going === 'leap') {
    stepLeap(k, h)
    return (k.going as Going) === 'home' ? 'settled' : undefined
  }

  // Very far, and nobody can see either end of the way.
  const goal = stays ? s : w.line
  if (k.going !== 'home' && w.seen && distance(b, goal) > LONG_WAY && !w.seen(b) && !w.seen(goal)) {
    if (stays) {
      Object.assign(k, housed(s))
      return 'settled'
    }
    Object.assign(b, { x: goal.x, y: goal.y, vx: w.line.vx ?? 0, vy: w.line.vy ?? 0, hop: 0, vz: 0 })
    return 'joined'
  }

  if (k.going === 'home') {
    const place = k.place!,
      moved = Math.hypot(s.x - place.x, s.y - place.y, s.z - place.z) > MOVED
    if (stays && !moved) {
      // What is left of the way, less than two units, is a shuffle and not a jump.
      b.x = relax(b.x, s.x, 0.12, h)
      b.y = relax(b.y, s.y, 0.12, h)
      b.hop = relax(b.hop, s.z, 0.12, h)
      b.vx = b.vy = b.vz = 0
      b.face = s.face
      k.wait = 0
      return undefined
    }
    // It wakes, gets up, and then it goes.
    if (k.wait <= 0) k.wait = STRETCH + (w.order ?? 0) * AFTER
    k.wait -= h
    if (k.wait > 0) return undefined
    const next: Going = stays ? 'going' : 'coming'
    if (!flies(k.id) && b.hop > 0.5) leapTo(k, { ...before(place), z: 0 }, next)
    else turnTo(k, next)
    return undefined
  }

  // The child has turned back, or is off again.
  if (k.going === 'going' && !stays) turnTo(k, 'coming')
  else if (k.going === 'coming' && w.home) turnTo(k, 'going')
  if (k.wait > 0) {
    k.wait -= h
    if (flies(k.id)) fly(k, b, FLY_AT, WINGS, h)
    else halt(b, h, w)
    if (!flies(k.id) && b.hop > 0) hopDown(b, h)
    return undefined
  }
  if (k.going === 'going') {
    if (!goHome(k, h, w)) return undefined
    k.place = flat(s)
    turnTo(k, 'home')
    return 'settled'
  }
  // The place in the line moves on, so it runs for where that will be.
  const line = w.line,
    lead = flies(k.id) ? LEAD_WINGS : LEAD,
    ahead = { x: line.x + (line.vx ?? 0) * lead, y: line.y + (line.vy ?? 0) * lead }
  // One that comes down from a roof joins once it flies as low as the others.
  if (distance(b, line) <= JOINED && (!flies(k.id) || b.hop <= FLY_AT + 2)) return 'joined'
  if (flies(k.id)) fly(k, ahead, 0, WINGS_FAST, h)
  else {
    if (!k.aim || k.t - k.aim.t >= AIM_KEEP || (k.round <= 0 && (!w.route || clearRun(b, ahead, w.open))))
      k.aim = { ...ahead, t: k.t }
    const got = run(k, k.aim, h, w, JOINED)
    if (got) k.aim = b.way = undefined
    if (got === 'stuck') k.wait = AIM_KEEP
  }
  return undefined
}

function hopDown(b: Life, h: number) {
  const air = { z: b.hop, vz: b.vz }
  hopStep(air, h)
  b.hop = air.z
  b.vz = air.vz
}

/** A hand on its back: it is glad, and hops where it is. One that needs rest only opens an eye, and sleeps on. */
export function strokeAtHome(k: Homer, tired: boolean): void {
  k.glad = 1.6
  if (!tired && k.going === 'home' && k.bounce.z <= 0) k.bounce.vz = hopStart(6)
}

/** What it looks like now. `ear`: where the real wind has its ears (`lookStep` in look.ts works that out). */
export function homerLook(k: Homer, w: Pick<HomeWorld, 'spot' | 'tired'>, reduced: boolean, ear: Look['ear'] = 0): Look {
  if (k.going !== 'home') return { ...LOOK, ear, face: k.glad > 0 ? 'glad' : 'open' }
  if (k.wait > 0) return { ...LOOK, ear, stance: 'sit' }
  const l = w.spot.look,
    stirs = k.glad > 0
  if (w.tired) return { ...l, ear, stance: 'asleep', face: stirs ? 'sleepy' : 'shut', breath: chest(k, reduced) }
  if (stirs) return { ...LOOK, ear, face: 'glad' }
  return { ...l, ear, breath: l.stance === 'asleep' ? chest(k, reduced) : 0 }
}
/** In and out, as it sleeps. */
const chest = (k: Homer, reduced: boolean): 0 | 1 => (!reduced && k.t % BREATH_CYCLE < BREATH_CYCLE / 2 ? 1 : 0)

/**
 * Where to draw it: the place its picture stands on, the y it is sorted by, how see-through it is, and how many of the
 * `tall` drawn pixels of its picture are under water (`dip` in a `Pose`).
 */
export function homerAt(k: Homer, tall: number): { x: number; y: number; sort: number; dip: number; alpha: number } {
  const b = k.body
  return {
    x: b.x,
    y: b.y - b.hop - k.bounce.z,
    sort: b.y,
    dip: clamp(1 - k.show, 0, 1) * tall,
    alpha: k.alpha,
  }
}
