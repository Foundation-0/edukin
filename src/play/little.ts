/**
 * Somebody small.
 *
 * Some days after a kin has first done by itself what the child told it, a small Spriglet lives in the meadow. Nobody
 * says so. The companion finds it before the child does, and runs straight at it, delighted, and it bolts: the very
 * mistake the child made on the first morning. The companion looks at the child. A child who keeps still shows it
 * how, and it lies down flat, and the small one creeps closer.
 *
 * The small one is a `Shy` like the first one and is moved by the same `stepShy`. Only who it minds is another: the
 * companion, and the child when the child walks inside its ring (`worry`). Seeds that the child or the companion sends
 * are gifts, those of the wind are not (`isGift`). Won over, it does not join anybody. It stays in its own meadow,
 * comes out when they are there, and plays.
 *
 * It grows by the days of the valley, whatever the child does: nobody has to look after it, and nothing is lost.
 *
 * Rules only. All times are seconds of the physics clock, but for those that say game minutes. Nothing here draws or
 * rolls dice of its own, and only `Little` is saved.
 */
import { BEANS_AT } from '../living/reach'
import { trailDistance } from '../living/specimens'
import type { Specimen } from '../living/types'
import { distance, halfH, halfW, home, river, type Point } from '../land'
import type { Id } from '../game'
import { clamp } from '../physics/num'
import { isShowId, type ShowId } from '../physics/shows'
import { NEW_GAP, mayBeNew } from './calm'
import { CALM_AFTER, LEE_REACH, LEE_SHARE, type LeeSpot } from './habits'
import { FRESH, LEASH, LIVELY, SPENT, STRAY, UPRIGHT, clearRun, faceTo, freshLife, gait, halt, stepBody, trot, type Life, type LifeWorld, type Pose } from './kinlife'
import { BOLD, FOLLOW, freshShy, shyRadius, stepShy, type Shy, type ShyEvent, type ShyState, type ShyWorld } from './shy'
import { hopStart } from '../physics/walker'
import type { Play, Seed } from './types'

/** What is kept of the small one. */
export interface Little {
  /** The game minute it was first there. Its size comes from this alone. */
  since: number
  /** 0 to 1, as for the first shy kin. At 1 it is bold, and it stays so. */
  trust: number
  den: Point
  /** What the companion has told it in the child's words, and the game minute of that. */
  knows: Partial<Record<ShowId, number>>
}

export const DAY = 1440
/** Its size against a grown Spriglet as it is first seen, and the most it grows to. */
export const SIZE_NOW = 0.45
export const SIZE_MOST = 0.78
/** Days of the valley in which it makes up all but a third of what it still has to grow. */
const GROW_DAYS = 6

/** Growth as von Bertalanffy wrote it down: quick while it is small, and ever slower toward its full size. */
export const littleScale = (days: number): number =>
  SIZE_MOST - (SIZE_MOST - SIZE_NOW) * Math.exp(-Math.max(0, days || 0) / GROW_DAYS)
export const littleDays = (l: Little, minute: number): number => Math.max(0, minute - l.since) / DAY || 0

export const freshLittle = (den: Point, minute: number): Little => ({
  since: minute,
  trust: 0,
  den: { x: Math.round(den.x), y: Math.round(den.y) },
  knows: {},
})
export const isBold = (l: Little | undefined): l is Little => !!l && l.trust >= 1

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Strict restore. A bad place, trust or minute drops the whole; a bad idea drops only itself. */
export function restoreLittle(raw: unknown): Little | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>,
    den = r.den as Record<string, unknown> | null | undefined
  if (!finite(r.since) || r.since < 0 || !finite(r.trust) || r.trust < 0 || r.trust > 1) return undefined
  if (!den || typeof den !== 'object' || !finite(den.x) || !finite(den.y)) return undefined
  if (Math.abs(den.x) > halfW || Math.abs(den.y) > halfH) return undefined
  const knows: Little['knows'] = {}
  if (r.knows && typeof r.knows === 'object' && !Array.isArray(r.knows))
    for (const [id, t] of Object.entries(r.knows as Record<string, unknown>))
      if (isShowId(id) && finite(t) && t >= 0) knows[id] = t
  return { since: r.since, trust: r.trust, den: { x: den.x, y: den.y }, knows }
}

// ---------- when it comes, and where it lives ----------

/** Game minutes after a kin first used an idea of the child's before there is somebody small. */
export const LITTLE_AFTER = DAY

/**
 * Whether it is there from now on. `dry`: it is daylight and nothing falls from the sky. There is only ever one.
 * An idea used for the first time is new to the child as well, sketch or none, so the minutes in `habits` count too.
 */
