/**
 * What a kin's body feels, how it stands, and what it does with its day.
 *
 * A wish comes from a number the simulation holds. This is the first of them: the wind on a kin's fur, and the wind
 * it has got used to. A gust is wind well above the usual, so in a windy hour a kin does not start at every breath,
 * and in a still one it notices a small front.
 *
 * All pure: nothing here is saved, draws, or reads a clock of its own.
 */
import { distance, type Point } from '../land'
import type { Id } from '../game'
import { clamp, relax } from '../physics/num'
import {
  KIN_FOLLOW,
  arriveSpeed,
  hopStart,
  hopStep,
  routeWant,
  slideMove,
  stepWalker,
  type WalkTune,
} from '../physics/walker'

export interface Body {
  /** The wind the body feels now, m/s, and the wind it has got used to. */
  felt: number
  usual: number
  /** 1 rested to 0 out of breath. */
  breath: number
  /** How much warmer than the air it is, K. */
  warm: number
  /** 0 dry to 1 soaked. */
  wet: number
  /** How much it shakes with fright, 0 to 1. */
  tremble: number
}

export interface Feel {
  /** How fast it is moving, and the fastest it can, units a second. */
  speed: number
  top: number
  /** The wind at the height of a kin (`KIN_Z`), m/s. */
  wind: number
  /** How much warmer than the air the ground under it is, K. */
  groundK: number
  lying: boolean
  /** Rain, mm an hour, and whether something keeps it off. */
  rain: number
  covered: boolean
}

/** How high above the ground a kin feels the wind, metres. */
export const KIN_Z = 0.3
/** Seconds to feel a change of the wind, and to get used to it. */
export const FELT_TAU = 0.5
export const USUAL_TAU = 20
/**
 * A gust is felt from this speed on, once it is this many times the usual. In the median hour (5 m/s at the height of
 * a head) a kin feels 2.8 m/s: an ordinary swing of the wind does not count and a gust front does.
 */
export const GUST_FROM = 3.2
export const GUST_OVER = 1.5
/** An hour this windy in the open is one long gust, m/s. */
export const GALE = 8

const safe = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0)

export function freshBody(wind = 0): Body {
  return { felt: safe(wind), usual: safe(wind), breath: 1, warm: 0, wet: 0, tremble: 0 }
}

/**
 * Breath, as named game values. At full speed all of it is gone in `BREATH_S` seconds, and the cost goes with the cube
 * of the speed, as the power it takes to push a body along does. A run counts from `RUN_FROM` of the top speed: the
 * pace of a child who walks (104 of 170 units a second) is a trot a kin keeps up all day.
 */
export const BREATH_S = 12
export const RUN_FROM = 0.65
export const REST_TAU = 9
/** Under this it flops where it is, and at this it gets up again. */
export const SPENT = 0.25
export const FRESH = 0.7
/** Rested enough to play, or to go to sleep. */
export const LIVELY = 0.8
/** Seconds for the ground to warm a kin that lies on it, for rain to soak it, and for still air to dry it. */
export const WARM_TAU = 20
export const SOAK_TAU = 15
export const DRY_TAU = 40
/** This wet it shakes itself, once it is out of the rain. */
export const SOPPY = 0.5

/** One step of the body: the wind on it, its breath, the warmth of the ground it lies on, and its wet fur. */
export function stepBody(b: Body, f: Feel, h: number): void {
  if (!(h > 0)) return
  const wind = safe(f.wind)
  b.felt = relax(b.felt, wind, FELT_TAU, h)
  b.usual = relax(b.usual, wind, USUAL_TAU, h)
  const share = f.top > 0 ? safe(f.speed) / f.top : 0
  b.breath = clamp(share > RUN_FROM ? b.breath - (share ** 3 / BREATH_S) * h : relax(b.breath, 1, REST_TAU, h), 0, 1)
  b.warm = relax(b.warm, f.lying && Number.isFinite(f.groundK) ? f.groundK : 0, WARM_TAU, h)
  b.wet = f.rain > 0 && !f.covered ? relax(b.wet, 1, SOAK_TAU, h) : relax(b.wet, 0, DRY_TAU / (1 + b.felt), h)
}

/** Whether the wind the body feels is a gust. `open` is the wind of the hour in the open, m/s. */
export function gusty(b: Body, open: number): boolean {
  return b.felt >= GUST_FROM && (b.felt >= GUST_OVER * b.usual || open >= GALE)
}

/** How a kin holds itself, as its picture is drawn: how tall, how far it leans (about its feet), a shift, and lying. */
export interface Pose {
  sy: number
  rot: number
  dx: number
  lie: boolean
  /** It sits. */
  sits?: true
  /** How much of it is under water, as it swims, in pixels. */
  dip?: number
}
export const UPRIGHT: Pose = Object.freeze({ sy: 1, rot: 0, dx: 0, lie: false })

/** Braced against a gust: low, and leaning into the wind. `wx` is the wind across the screen, m/s, of a speed `w`. */
export function braced(wx: number, w: number): Pose {
  return { sy: 0.94, rot: w > 0 ? -0.1 * clamp(wx / w, -1, 1) : 0, dx: 0, lie: false }
}