export function littleDue(p: Pick<Play, 'firsts' | 'habits'> & { little?: Little }, minute: number, lead: Id | undefined, dry: boolean): boolean {
  const first = p.firsts['first-remembered']
  if (p.little || lead !== 'pip' || !dry || first === undefined) return false
  return minute - first >= LITTLE_AFTER && mayBeNew(p.firsts, minute) && Object.values(p.habits ?? {}).every((t) => t > minute || minute - t >= NEW_GAP)
}

/** The middle of the meadow it keeps to, how far from that its den may be, and how far from the cottage door. */
export const MEADOW: Point = { x: -60, y: 0 }
export const MEADOW_R = 500
export const DOOR_CLEAR = 90
/** Not one place in a hundred of that meadow is fit for it, so all of it is looked at, on a grid this wide. */
const DEN_GRID = 14
/** It likes a clock upwind so much that it lives this much farther off for one. */
const CLOCK_WORTH = 300
/** And this much farther off to be on the child's own side of the river, where nobody has to look for a bridge. */
const BANK_WORTH = 400

export interface DenWorld {
  hero: Point
  /** Points downwind. */
  down: Point
  /** What grows and stands in the valley. */
  plants: readonly Pick<Specimen, 'x' | 'y' | 'kind'>[]
  /** The ripe dandelion clocks. */
  ripe: readonly Point[]
  /** Free ground where a small animal can be seen whole, and ground it can run on (as for `ShyWorld`). */
  clear: (x: number, y: number) => boolean
  open: (x: number, y: number) => boolean
  /** The child could see a tuft of grass there now, or nearly. */
  inView: (p: Point) => boolean
  rand: () => number
}

/**
 * The tuft of grass it lives in: plain grass as for the first shy one (`firstDen` in view.ts), but where the child does
 * not see it appear. Of the places that fit it takes one near the child, with a clock upwind of it if there is any.
 * Null when nothing fits now. Then it comes another time.
 */
export function littleDen(w: DenWorld): Point | null {
  let best: Point | null = null,
    least = Infinity
  // The grid lies a little differently each time, so that no two valleys have the same den.
  const n = Math.floor((2 * MEADOW_R) / DEN_GRID) + 1,
    line = (mid: number) => {
      const from = mid - MEADOW_R + w.rand() * DEN_GRID
      return Array.from({ length: n }, (_, i) => Math.round(from + i * DEN_GRID))
    },
    xs = line(MEADOW.x),
    ys = line(MEADOW.y),
    // Most of the meadow is full. Every plant crosses off the few places by it, so that not every place asks every plant.
    full = new Uint8Array(n * n),
    near = (at: readonly number[], v: number, r: number) => {
      const from = Math.max(0, Math.floor((v - r - at[0]) / DEN_GRID) - 1),
        to = Math.min(n - 1, Math.ceil((v + r - at[0]) / DEN_GRID) + 1),
        out: number[] = []
      for (let i = from; i <= to; i++) if (Math.abs(at[i] - v) < r) out.push(i)
      return out
    }
  for (const s of w.plants) {
    const rows = near(ys, s.y, ELBOW.y)
    if (rows.length) for (const i of near(xs, s.x, ELBOW.x)) for (const j of rows) full[i * n + j] = 1
  }
  const bank = (p: Point) => p.x < river(p.y),
    own = bank(w.hero),
    // Of the plants only the broad things are left to ask about.
    rest = { ...w, plants: w.plants.filter((s) => s.kind === 'structure') }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (full[i * n + j]) continue
      const p = { x: xs[i], y: ys[j] },
        off = distance(p, w.hero) + (bank(p) === own ? 0 : BANK_WORTH)
      if (off >= least || distance(p, MEADOW) > MEADOW_R) continue
      const cost = off + (clockFor(w.ripe, { ...p, trust: 0 }, w.down) ? 0 : CLOCK_WORTH)
      if (cost >= least || !fitsDen(p, rest)) continue
      least = cost
      best = p
    }
  return best
}
/** How much room it wants round it, across and up or down the map. */
const ELBOW = { x: 30, y: 24 }
/** Whether a place is fit for the den. */
export function fitsDen(p: Point, w: Omit<DenWorld, 'rand' | 'hero' | 'ripe'>): boolean {
  return (
    distance(p, home) >= DOOR_CLEAR &&
    !w.inView(p) &&
    !w.plants.some((s) => {
      const dx = Math.abs(s.x - p.x),
        dy = Math.abs(s.y - p.y)
      return (dx < ELBOW.x && dy < ELBOW.y) || (s.kind === 'structure' && dx < 44 && dy < 34)
    }) &&
    !(Math.abs(BEANS_AT.x - p.x) < 50 && Math.abs(BEANS_AT.y - p.y) < 36) &&
    trailDistance(p.x, p.y, 44) > 38 &&
    w.clear(p.x, p.y) &&
    w.clear(p.x - 12, p.y) &&
    w.clear(p.x + 12, p.y) &&
    // Room to run under seeds as they pass over.
    w.open(p.x + w.down.x * 45, p.y + w.down.y * 45) &&
    w.open(p.x + w.down.x * 90, p.y + w.down.y * 90)
  )
}

// ---------- the small one itself ----------

/** Seeds that somebody sent it. */
export const isGift = (by: Seed['by']): boolean => by === 'hero' || by === 'kin'

/**
 * A bold one is held this far under full trust in its `Shy`: at full trust `stepShy` would make a friend of it again at
 * every step. `Little` holds the 1.
 */
export const OUT = 0.98
/** Bold as it is, it goes no farther than this from its den, and never with anybody. */
export const RANGE = FOLLOW
/** A kin faster than this is running at somebody. Slower, it is stalking, belly to the grass, and that is no threat. */
export const RUSHES = 36

/** Its body as the page opens, from what was saved. It never hops at a clock to ask: that is the first one's way. */
export const wakeLittle = (l: Little): Shy => freshShy(l.den, Math.min(l.trust, OUT), true)

/** Who it is wary of now: the child, if they walk inside its ring, and else the kin. */
export function worry(little: Shy, hero: Point, heroMoving: boolean, kin: Point, kinMoving: boolean): { hero: Point; moving: boolean } {
  return heroMoving && distance(little, hero) < shyRadius(little.trust) ? { hero, moving: true } : { hero: kin, moving: kinMoving }
}

/** What the valley holds round it. The bodies are the live ones: seeds it catches are taken out of `seeds`. */
export interface LittleWorld extends Pick<ShyWorld, 'seeds' | 'open' | 'free' | 'grip' | 'seen' | 'rand'> {
  hero: Point
  heroMoving: boolean
  kin: Point
  /** Units a second. */
  kinSpeed: number
  /** The most it can come to trust them in this visit (`Suit.most`). Left out, there is no such limit. */
  most?: number
}

/** The world as `stepShy` wants it for the small one. `gift` is read by `stepShy` from the day it has that option. */
export function littleWorld(s: Shy, w: LittleWorld): ShyWorld & { gift: (by: Seed['by']) => boolean } {
  // Carried over the edge by a run, it can still get back.
  const near = (x: number, y: number) => s.trust < BOLD || Math.hypot(x - s.home.x, y - s.home.y) <= RANGE,
    held = near(s.x, s.y),
    free = w.free ?? w.open
  return {
    ...worry(s, w.hero, w.heroMoving, w.kin, w.kinSpeed > RUSHES),
    seeds: w.seeds,
    open: (x, y) => near(x, y) && w.open(x, y),
    free: (x, y) => (!held || near(x, y)) && free(x, y),
    grip: w.grip,
    seen: w.seen,
    rand: w.rand,
    gift: isGift,
  }
}

const RESTS: readonly ShyState[] = ['hide', 'peek', 'sit', 'come']

/** The next stretch of its way back into the meadow, or nothing where there is no way. */
function inward(s: Shy, w: LittleWorld): Point | undefined {
  const a = Math.atan2(MEADOW.y - s.y, MEADOW.x - s.x)
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.4, -1.4]) {
    const p = { x: s.x + Math.cos(a + turn) * 90, y: s.y + Math.sin(a + turn) * 90 }
    if (w.open(p.x, p.y) && clearRun(s, p, w.free ?? w.open)) return p
  }
  return undefined
}