/** One pose on its way to another, so that nothing a kin does begins or ends with a jump. */
export function easePose(p: Pose, to: Pose, h: number, tau = 0.09): Pose {
  return {
    sy: relax(p.sy, to.sy, tau, h),
    rot: relax(p.rot, to.rot, tau, h),
    dx: relax(p.dx, to.dx, tau, h),
    lie: to.lie,
    ...(to.sits ? { sits: true } : {}),
    ...(p.dip || to.dip ? { dip: relax(p.dip ?? 0, to.dip ?? 0, tau, h) } : {}),
  }
}

/** It is down by the child's side, or bends to their hand: it is drawn before them, being the smaller of the two. */
export const inFront = (p: Pose | undefined): boolean => !!p && p.sy < 0.95

/** So near upright that it may as well be drawn so. */
export const isUpright = (p: Pose): boolean =>
  !p.lie && Math.abs(p.sy - 1) < 0.012 && Math.abs(p.rot) < 0.012 && Math.abs(p.dx) < 0.5 && (p.dip ?? 0) < 0.5

// ---------- a day of its own ----------

/**
 * What a kin does with its day when nobody calls it. Every want is worked out from numbers the valley holds: how long
 * the child has kept still, how much breath it has, whether it rains, how warm the rock is. Twice a second the wants
 * are weighed against each other, and a new one has to beat the present one by a fifth. There is no hunger, no
 * loneliness and no mood to keep up. A kin that is left alone is content.
 */
export type Act =
  | 'follow'
  | 'idle'
  | 'sit'
  | 'lean'
  | 'sleep'
  | 'stretch'
  | 'flop'
  | 'bask'
  | 'cover'
  | 'press'
  | 'ask'
  | 'proud'
  | 'greet'

export interface Life extends Point {
  vx: number
  vy: number
  /** Height off the ground, and the speed up or down. */
  hop: number
  vz: number
  face: 1 | -1
  act: Act
  /** Seconds in this act, and in this part of it. */
  t: number
  s: number
  step: number
  body: Body
  /** The sim seconds it last asked to play, was last played with, and last ran a lap. */
  askedAt: number
  playedAt: number
  provedAt: number
  /** Where it is going, and the way there. */
  to?: Point
  way?: { to: Point; route: Point[]; stuck: number }
  /** It has got to the place where it does this. */
  there: boolean
  /** The side of the child it is on. */
  side: 1 | -1
  /** When it last changed its mind, and the time since it last weighed its wants. */
  mindAt: number
  think: number
  /** The toy it has fetched to ask with, and whether that is in its mouth. */
  toy?: number
  mouth: boolean
  /** How far round the child it has run, in radians. */
  turn: number
  /** Seconds left of shaking the water out of its fur, and of lifting its head from where it lies. */
  shake: number
  nod: number
  /** Which way it stood when it braked. */
  dash?: Point
}

export interface LifeWorld {
  t: number
  id: Id
  hero: Point
  heroSpeed: number
  /** Seconds the child has kept still, with nothing in hand. */
  still: number
  /** Rain, mm an hour. */
  rain: number
  thunder: boolean
  daylight: boolean
  sunny: boolean
  open: (x: number, y: number) => boolean
  grip: (x: number, y: number) => number
  /** How thick frost or snow lies there, 0 to 1. Without it, there is none. */
  white?: (x: number, y: number) => number
  /** A dry place under leaves; the step of the cottage; a place by a rock that the Sun has warmed. */
  crown?: Point
  door?: Point
  rock?: Point & { warmer: number }
  /** A loose thing to play with: while it asks, the one it brought, or nothing once somebody has picked that up. */
  toy?: Point & { id: number }
  mayAsk: boolean
  /** The side of the child where it can be seen, when nothing hides both or neither. */
  side?: 1 | -1
  /** Something keeps the rain off it where it is. */
  covered?: boolean
  /** The way round things. Without it, it runs straight. */
  route?: (from: Point, to: Point) => Point[]
  rand: () => number
}

export type LifeEvent =
  | { kind: 'called' | 'asked' | 'slept' | 'woke' | 'shook' | 'lapped' | 'arrived' | 'leaned' | 'skidded' }
  | { kind: 'took'; id: number }
  | { kind: 'put'; id: number }
  | { kind: 'nudged'; id: number; to: Point }