/** One step of the small one, by the rules of every shy kin (`shy.ts`). `step` is there for the tests. */
export function stepLittle(s: Shy, h: number, w: LittleWorld, step: typeof stepShy = stepShy): ShyEvent[] {
  // They have gone out of its meadow. It does not wait at the edge: it goes home, and that is no sad thing.
  if (s.trust >= BOLD && RESTS.includes(s.state) && distance(w.kin, s.home) > RANGE && distance(s, s.home) > 10)
    Object.assign(s, { state: 'home', t: 0, to: { x: s.home.x, y: s.home.y }, hop: 0, vz: 0, apex: undefined })
  // Frightened again and again it may have run right out of the meadow, and then nobody would find it any more. With
  // nobody about it goes back, a stretch at a time. It looks for the way once a second and not at every step.
  if (s.state === 'hide' && s.t > 2 && s.t % 1 < h && distance(s, MEADOW) > MEADOW_R && distance(s, w.hero) > RANGE && distance(s, w.kin) > RANGE) {
    const to = inward(s, w)
    if (to) Object.assign(s, { state: 'home', t: 0, home: to, to: { ...to }, hop: 0, vz: 0, apex: undefined })
  }
  const had = s.trust,
    out = step(s, h, littleWorld(s, w))
  // Enough for one visit. It takes nothing away from it, and the seeds are as good to chase as ever.
  if (w.most !== undefined) s.trust = Math.min(s.trust, Math.max(had, w.most))
  if (out.some((e) => e.kind === 'befriended')) s.trust = OUT
  // It has all it wanted. Its head is not full of clocks any more.
  if (s.trust >= OUT && s.emote?.kind === 'ask') s.emote = undefined
  return out
}

/** Writes down what it has come to feel and where it lives. True when that is worth a save. */
export function keepLittle(l: Little, s: Shy, events: readonly ShyEvent[]): boolean {
  const trust = isBold(l) || events.some((e) => e.kind === 'befriended') ? 1 : Math.min(OUT, Math.round(s.trust * 1000) / 1000),
    lies = s.trust < BOLD && (s.state === 'hide' || s.state === 'peek'),
    at = lies ? s : s.home,
    den = { x: Math.round(clamp(at.x, -halfW, halfW)), y: Math.round(clamp(at.y, -halfH, halfH)) },
    bolder = trust !== l.trust && (trust >= 1 || Math.abs(trust - l.trust) >= 0.02 || events.length > 0),
    moved = distance(den, l.den) > 6
  if (bolder) l.trust = trust
  if (moved) l.den = den
  return bolder || moved
}

// ---------- how the companion wins it over ----------

/**
 * - `rush`: it runs straight at the small one, delighted.
 * - `ask`: the small one has bolted. It stands there with its ears down, and looks at the child.
 * - `flat`: the child keeps still, so it does too, flat on the grass.
 * - `send`: told about the wind, it stalks round to a clock upwind of the tuft and shakes it.
 * - `wait`: not told, it looks from the clock to the child and back.
 */
export type Court = 'rush' | 'ask' | 'flat' | 'send' | 'wait'

export interface CourtIn {
  /** The small one has just run away. */
  bolted: boolean
  /** Seconds the child has kept still. */
  heroStill: number
  /** The companion was told where the wind carries seeds. */
  taught: boolean
  /** There is a ripe clock upwind of the small one, and it is time for that. */
  clock: boolean
  little: ShyState
  /** Seconds in this part of it. */
  t: number
  /** The small one has come closer since the companion lay down. */
  crept: boolean
  /** The clock has been shaken. */
  sent: boolean
}

/** How long the child has to keep still before the companion does the same. */
export const COPY_AFTER = 3
/** It lies this long after the small one has come closer, and this long if it does not come, before it thinks of a clock. */
const LIE_AFTER = 6
const LIE_ANYWAY = 20
/** Seconds it looks from the clock to the child, and at most on its way to one. */
const WAIT_MAX = 25
const SEND_MAX = 16
/** Seconds between two clocks. */
export const SEND_GAP = 40
/**
 * How much more it can come to trust them in one visit, whatever they do. So it takes three visits, with a gift or two
 * in each, and every time it lives a little closer. The next visit begins when they have been farther off than `RANGE`
 * for `VISIT_GAP` seconds, and with a new day.
 */
export const VISIT_GAIN = 0.36
export const VISIT_GAP = 60
/** In all, the companion gives no more than this many seconds of its own day to one visit. */
export const VISIT_MAX = 150
/** It looks at a child who walks about for so long. Then it goes back to them. */
export const ASK_MAX = 20
/** Any shyer than this and it has not been shown yet how to go about it. */
export const GENTLE = 0.1
/** The pace of a kin on its belly. It does not bounce. */
export const STALK_PACE = 28

const AFTER_SEEDS: readonly ShyState[] = ['chase', 'pounce', 'joy']
const SETTLED: readonly ShyState[] = ['hide', 'peek', 'sit']