/** How long the child has kept still before it comes and sits, leans, and falls asleep. */
export const SIT_AFTER = 12
export const LEAN_AFTER = 25
export const SLEEP_AFTER = 60
/** It sits this far to the side of the child: touching. */
export const TOUCHING = 14
/** It breathes once in this many seconds as it sleeps, and stretches for this long as it wakes. */
export const BREATH_CYCLE = 3.2
export const STRETCH = 0.5
/** More than this far from the child it always follows. From a place of its own it gets up when they are this far off. */
export const LEASH = 190
export const STRAY = 110
/** How far a crown may be for it to go there out of the rain. */
export const CROWN_REACH = 120
/** It asks to play when nobody has played for this long, and not twice in this long. */
export const PLAY_GAP = 90
export const ASK_GAP = 300
export const TOY_REACH = 90
/** The toy is put down this far from the child. */
export const TOY_AT = 20
/** The lap it runs when it is proud, and the least time between two. */
export const LAP = 40
export const LAP_GAP = 240
/** The gallop that meets the child, and how near it is when it digs its paws in. */
export const GALLOP = KIN_FOLLOW.top
export const BRAKE_AT = 10
/** Paws dug in, there is no servo of the legs to wait for: the ground gives all it has until the kin stands. */
const BRAKE: WalkTune = { top: GALLOP, a0: KIN_FOLLOW.a0, tau: 0.02 }
/** How high it bounces at a trot. */
const BOUNCE = 4
const LONG_AGO = -1e9

/** How far a runner slides from a speed `v` when its feet push back as hard as this ground lets them. */
export const skidOf = (v: number, a0: number, grip: number): number => (v * v) / (2 * grip * a0)

export function freshLife(at: Point): Life {
  return {
    x: at.x,
    y: at.y,
    vx: 0,
    vy: 0,
    hop: 0,
    vz: 0,
    face: 1,
    act: 'idle',
    t: 0,
    s: 0,
    step: 0,
    body: freshBody(),
    askedAt: LONG_AGO,
    playedAt: LONG_AGO,
    provedAt: LONG_AGO,
    there: false,
    side: 1,
    mindAt: LONG_AGO,
    think: 0,
    mouth: false,
    turn: 0,
    shake: 0,
    nod: 0,
  }
}

const flies = (id: Id) => id === 'volt' || id === 'luna'
const toward = (a: Point, b: Point): 1 | -1 => (b.x >= a.x ? 1 : -1)
export const faceTo = (k: Life, p: Point) => {
  if (Math.abs(p.x - k.x) > 3) k.face = toward(k, p)
}
export const jump = (k: Life, high: number) => {
  if (k.hop <= 0) k.vz = hopStart(high)
}
const part = (k: Life, step: number) => {
  k.step = step
  k.s = 0
}