export function courtNext(c: Court, i: CourtIn): Court {
  if (i.bolted) return 'ask'
  switch (c) {
    case 'rush':
      // One that already sits with it does not run away from it.
      return i.little === 'sit' ? 'flat' : 'rush'
    case 'ask':
      return i.heroStill >= COPY_AFTER ? 'flat' : 'ask'
    case 'flat':
      if (!i.clock || !SETTLED.includes(i.little) || i.t < (i.crept ? LIE_AFTER : LIE_ANYWAY)) return 'flat'
      return i.taught ? 'send' : 'wait'
    case 'send':
      return i.sent || !i.clock || i.t > SEND_MAX ? 'flat' : 'send'
    case 'wait':
      return !i.clock || AFTER_SEEDS.includes(i.little) || i.t > WAIT_MAX ? 'flat' : 'wait'
  }
}

/** One visit of the companion to the small one. Not saved: the next visit begins from what the small one feels. */
export interface Suit {
  c: Court
  /** What the small one can come to feel in this visit: `LittleWorld.most`. */
  most: number
  t: number
  /** Seconds of the whole visit, and at what second of it a clock was last shaken or looked at. */
  age: number
  clockAt: number
  crept: boolean
  sent: boolean
  /** That it crept closer has been told. */
  told: boolean
  was: ShyState
  /** Seconds the two have been out of each other's meadow. */
  away: number
}

/** The first time it runs straight at it. Once the small one knows it a little, it begins where it left off. */
export const freshSuit = (trust: number): Suit => ({
  c: trust < GENTLE ? 'rush' : 'ask',
  most: trust + VISIT_GAIN,
  t: 0,
  age: 0,
  clockAt: -SEND_GAP,
  crept: false,
  sent: false,
  told: false,
  was: 'hide',
  away: 0,
})

/**
 * Whether the companion is with the small one now, and not with the child: `stepCourt` has its body only while this
 * holds. The child comes first. It does not lie in the grass for ever, nor stand there while the child has gone on to
 * other things: it goes back to them, and when they keep still again it is there again. `apart` is from the small one,
 * `heroAway` from the child, and `s` the visit, if there has been one.
 */
export function mayCourt(
  s: Suit | undefined,
  i: { little?: Little; small: Pick<Shy, 'trust'>; apart: number; heroAway: number; heroStill: number; dry: boolean },
): boolean {
  if (!i.little || isBold(i.little) || !i.dry || !(i.apart <= RANGE) || !(i.heroAway <= LEASH)) return false
  if (i.heroStill <= 0 && i.heroAway > STRAY) return false
  if (!s) return true
  if (s.age >= VISIT_MAX) return false
  if (s.c === 'ask') return s.t < ASK_MAX || i.heroStill >= COPY_AFTER
  // It has lain with it for a while, and the small one is as brave as it gets today.
  return !(s.c === 'flat' && s.t > LIE_AFTER && i.small.trust >= s.most - 1e-9)
}
/** One step of a visit being over: they are far apart, for a while. Then the next one is a new one (`freshSuit`). */
export function visitOver(s: Suit, apart: number, h: number): boolean {
  s.away = apart > RANGE ? s.away + h : 0
  return s.away >= VISIT_GAP
}

export interface CourtWorld extends Pick<LifeWorld, 'open' | 'grip' | 'route'> {
  id?: Id
  hero: Point
  heroStill: number
  taught: boolean
  /** Points downwind. */
  down: Point
  /** The clock for it, from `clockFor`. */
  clock?: Point
}
export type CourtEvent =
  /** The small one came closer while the companion lay still. */
  | { kind: 'crept'; at: Point }
  /** It shakes this clock. The seeds are its gift, so they carry no tag (a tagged seed is not for chasing). */
  | { kind: 'shake'; at: Point }

/**
 * The ripe clock whose seeds the wind would carry nearest past the small one. Not so near that whoever goes there would
 * frighten it. A bolder one, which has come to sit with them, minds nobody.
 */
export function clockFor(ripe: readonly Point[], little: Point & { trust: number }, down: Point): Point | undefined {
  let best: Point | undefined,
    least = Infinity
  const near = little.trust >= BOLD ? 5 : 35
  for (const c of ripe) {
    const along = (little.x - c.x) * down.x + (little.y - c.y) * down.y,
      across = Math.abs((little.y - c.y) * down.x - (little.x - c.x) * down.y),
      off = Math.abs(along - 65) + across
    if (along < near || along > 150 || across > 60 || off >= least) continue
    least = off
    best = c
  }
  return best && { x: best.x, y: best.y }
}

/** The way to a place that keeps wide of the small one: the place itself, or first a point to one side of it. */
function wide(from: Point, to: Point, little: Point, r: number): Point {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    d = Math.hypot(dx, dy)
  if (d < 1) return to
  const along = clamp(((little.x - from.x) * dx + (little.y - from.y) * dy) / d, 0, d),
    px = from.x + (dx * along) / d - little.x,
    py = from.y + (dy * along) / d - little.y,
    off = Math.hypot(px, py)
  if (along <= 0 || along >= d || off >= r) return to
  // Straight through it, either side will do.
  const ux = off > 1 ? px / off : -dy / d,
    uy = off > 1 ? py / off : dx / d
  return { x: little.x + ux * (r + 14), y: little.y + uy * (r + 14) }
}

/**
 * One step of the visit. It moves the companion (`k`) on its own legs and says what it does; the small one is moved by
 * `stepLittle`, before this, in the same step, and `bolted` is whether that said 'fled'.
 */
export function stepCourt(s: Suit, k: Life, little: Shy, h: number, w: CourtWorld, bolted: boolean): CourtEvent[] {
  const out: CourtEvent[] = []
  s.t += h
  s.age += h
  const came = little.state === 'come' && s.was !== 'come'
  s.was = little.state
  if (came && s.c === 'flat' && Math.hypot(k.vx, k.vy) < 5) {
    s.crept = true
    if (!s.told) out.push({ kind: 'crept', at: { x: little.x, y: little.y } })
    s.told = true
  }
  const underway = s.c === 'send' || s.c === 'wait',
    // Once it has had enough for today they only keep it company.
    clock = !!w.clock && (underway || (s.age - s.clockAt >= SEND_GAP && little.trust < s.most - 1e-9)),
    next = courtNext(s.c, { bolted, heroStill: w.heroStill, taught: w.taught, clock, little: little.state, t: s.t, crept: s.crept, sent: s.sent })
  if (next !== s.c || bolted) {
    if (underway) s.clockAt = s.age
    Object.assign(s, { c: next, t: 0, crept: false, sent: false })
    k.way = undefined
  }
  const stand = () => {
    halt(k, h, w)
    gait(k, h, w.id, false)
  }
  switch (s.c) {
    case 'rush':
      if (distance(k, little) > 14) trot(k, little, h, w)
      else stand()
      break
    case 'ask':
      // Where did it go? Then round to the child.
      stand()
      faceTo(k, s.t < 0.8 ? little : w.hero)
      break
    case 'flat':
      stand()
      faceTo(k, little)
      break
    case 'send': {
      const c = w.clock
      if (!c) break
      const by = { x: c.x - w.down.x * 15, y: c.y - w.down.y * 15 },
        to = wide(k, by, little, shyRadius(little.trust) * 0.6 + 8)
      trot(k, to, h, w, STALK_PACE)
      if (distance(k, c) > 20) break
      faceTo(k, c)
      out.push({ kind: 'shake', at: { x: c.x, y: c.y } })
      s.sent = true
      break
    }
    case 'wait':
      stand()
      faceTo(k, w.clock && s.t % 3 < 1.4 ? w.clock : w.hero)
  }
  return out
}

/** How the companion holds itself in that. */
export function courtPose(s: Suit, k: Life): Pose {
  if (s.c === 'rush') return UPRIGHT
  if (s.c === 'ask') return { sy: 0.94, rot: 0, dx: 0, lie: false }
  if (s.c === 'send') return { sy: 0.8, rot: 0, dx: 0, lie: false }
  return Math.hypot(k.vx, k.vy) < 12 ? { sy: 0.62, rot: 0, dx: 0, lie: true } : { sy: 0.8, rot: 0, dx: 0, lie: false }
}

// ---------- a body of its own ----------

/**
 * The fastest its short legs carry it at play, units a second, and its pace when it is only going somewhere. (From a
 * fright it runs as any shy kin does, `RUN` in shy.ts.)
 */
export const SMALL_TOP = 136
export const SMALL_TROT = 110

/**
 * For all that is not shyness the small one moves as every kin does (`kinlife.ts`), on a `Life` that begins where its
 * `Shy` is. `settleIn` writes the place and the speed back at every step, so nothing jumps when `stepShy` has it again.
 */
export function embody(s: Shy): Life {
  return Object.assign(freshLife(s), { vx: s.vx ?? 0, vy: s.vy ?? 0, hop: s.hop, vz: s.vz ?? 0, face: s.face })
}
export function settleIn(s: Shy, k: Life): void {
  // Handed back in the middle of a run, it comes to the companion. At rest it sits there already.
  const state: ShyState = k.hop > 0 || Math.hypot(k.vx, k.vy) > 12 ? 'come' : 'sit'
  Object.assign(s, { x: k.x, y: k.y, vx: k.vx, vy: k.vy, hop: k.hop, vz: k.vz, face: k.face, state, t: 0 })
  s.to = s.after = s.apex = s.emote = undefined
}