/** Whether a kin can run straight from one place to another. */
export function clearRun(a: Point, b: Point, open: (x: number, y: number) => boolean): boolean {
  const n = Math.ceil(distance(a, b) / 8)
  for (let i = 1; i <= n; i++) if (!open(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false
  return true
}

type Footing = Pick<LifeWorld, 'open' | 'grip' | 'route'> & { id?: Id }

/** Moves a kin by the speed it has, over open ground. Led somewhere that is not open, it may walk off it. */
function carryOn(k: Life, h: number, w: Footing): boolean {
  const vel = { vx: k.vx, vy: k.vy },
    speed = Math.hypot(k.vx, k.vy)
  let stopped = false
  if (speed > 0.5) {
    const stray = !w.open(k.x, k.y)
    stopped = slideMove(k, vel, h, (x, y) => stray || w.open(x, y))
    if (Math.abs(vel.vx) > 6) k.face = vel.vx > 0 ? 1 : -1
  } else vel.vx = vel.vy = 0
  k.vx = vel.vx
  k.vy = vel.vy
  return stopped
}
/**
 * The hold of paws dug in at a gallop. Feet that walk find some on frost and snow (`gripOf` in fields.ts). Paws that
 * are dug in tear through the white and slide on it, from half a coat on as far as they ever do.
 */
export const dugIn = (grip: number, white: number): number => Math.min(grip, 1 - 0.7 * clamp(white / 0.5, 0, 1))
/** Its legs bring it to a stand. */
export function halt(k: Life, h: number, w: Footing, tune: WalkTune = KIN_FOLLOW) {
  const vel = { vx: k.vx, vy: k.vy }
  stepWalker(vel, { x: 0, y: 0 }, tune, 1, w.grip(k.x, k.y), h)
  Object.assign(k, vel)
  carryOn(k, h, w)
}
/** The bounce of its gait, or the height a flier keeps. */
export function gait(k: Life, h: number, id: Id | undefined, going: boolean, high = BOUNCE) {
  if (id && flies(id)) {
    k.hop = relax(k.hop, going ? high + 4 : 0, 0.16, h)
    k.vz = 0
    return
  }
  if (going) jump(k, high)
  if (k.vz !== 0 || k.hop > 0) {
    const hp = { z: k.hop, vz: k.vz }
    hopStep(hp, h)
    k.hop = hp.z
    k.vz = hp.vz
  }
}
/**
 * One step on the way to a place, on real legs, round what stands in the way. True once it is there, or as near as it
 * can get.
 */
export function trot(k: Life, to: Point, h: number, w: Footing, top = KIN_FOLLOW.top): boolean {
  const tune = top === KIN_FOLLOW.top ? KIN_FOLLOW : { ...KIN_FOLLOW, top }
  if (!k.way || distance(k.way.to, to) > 5) {
    const straight = !w.route || clearRun(k, to, w.open),
      route = straight ? [] : w.route!(k, to).map((p) => ({ x: p.x, y: p.y }))
    if (straight || w.open(to.x, to.y) || !route.length) route.push({ x: to.x, y: to.y })
    k.way = { to: { x: to.x, y: to.y }, route, stuck: k.way?.stuck ?? 0 }
  }
  const way = k.way,
    grip = w.grip(k.x, k.y),
    vel = { vx: k.vx, vy: k.vy },
    want = routeWant(k, vel, way.route, tune, 1, grip)
  let there = way.route.length === 0
  stepWalker(vel, want, tune, 1, grip, h)
  Object.assign(k, vel)
  carryOn(k, h, w)
  way.stuck = !there && Math.hypot(k.vx, k.vy) < 6 ? way.stuck + h : 0
  if (way.stuck > 0.6) there = true
  gait(k, h, w.id, !there && Math.hypot(k.vx, k.vy) > 30)
  return there
}
/** It keeps within 32 units of the child, the way it always walks beside them. */
function tag(k: Life, h: number, w: LifeWorld) {
  const space = distance(k, w.hero),
    over = space - 32,
    grip = w.grip(k.x, k.y),
    vel = { vx: k.vx, vy: k.vy },
    share = over > 0 ? Math.min(1, arriveSpeed(over, KIN_FOLLOW, grip) / KIN_FOLLOW.top) / space : 0
  stepWalker(vel, { x: (w.hero.x - k.x) * share, y: (w.hero.y - k.y) * share }, KIN_FOLLOW, 1, grip, h)
  Object.assign(k, vel)
  carryOn(k, h, w)
  gait(k, h, w.id, Math.hypot(k.vx, k.vy) > 30)
}

/** The place beside the child: on the side the kin is on, or on the other where there is no room. A little in front. */
export function seatBy(k: Life, w: Pick<LifeWorld, 'hero' | 'open' | 'side'>, off = TOUCHING): Point | undefined {
  const first = w.side ?? k.side
  for (const side of [first, -first]) {
    const p = { x: w.hero.x + side * off, y: w.hero.y + 1 }
    if (w.open(p.x, p.y)) return p
  }
  return undefined
}

const NEXT_TO: readonly Act[] = ['sit', 'lean', 'sleep']
const OWN_PLACE: readonly Act[] = ['bask', 'cover', 'flop']
const SCRIPT: readonly Act[] = ['ask', 'proud', 'greet', 'stretch']

/** Everything it would like now, and how much. The child going somewhere is the strongest want of an ordinary day. */
export function wants(k: Life, w: LifeWorld): Partial<Record<Act, number>> {
  const far = distance(k, w.hero),
    own = OWN_PLACE.includes(k.act),
    going = w.heroSpeed > 20,
    leaving = going && (!own || far > STRAY),
    out: Partial<Record<Act, number>> = { idle: 0.5 }
  if (far > LEASH) return { follow: 100 }
  if (leaving || far > STRAY + 20) out.follow = 2
  // Safety, and no wish: under thunder it is at the door or at the side of the child, and never under a tree.
  if (w.thunder) return { ...out, press: 9 }
  if ((k.act === 'flop' ? k.body.breath < FRESH : k.body.breath < SPENT) && !leaving) out.flop = 3
  if (w.rain > 0 && w.id !== 'dew' && w.crown && (k.act === 'cover' || !going)) {
    const off = distance(w.crown, w.hero)
    // A child who stands there too has the kin beside them all the same.
    if (off <= STRAY && !(w.still >= SIT_AFTER && off < 34)) out.cover = 2.5
  }
  // Warm stone is worth lying on until the warmth has gone through and through. A Rillip has that with rain.
  if (!leaving && (w.still >= 4 || k.act === 'bask')) {
    if (w.id === 'dew' && w.rain > 0) out.bask = 0.8
    else if (w.daylight && w.sunny && w.rock && w.rock.warmer >= 0.3 && distance(w.rock, w.hero) <= TOY_REACH)
      out.bask = k.body.warm < 0.75 * w.rock.warmer ? 0.8 : 0.4
  }
  if (!going && w.still >= SIT_AFTER && seatBy(k, w)) {
    out.sit = 1
    if (w.still >= LEAN_AFTER) out.lean = 1.25
    if (w.still >= SLEEP_AFTER && (k.act === 'sleep' || k.body.breath > LIVELY)) out.sleep = 1.6
  }
  if (
    w.mayAsk && w.toy && w.t - k.playedAt > PLAY_GAP && w.t - k.askedAt > ASK_GAP && k.body.breath > LIVELY &&
    w.heroSpeed < 60 && w.still < LEAN_AFTER && w.rain <= 0 && far < STRAY && distance(w.toy, w.hero) <= TOY_REACH
  )
    out.ask = 1.7
  return out
}

/** It begins something. What it was at is over, but for the place beside the child, which it keeps. */
function become(k: Life, act: Act, w: Pick<LifeWorld, 't'>, out: LifeEvent[]) {
  if (act === k.act) return
  const stays = k.there && NEXT_TO.includes(k.act) && NEXT_TO.includes(act)
  if (k.act === 'sleep' && k.there) {
    out.push({ kind: 'woke' })
    if (act === 'follow' || act === 'idle') act = 'stretch'
  }
  if (act !== 'follow' && act !== 'idle' && act !== 'stretch') k.mindAt = w.t
  Object.assign(k, { act, t: 0, there: stays, way: undefined, to: undefined, think: 0, turn: 0, dash: undefined })
  part(k, 0)
}

/** A child has opened the valley: the kin is some way off, busy, and has not seen them yet. Or it is asleep, near by. */
export function greet(k: Life, w: LifeWorld, asleep: boolean) {
  become(k, 'greet', w, [])
  if (asleep) part(k, 10)
  k.face = asleep ? toward(k, w.hero) : (-toward(k, w.hero) as 1 | -1)
}
/** Something went well, with the child looking on: a lap round them, or two hops where there is no room for one. */
export function prance(k: Life, w: LifeWorld) {
  if (w.t - k.provedAt < LAP_GAP) return
  k.provedAt = w.t
  become(k, 'proud', w, [])
  let room = true
  for (let i = 0; i < 12 && room; i++) {
    const a = (i / 12) * Math.PI * 2
    room = w.open(w.hero.x + Math.cos(a) * LAP, w.hero.y + Math.sin(a) * LAP)
  }
  if (!room) part(k, 1)
}

/** One fixed step of its day. The body (`stepBody`) is stepped by whoever knows what it feels. */
export function stepLife(k: Life, h: number, w: LifeWorld): LifeEvent[] {
  const out: LifeEvent[] = [],
    b = k.body
  k.t += h
  k.s += h
  k.nod = Math.max(0, k.nod - h)
  k.shake = Math.max(0, k.shake - h)
  // Thunder frightens it. It eases a little by itself at the side of the child, and a stroke halves it.
  if (w.thunder) b.tremble = b.tremble < 0.02 ? 1 : relax(b.tremble, 0.35, 30, h)
  else b.tremble = b.tremble < 0.02 ? 0 : relax(b.tremble, 0, 3, h)

  const list = wants(k, w),
    score = (a: Act) => list[a] ?? 0
  let best: Act = 'idle'
  for (const a of Object.keys(list) as Act[]) if (score(a) > score(best)) best = a
  k.think += h
  const script = SCRIPT.includes(k.act)
  // The child goes, or there is danger: that does not wait for it to make up its mind. Following is no new want.
  if (best === 'press' && k.act !== 'press') become(k, 'press', w, out)
  else if (script) {
    if (best === 'follow' && score(best) > 50 && k.act !== 'greet') become(k, 'follow', w, out)
    else if (k.act === 'proud' && w.heroSpeed > 60) become(k, 'follow', w, out)
  } else if (best === 'follow') become(k, 'follow', w, out)
  else if (k.act === 'follow' && w.heroSpeed <= 20 && distance(k, w.hero) < 36) become(k, 'idle', w, out)
  else if (k.think >= 0.5) {
    k.think = 0
    // What it was at has nothing left in it: back to standing by the child. That is no new want either.
    if (score(k.act) === 0 && k.act !== 'follow') become(k, 'idle', w, out)
    else if (best !== k.act && score(best) > 1.2 * score(k.act) && w.t - k.mindAt >= 4) {
      if (NEXT_TO.includes(best) && !NEXT_TO.includes(k.act)) k.side = toward(w.hero, k)
      if (best === 'press') k.side = toward(w.hero, k)
      become(k, best, w, out)
    }
  }
  doing(k, h, w, out)
  // Wet through, and out of the rain at last.
  if (b.wet >= SOPPY && (w.rain <= 0 || w.covered) && w.id !== 'dew' && k.shake <= 0 && Math.hypot(k.vx, k.vy) < 30) {
    b.wet /= 2
    k.shake = 0.7
    out.push({ kind: 'shook' })
  }
  return out
}

/** One step of what it is at. */
function doing(k: Life, h: number, w: LifeWorld, out: LifeEvent[]) {
  const rest = () => {
    halt(k, h, w)
    gait(k, h, w.id, false)
  }
  /** Goes to a place and stays there. True once it is there. */
  const settle = (to: Point | undefined) => {
    if (!to) {
      rest()
      return false
    }
    if (k.there && distance(k, to) > 5) {
      k.there = false
      k.way = undefined
    }
    if (!k.there) k.there = trot(k, to, h, w)
    else rest()
    return k.there
  }
  switch (k.act) {
    case 'follow':
    case 'idle':
      return tag(k, h, w)
    case 'sit':
    case 'lean':
    case 'sleep': {
      const seat = seatBy(k, w)
      if (seat) k.side = toward(w.hero, seat)
      if (!settle(seat)) return
      faceTo(k, w.hero)
      if (k.step === 0) {
        part(k, 1)
        if (k.act === 'lean') out.push({ kind: 'leaned' })
        if (k.act === 'sleep') out.push({ kind: 'slept' })
      }
      return
    }
    case 'stretch':
      rest()
      if (k.s >= STRETCH) become(k, w.heroSpeed > 20 ? 'follow' : 'idle', w, out)
      return
    case 'flop':
      return rest()
    case 'bask':
      // A Rillip in the rain stays where it is, with its face up.
      k.step = w.id === 'dew' && w.rain > 0 ? 1 : 0
      if (k.step === 1) {
        k.there = true
        return rest()
      }
      if (settle(w.rock)) faceTo(k, w.hero)
      return
    case 'cover':
      if (settle(w.crown)) faceTo(k, w.hero)
      return
    case 'press':
      if (settle(w.door ?? seatBy(k, w, 11))) faceTo(k, w.hero)
      return
    case 'proud':
      return lap(k, h, w, out, rest)
    case 'greet':
      return meet(k, h, w, out, rest)
    case 'ask':
      return asking(k, h, w, out, rest)
  }
}

function lap(k: Life, h: number, w: LifeWorld, out: LifeEvent[], rest: () => void) {
  if (k.step === 0) {
    const a = Math.atan2(k.y - w.hero.y, k.x - w.hero.x)
    if (k.dash) {
      // How much farther round it has come since the last step.
      const was = Math.atan2(k.dash.y, k.dash.x)
      k.turn += Math.atan2(Math.sin(a - was), Math.cos(a - was))
    }
    k.dash = { x: Math.cos(a), y: Math.sin(a) }
    // No faster than the ground can turn it on a circle this small: v^2 / r is all the push there is.
    const grip = w.grip(k.x, k.y),
      top = Math.min(135, Math.sqrt(0.6 * grip * KIN_FOLLOW.a0 * LAP)),
      on = { x: w.hero.x + Math.cos(a + 0.55) * LAP, y: w.hero.y + Math.sin(a + 0.55) * LAP },
      d = distance(k, on) || 1,
      vel = { vx: k.vx, vy: k.vy }
    stepWalker(vel, { x: (on.x - k.x) / d, y: (on.y - k.y) / d }, { ...KIN_FOLLOW, top }, 1, grip, h)
    Object.assign(k, vel)
    carryOn(k, h, w)
    gait(k, h, w.id, true, 6)
    if (k.turn >= Math.PI * 2 || k.t > 6) {
      if (k.turn >= Math.PI * 2) out.push({ kind: 'lapped' })
      part(k, 1)
    }
    return
  }
  // Two hops, looking at the child.
  if (k.hop <= 0 && k.vz === 0 && Math.hypot(k.vx, k.vy) < 40 && !(w.id && flies(w.id))) {
    if (k.step >= 3) return become(k, 'idle', w, out)
    faceTo(k, w.hero)
    part(k, k.step + 1)
    halt(k, h, w)
    jump(k, 9)
    gait(k, h, undefined, false)
    return
  }
  rest()
  if (k.s > 1.2) become(k, 'idle', w, out)
}

/** It meets the child: head up, a call, a gallop, and paws dug in at the last moment. The ground says where it stops. */
function meet(k: Life, h: number, w: LifeWorld, out: LifeEvent[], rest: () => void) {
  const next = (n: number) => part(k, n)
  switch (k.step) {
    case 0: // Busy with something in the grass.
      rest()
      if (k.s > 1.1) next(1)
      return
    case 1: // What was that?
      rest()
      if (k.s > 0.25) faceTo(k, w.hero)
      if (k.s <= 0.6) return
      out.push({ kind: 'called' })
      jump(k, 8)
      return next(2)
    case 2:
      rest()
      if (k.s > 0.55) {
        k.side = toward(w.hero, k)
        next(3)
      }
      return
    case 3: {
      // On dry grass it stops beside the child and does not hide them. Where the ground is slippery it goes on by.
      const to = { x: w.hero.x + k.side * (TOUCHING + 6), y: w.hero.y + 2 },
        dx = to.x - k.x,
        dy = to.y - k.y,
        d = Math.hypot(dx, dy)
      // Or it is past already, on its way by. From straight above or below it has not even begun, however it looks.
      if (d <= BRAKE_AT || (dx * k.side > 0 && d < 2 * BRAKE_AT)) {
        k.dash = { x: k.x, y: k.y }
        out.push({ kind: 'skidded' })
        return next(4)
      }
      if (w.route && !clearRun(k, to, w.open)) {
        // Something has come between them. It runs round that, and there is no slide at the end.
        if (trot(k, to, h, w)) next(6)
        return
      }
      const vel = { vx: k.vx, vy: k.vy }
      stepWalker(vel, { x: dx / d, y: dy / d }, KIN_FOLLOW, 1, w.grip(k.x, k.y), h)
      Object.assign(k, vel)
      carryOn(k, h, w)
      gait(k, h, w.id, true, 6)
      if (k.s > 5) next(6)
      return
    }
    case 4: {
      const way = k.face
      halt(k, h, { ...w, grip: (x, y) => dugIn(w.grip(x, y), w.white?.(x, y) ?? 0) }, BRAKE)
      gait(k, h, w.id, false)
      k.face = way
      if (Math.hypot(k.vx, k.vy) > 2) return
      // On the far side of the child, or well short of them.
      return next((k.x - w.hero.x) * k.side < 0 || distance(k, w.hero) > 25 ? 5 : 6)
    }
    case 5: // It has slid right past. It did not mean to.
      rest()
      if (k.s > 0.45) faceTo(k, w.hero)
      if (k.s < 0.95) return
      k.side = toward(w.hero, k)
      if (trot(k, seatBy(k, w) ?? w.hero, h, w)) next(6)
      return
    case 6:
    case 7:
      if (k.s <= h) {
        if (k.step === 6) out.push({ kind: 'arrived' })
        faceTo(k, w.hero)
        k.hop = Math.max(0, k.hop)
        if (!flies(w.id)) jump(k, 8)
      }
      halt(k, h, w)
      gait(k, h, undefined, false)
      if (k.s < 0.45) return
      return k.step === 6 ? next(7) : next(8)
    case 8:
      rest()
      if (k.s > 0.9) become(k, 'idle', w, out)
      return
    case 10: // Asleep in the dark, close by.
      rest()
      if (k.s > 1.4) next(11)
      return
    case 11:
      rest()
      faceTo(k, w.hero)
      if (k.s > 0.9) {
        out.push({ kind: 'called' })
        k.side = toward(w.hero, k)
        next(12)
      }
      return
    default:
      if (trot(k, seatBy(k, w) ?? w.hero, h, w, 110) || k.s > 4) next(6)
  }
}

/** It brings something to play with, puts it down before the child, and bows. Left alone, it plays by itself. */
function asking(k: Life, h: number, w: LifeWorld, out: LifeEvent[], rest: () => void) {
  const toy = w.toy,
    off = distance(k, w.hero),
    walks = w.heroSpeed > 20,
    done = () => become(k, 'idle', w, out),
    /** The way from the child to the kin, as an arrow. */
    ux = off > 1 ? (k.x - w.hero.x) / off : k.side,
    uy = off > 1 ? (k.y - w.hero.y) / off : 0
  k.askedAt = w.t
  if (k.step === 0) {
    if (!toy || off > STRAY + 20) return done()
    k.toy = toy.id
    if (trot(k, { x: toy.x - toward(k, toy) * 7, y: toy.y }, h, w)) {
      if (distance(k, toy) > 14) return done()
      part(k, 1)
    }
    return
  }
  if (k.step === 1) {
    rest()
    if (!toy) return done()
    faceTo(k, toy)
    if (k.s < 0.35) return
    k.mouth = true
    out.push({ kind: 'took', id: k.toy! })
    k.to = undefined
    return part(k, 2)
  }
  if (k.step === 2) {
    // The child has gone on without it: it lets go, and trots along.
    const put = { x: w.hero.x + ux * (TOY_AT + 7), y: w.hero.y + uy * (TOY_AT + 7) }
    if (off > STRAY || k.s > 8) {
      k.mouth = false
      out.push({ kind: 'put', id: k.toy! })
      return done()
    }
    if (!k.to || distance(k.to, put) > 30) k.to = w.open(put.x, put.y) ? put : { x: k.x, y: k.y }
    if (!trot(k, k.to, h, w)) return
    rest()
    faceTo(k, w.hero)
    if (k.s < 0.2) return
    k.mouth = false
    out.push({ kind: 'put', id: k.toy! })
    k.dash = { x: ux, y: uy }
    return part(k, 3)
  }
  if (k.step === 3) {
    // Two steps back, looking at the child all the time.
    const vel = { vx: k.vx, vy: k.vy },
      going = k.s < 0.42
    stepWalker(vel, going ? { x: k.dash!.x * 0.3, y: k.dash!.y * 0.3 } : { x: 0, y: 0 }, KIN_FOLLOW, 1, w.grip(k.x, k.y), h)
    Object.assign(k, vel)
    carryOn(k, h, w)
    gait(k, h, w.id, going, 2.5)
    faceTo(k, w.hero)
    if (k.s < 0.6) return
    out.push({ kind: 'asked' })
    return part(k, 4)
  }
  if (k.step === 4) {
    // It bows, and hops, and bows again.
    rest()
    // Somebody has picked it up: that is all it wanted.
    if (!toy) {
      jump(k, 9)
      return done()
    }
    faceTo(k, w.hero)
    if (k.s % 2.6 < h && k.s > 1 && !flies(w.id)) jump(k, 6)
    if (k.s > 8 || (walks && off > 40)) {
      k.turn = 0
      return part(k, 5)
    }
    return
  }
  // Then it plays by itself, and is just as happy: a push with the nose, and after it. It goes along with the child.
  if (!toy || off > STRAY || k.turn >= 3) {
    if (k.turn >= 3 && !flies(w.id)) jump(k, 7)
    return done()
  }
  if (!trot(k, { x: toy.x - toward(k, toy) * 8, y: toy.y }, h, w, 120) && k.s < 3) return
  rest()
  if (k.s < 0.5) return
  // Toward the child who walks on. If they are not going anywhere, round about and never far.
  const a = walks || off > 55 ? Math.atan2(w.hero.y - toy.y, w.hero.x - toy.x) : w.rand() * Math.PI * 2
  for (let i = 0; i < 8; i++) {
    const to = { x: toy.x + Math.cos(a + i * 0.8) * 30, y: toy.y + Math.sin(a + i * 0.8) * 30 }
    if (!w.open(to.x, to.y) || distance(to, w.hero) < 18) continue
    faceTo(k, to)
    out.push({ kind: 'nudged', id: toy.id, to })
    break
  }
  k.way = undefined
  k.turn++
  part(k, 5)
}

// ---------- how that looks ----------

const SITS: Pose = { sy: 0.9, rot: 0, dx: 0, lie: false, sits: true }
const LIES: Pose = { sy: 0.7, rot: 0, dx: 0, lie: true }
const NOSE_DOWN = 0.2
const still = (k: Life) => Math.hypot(k.vx, k.vy) < 12

/** What moves too quickly to be eased from one pose to the next: a shiver of one pixel, and wet fur flung about. */
export function shiver(k: Life, reduced: boolean): { dx: number; rot: number } | undefined {
  if (reduced) return undefined
  const dx = k.body.tremble > 0.05 && still(k) ? Math.sin(k.t * 74) * Math.min(1, 0.55 + k.body.tremble) : 0,
    rot = k.shake > 0 ? Math.sin(k.shake * 52) * 0.13 * Math.min(1, k.shake * 3) : 0
  return dx || rot ? { dx, rot } : undefined
}
/** How it holds itself in what it is at. With less motion it does not breathe, and all else is the same. */
export function poseOf(k: Life, reduced: boolean): Pose {
  const wave = (period: number) => (reduced ? 0 : Math.sin((k.t / period) * Math.PI * 2)),
    /** Toward the child. */
    to = -k.side
  switch (k.act) {
    case 'sit':
      return k.there ? SITS : UPRIGHT
    case 'lean':
      return k.there ? { ...SITS, rot: 0.13 * to, dx: 2 * to } : UPRIGHT
    case 'sleep':
      return k.there ? { ...LIES, sy: LIES.sy + 0.028 * wave(BREATH_CYCLE), rot: 0.06 * to, dx: 2 * to } : UPRIGHT
    case 'stretch': {
      // Down in front, then up on its toes.
      const u = clamp(k.s / STRETCH, 0, 1)
      return u < 0.55 ? { sy: 0.8, rot: k.face * 0.2, dx: 0, lie: false } : { sy: 1.1, rot: -k.face * 0.08, dx: 0, lie: false }
    }
    case 'flop': {
      if (!still(k)) return UPRIGHT
      if (k.nod > 0) return { sy: 0.84, rot: -k.face * 0.1, dx: 0, lie: true }
      // Out of breath: quick and deep at first, and slower as it comes back.
      const spent = clamp(1 - k.body.breath, 0, 1)
      return { sy: 0.62 + 0.05 * spent * wave(0.42 + 0.5 * k.body.breath), rot: 0, dx: 0, lie: true }
    }
    case 'bask':
      if (k.step === 1) return { sy: 1, rot: -k.face * 0.17, dx: 0, lie: false }
      return k.there ? { ...LIES, sy: LIES.sy + 0.02 * wave(4) } : UPRIGHT
    case 'cover':
      return k.there ? SITS : UPRIGHT
    case 'press':
      return k.there ? { sy: 0.8, rot: 0.1 * to, dx: 2 * to, lie: false } : UPRIGHT
    case 'proud':
      return k.step === 0 ? { sy: 1.04, rot: -k.face * 0.05, dx: 0, lie: false } : UPRIGHT
    case 'ask':
      if (k.step === 1 || (k.step === 2 && k.s < 0.1)) return { sy: 0.88, rot: k.face * NOSE_DOWN, dx: 0, lie: false }
      // The bow: chest to the ground and the tail up.
      if (k.step === 4 && k.s % 2.6 < 1.5) return { sy: 0.86, rot: k.face * 0.3, dx: 0, lie: false }
      return UPRIGHT
    case 'greet':
      switch (k.step) {
        case 0: // Its nose goes along the grass.
          return { sy: 0.9, rot: k.face * (NOSE_DOWN + 0.06 * wave(0.5)), dx: 0, lie: false }
        case 1:
        case 2:
          return { sy: 1.06, rot: -k.face * 0.06, dx: 0, lie: false }
        case 3:
          return { sy: 0.95, rot: k.face * 0.1, dx: 0, lie: false }
        case 4: // Paws in front, and leaning back against the slide.
          return { sy: 0.88, rot: -k.face * 0.26, dx: 0, lie: false }
        case 5: // Up on its toes: where has the child gone?
          return k.s < 0.95 ? { sy: 1.08, rot: -k.face * 0.05, dx: 0, lie: false } : UPRIGHT
        case 8:
          return { sy: 0.95, rot: 0.1 * to, dx: to, lie: false }
        case 10:
          return { ...LIES, sy: LIES.sy + 0.028 * wave(BREATH_CYCLE) }
        case 11:
          return { sy: 0.84, rot: -k.face * 0.08, dx: 0, lie: true }
        default:
          return UPRIGHT
      }
    default:
      return UPRIGHT
  }
}