/** One step of a walk of the small one to a place, by day to day pace. True once it is there. */
export function walkSmall(s: Shy, k: Life, to: Point, h: number, w: Pick<LifeWorld, 'open' | 'grip' | 'route'>): boolean {
  const there = trot(k, to, h, w, SMALL_TROT)
  if (there) gait(k, h, undefined, false)
  settleIn(s, k)
  return there
}

// ---------- chase ----------

/** Who runs after whom. */
export interface Tag {
  it: 'kin' | 'little'
  /** Seconds since it began, and since the last touch (it begins as if that had been a moment ago). */
  t: number
  since: number
  /** The middle of the ground they play on. */
  at: Point
  /** The small one's body, with a breath of its own. */
  small: Life
  /** One of them is out of breath: both lie in the grass. And seconds of that. */
  over: boolean
  rest: number
}

/** So near, one has touched the other. */
export const TOUCHES = 12
/** The one who is it runs for where the other will be in this many seconds. */
export const LEAD = 0.3
/**
 * The one who is it, and the one who runs. Neither goes flat out: the one who runs would like to be caught, and
 * whoever is it is a little quicker. So there is always a touch, soon. For the small one that is as fast as it can go,
 * and it is out of breath first.
 */
export const IT_PACE = 136
export const FLEE_PACE = 118
/** After a touch the new one stands and lets the other get away. */
const COUNT = 0.7
/** They stay about this near the middle, and never play longer than this. */
const ROOM = 80
export const TAG_MAX = 30
const REST_MAX = 14
/** Seconds between two games. */
export const TAG_GAP = 300

/** Whether they would play now: near each other and the child, dry, with breath to spare, and not again and again. */
export function tagDue(i: { little?: Little; state: ShyState; apart: number; heroAway: number; heroSpeed: number; breath: number; dry: boolean; since: number; tender: boolean }): boolean {
  return (
    isBold(i.little) && i.dry && i.tender && i.state === 'sit' && i.apart < 60 && i.heroAway < 160 && i.heroSpeed < 60 &&
    i.breath > LIVELY && i.since >= TAG_GAP
  )
}

/** The companion begins: it is it. */
export function freshTag(kin: Point, little: Shy): Tag {
  return { it: 'kin', t: 0, since: COUNT, at: { x: (kin.x + little.x) / 2, y: (kin.y + little.y) / 2 }, small: embody(little), over: false, rest: 0 }
}

/** The way out: of all ways that are open, the one that leads farthest from the other without leaving the play ground. */
function escape(r: Life, from: Point, at: Point, open: (x: number, y: number) => boolean): Point {
  const v = Math.hypot(r.vx, r.vy) || 1
  let best: Point = { x: r.x, y: r.y },
    most = -Infinity
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2,
      ux = Math.cos(a),
      uy = Math.sin(a),
      p = { x: r.x + ux * 48, y: r.y + uy * 48 }
    const score = distance(p, from) - 1.6 * Math.max(0, distance(p, at) - ROOM) + (12 * (ux * r.vx + uy * r.vy)) / v
    if (score <= most || !clearRun(r, p, open)) continue
    most = score
    best = p
  }
  return best
}

/**
 * One step of the game. Both bodies are moved here, but the breath of the companion is stepped where its body always is
 * (`life.ts`). `over`: they have stopped and lie down. `done`: they have got their breath back, and the bodies are free.
 */
export function stepTag(
  g: Tag,
  kin: Life,
  little: Shy,
  h: number,
  w: Pick<LifeWorld, 'open' | 'grip'>,
): { touched: boolean; over: boolean; done: boolean } {
  const small = g.small
  let touched = false
  g.t += h
  g.since += h
  if (!g.over) {
    const [it, other] = g.it === 'kin' ? [kin, small] : [small, kin],
      lead = { x: other.x + other.vx * LEAD, y: other.y + other.vy * LEAD }
    if (g.since > COUNT) {
      // On through that place and not up to it, or it would brake at the last moment.
      const d = distance(it, lead) || 1
      trot(it, { x: lead.x + ((lead.x - it.x) / d) * 60, y: lead.y + ((lead.y - it.y) / d) * 60 }, h, w, IT_PACE)
    } else {
      halt(it, h, w)
      gait(it, h, undefined, false)
      faceTo(it, other)
    }
    trot(other, escape(other, it, g.at, w.open), h, w, FLEE_PACE)
    if (g.since > COUNT && distance(kin, small) <= TOUCHES) {
      touched = true
      g.it = g.it === 'kin' ? 'little' : 'kin'
      g.since = 0
      // Whatever their feet were at.
      for (const k of [kin, small]) k.vz = Math.max(k.vz, hopStart(8))
    }
    if (kin.body.breath < SPENT || small.body.breath < SPENT || g.t >= TAG_MAX) {
      g.over = true
      for (const k of [kin, small]) Object.assign(k, { act: 'flop', t: 0, way: undefined })
    }
  } else {
    g.rest += h
    for (const k of [kin, small]) {
      k.t += h
      halt(k, h, w)
      gait(k, h, undefined, false)
    }
    faceTo(small, kin)
    faceTo(kin, small)
  }
  stepBody(small.body, { speed: Math.hypot(small.vx, small.vy), top: SMALL_TOP, wind: 0, groundK: 0, lying: g.over, rain: 0, covered: false }, h)
  settleIn(little, small)
  const done = g.over && ((small.body.breath >= FRESH && kin.body.breath >= FRESH && g.rest > 2) || g.rest >= REST_MAX)
  if (done) for (const k of [kin, small]) Object.assign(k, { act: 'idle', t: 0 })
  return { touched, over: g.over, done }
}

// ---------- in the still air, both ----------

/** One seat to the next, so that two bodies are to be seen there. */
const SEAT = 16

/**
 * Where the small one sits in a gust once it has been told about the lee. A gap is left for the child, whose place is
 * the best one: the small one sits on the far side of that if the still air is wide enough, or else a step farther
 * down the wind, behind the child or behind the companion. Under thunder nowhere (`docs/science.md`: never shelter
 * under a tree): then it keeps to its den. `share` is how much of the wind is left at a place, 0 to 1.
 */
export function smallSeat(
  l: Little | undefined,
  lee: LeeSpot | undefined,
  i: { gust: boolean; thunder: boolean; down: Point; share: (x: number, y: number) => number; ok: (x: number, y: number) => boolean },
): Point | null {
  if (!isBold(l) || l.knows['show-lee'] === undefined || !lee || i.thunder || !i.gust || lee.share > LEE_SHARE) return null
  const { best, beside } = lee,
    behind = (p: Point) => ({ x: p.x + i.down.x * SEAT, y: p.y + i.down.y * SEAT })
  let seat: Point | null = null,
    least = Infinity
  for (const p of [{ x: 2 * best.x - beside.x, y: 2 * best.y - beside.y }, behind(best), behind(beside)]) {
    if (!i.ok(p.x, p.y) || distance(p, l.den) > RANGE) continue
    const left = i.share(p.x, p.y)
    if (left <= LEE_SHARE) return p
    if (left >= least) continue
    least = left
    seat = p
  }
  return seat
}

// ---------- the ones nobody told ----------

/** Game minutes after the small one was told about the lee; how near the child must be; and the pace, units a second. */
export const WILD_AFTER = 3 * DAY
export const WILD_NEAR = 420
export const WILD_PACE = 60
/**
 * The most of the wind of its own spot that may be left where it goes. They live among trees, where the air is broken
 * already, so that no place is as much stiller as behind a tree in the open (`LEE_SHARE`): with that measure one of the
 * two would go nowhere in seven winds out of eight, and in winter never.
 */
export const WILD_SHARE = 0.85

/**
 * Where a wild companion goes in a gust. Three days after the small one was told about the still air behind a tree, the
 * wild Spriglets go there as well, and the child never told them. Nothing in the game says so, then or later.
 *
 * `home` is the spot it wanders round, `calmed` the seconds since it last felt a gust, and `lee` finds the still air
 * near its spot: it is asked only when everything else fits. Null: it ambles on.
 */
export function wildTo(i: {
  little?: Little
  minute: number
  id: Id
  home: Point
  hero: Point
  calmed: number
  thunder: boolean
  lee: () => LeeSpot | null | undefined
}): { to: Point; pace: number } | null {
  const told = i.little?.knows['show-lee']
  if (i.id !== 'pip' || told === undefined || !(i.minute - told >= WILD_AFTER)) return null
  if (i.thunder || !(i.calmed < CALM_AFTER) || distance(i.hero, i.home) > WILD_NEAR) return null
  const lee = i.lee()
  if (!lee || !(lee.share <= WILD_SHARE) || distance(lee.beside, i.home) > LEE_REACH) return null
  return { to: { x: lee.beside.x, y: lee.beside.y }, pace: WILD_PACE }
}
