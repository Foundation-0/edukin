/**
 * The river keeps nothing and loses nothing. Three small games with it, as rules only.
 *
 * A friend learns to skip stones by watching: it dances the skips it sees, and then throws one itself, far too steep.
 * On a bridge a child drops something over the side, the friend drops something too, and both run across to see what
 * comes out first. And what floats down to the sea lies on the beach the next morning, in a neat row.
 *
 * The bodies do all the moving (`stepHeavy`, src/physics/bodies.ts). What is said here is where a thing is let go, how,
 * and what was really seen of it. Nothing draws, nothing keeps time, and there are no dice in here at all.
 */
import { bridges, distance, halfH, onBridge, river, riverWidth, water, type Point } from '../land'
import type { HeavyState, LooseKind } from '../physics/bodies'
import type { Throw } from '../physics/hands'
import type { Fact, FactBy } from '../physics/log'
import { SKIP_UP, openWater, skimAt } from '../physics/skip'
import type { Fields } from '../physics/types'
import { NEAR_CHILD, RIVER_REACH, type LifeStep } from './habits'
import { SKIM_SPEED } from './loose'
import { comesDown } from './romp'

// ---------------------------------------------------------------------------------------------------------
// Skipping stones: the friend learns it by watching
// ---------------------------------------------------------------------------------------------------------

/** How often it has seen a stone skip, as `play.skips`. Absent is never. More than twice makes no difference. */
export type Skips = 1 | 2
/** This many touches of one stone make a throw worth learning from. */
export const LEARN_SKIPS = 2
/** The hardest a friend throws, m/s. */
export const KIN_THROW = 6.5

/** The angle its own stone leaves at, degrees: a lob at first, flatter each time it has seen how the child does it. */
export const kinLoft = (seen: number): number => (seen >= 2 ? 8 : seen >= 1 ? 18 : 35)

/**
 * What it knows after a throw of the child of which it saw this many touches. It never knows less than before.
 *
 * `tried` says that it has thrown a stone of its own since it last got better at it (or since the page was opened).
 * Watching helps only somebody who has tried: without this, a child who skips three stones in a row would have a friend
 * that is good at it before its first throw, and nobody would ever see the two that plop.
 */
export function afterSeeing(seen: Skips | undefined, touches: number, tried: boolean): Skips | undefined {
  if (!tried || !(touches >= LEARN_SKIPS)) return seen
  return seen === undefined ? 1 : 2
}

/** Whether the friend can see what the child throws: awake, and by the child. */
export const canSee = (kin: Point, hero: Point, asleep: boolean): boolean => !asleep && distance(kin, hero) <= NEAR_CHILD

/** A stone on its way, and the touches of it that somebody saw. */
export interface Watched {
  id: number
  touches: number
  /** It has skipped its last and is on dry ground: that has been told. */
  told?: true
}
/**
 * Watches the stones that `by` throws, one fact of the log at a time. `hop` is a touch that was seen: one hop. `over` is
 * there once, when it is plain that the stone will not skip again, and is how many touches of it were seen. That is when
 * it sinks or lies still. One that has skipped and then meets the bank is over right there: it may roll down a hillside
 * for half a minute more, and nobody waits for that.
 */
export function watchStone(w: Watched | undefined, f: Fact, by: FactBy, sees: boolean): { w?: Watched; hop: boolean; over?: number } {
  if (f.what !== 'pebble' || f.by !== by) return { w, hop: false }
  // The same pebble picked up and thrown again has the same number, but its first touch is number one again.
  const same = w && w.id === f.id && !(f.kind === 'skipped' && f.count === 1),
    now: Watched = same ? { ...w } : { id: f.id, touches: 0 }
  if (f.kind === 'skipped') {
    if (sees) now.touches++
    return { w: now, hop: sees }
  }
  if (f.kind === 'sank' || f.kind === 'rested') return now.told ? { hop: false } : { hop: false, over: now.touches }
  if ((f.kind === 'bounced' || f.kind === 'rolled') && now.touches && !now.told)
    return { w: { ...now, told: true }, hop: false, over: now.touches }
  return { w: now, hop: false }
}

/** The friend throws only after the child has, not in the same breath, and at most this often. Seconds. */
export const KIN_GAP = 60
export const KIN_AFTER = { from: 2, to: 25 }
/** `childAt` is when a stone of the child's last came to its end, `kinAt` when the friend last threw one. Sim seconds. */
export function kinMayThrow(t: number, childAt: number | undefined, kinAt: number | undefined): boolean {
  if (childAt === undefined) return false
  const since = t - childAt
  if (!(since >= KIN_AFTER.from && since <= KIN_AFTER.to)) return false
  return kinAt === undefined || t - kinAt >= KIN_GAP
}

/** How hard it may throw, the hardest first, m/s. */
const SPEEDS = [KIN_THROW, 5.5, 4.5, 3.5]
/**
 * Its stone first meets the water within this many units. A hard lob would come down twice as far off, out of the
 * picture, and nobody would see the ring it looks at. So a steep throw is a softer one.
 */
export const KIN_FAR = 130
/** Ways to look, all round. */
const WAYS_ROUND = 48
/** Water it wants round the place where its stone comes down, and beyond the first touch of a flat one. Units. */
const ROOM = 8
const RUN = 70

/** Water at a place and all round it, and not under or behind a bridge, where nobody could see the ring. */
function amid(f: Pick<Fields, 'ground'>, x: number, y: number, r: number): boolean {
  return !deckOver({ x, y }) && openWater(f, x, y) && [0, 1, 2, 3].every((i) => openWater(f, x + Math.cos((i * Math.PI) / 2) * r, y + Math.sin((i * Math.PI) / 2) * r))
}
/** Nothing stands in the way of a throw, up to `far` units out. */
function freeWay(f: Pick<Fields, 'ground'>, from: Point, ux: number, uy: number, far: number): boolean {
  for (let r = 0; r <= far; r += 3) if (f.ground(from.x + ux * r, from.y + uy * r).kind === 'wall') return false
  return true
}

/**
 * The throw a friend makes from here, or null when there is no water it could throw at. It means to hit the water and
 * works that out by gravity alone, as it does for all that is thrown (`comesDown`). The hardest throw that serves comes
 * first, and of the ways to throw it, the one with the most water beyond. What the stone does then is up to the stone.
 */
export function kinThrow(seen: number, from: Point, f: Pick<Fields, 'ground'>): Throw | null {
  const loft = kinLoft(seen),
    flat = loft < 10
  for (const speed of SPEEDS) {
    // Flat and slow, a stone never skips. Then it does better not to throw at all.
    if (flat && speed < SKIM_SPEED) break
    let best: Throw | null = null,
      most = -1
    for (let i = 0; i < WAYS_ROUND; i++) {
      const a = (i / WAYS_ROUND) * Math.PI * 2,
        ux = Math.cos(a),
        uy = Math.sin(a),
        v = skimAt({ x: ux, y: uy }, speed, loft),
        p = comesDown({ ...from, z: SKIP_UP, ...v })
      if (distance(from, p) > KIN_FAR || !amid(f, p.x, p.y, ROOM)) continue
      let run = 0
      while (run < 120 && openWater(f, p.x + ux * (run + 4), p.y + uy * (run + 4))) run += 4
      if ((flat && run < RUN) || run <= most || !freeWay(f, from, ux, uy, distance(from, p))) continue
      best = v
      most = run
    }
    if (best) return best
  }
  return null
}

/** Rings round the child on which a friend looks for a place to throw from. */
const STANDS = [24, 36, 50]
/**
 * Where the friend goes to throw its stone, and the throw it makes there: a place on the bank beside the child, the
 * nearest that serves. Null when there is none, and then it only watches.
 */
export function kinStand(seen: number, hero: Point, open: (x: number, y: number) => boolean, f: Pick<Fields, 'ground'>): { at: Point; v: Throw } | null {
  for (const r of STANDS)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2,
        at = { x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r }
      if (!open(at.x, at.y)) continue
      // With its feet at the brink, so that the stone has all of the water before it.
      if (![0, 1, 2, 3, 4, 5, 6, 7].some((k) => openWater(f, at.x + Math.cos((k * Math.PI) / 4) * 14, at.y + Math.sin((k * Math.PI) / 4) * 14))) continue
      const v = kinThrow(seen, at, f)
      if (v) return { at, v }
    }
  return null
}

/** What it does when its own stone has come to its end at `at`: it looks at the ring. If it skipped, it spins round: did you see? */
export function afterItsOwn(touches: number, at: Point): { steps: LifeStep[]; proud: boolean } {
  const proud = touches >= 1
  return {
    steps: proud
      ? [{ do: 'look', at: 'hero', s: 0.9 }, { do: 'hop', n: 2 }]
      : [{ do: 'look', at: { x: at.x, y: at.y }, s: 1.4 }, { do: 'look', at: 'hero', s: 0.6 }],
    proud,
  }
}

// ---------------------------------------------------------------------------------------------------------
// Off the bridge
// ---------------------------------------------------------------------------------------------------------

/** The words on the chip. */
export const OVER_THE_SIDE = 'Drop over the side'
/** How the deck is painted: this far across, up the river and down the river from its middle line (src/art/terrain.ts). */
export const DECK = { half: 56, up: 20, down: 22 }
/**
 * A thing is let go this far up the river from the middle line: past the planks and past the posts of the rail, which are
 * drawn up to 35 units above it. So it falls where it can be seen, into the water, and only then goes under.
 */
export const RAIL_UP = 36
/** Open water wanted on both sides of a thing let go from the bridge, so that it does not land on the brink. */
const BRINK = 3

/** The bridge whose deck is under these feet, by the y of its middle line. */
export const bridgeAt = (p: Point): number | undefined =>
  onBridge(p.x, p.y) ? bridges.find((b) => Math.abs(p.y - b) < 16) : undefined

/** Where a thing goes over the upstream rail from where somebody stands on a bridge, or null where there is no water below. */
export function overSide(p: Point): Point | null {
  const b = bridgeAt(p)
  if (b === undefined) return null
  const y = b - RAIL_UP
  return water(p.x - BRINK, y) && water(p.x + BRINK, y) ? { x: p.x, y } : null
}

/** Under the planks, where nobody can see it, and no hand can reach it: a thing that floats is not offered there. */
export const underDeck = (p: Point): boolean =>
  bridges.some((b) => p.y > b - DECK.up && p.y < b + DECK.down && Math.abs(p.x - river(b)) < DECK.half)

/** How far above the middle line the upper rail is drawn. What floats behind it is hidden by it. */
const RAIL_TOP = 29
/** A thing on the water is drawn no farther than this from where it is. */
const PICTURE = 16
/**
 * The part of the picture that a bridge covers near a thing on the water, or null. The deck is painted into the ground,
 * under everything that stands in the world, so a thing that floats must be drawn with this box cut out. Then it slips
 * under the rail bit by bit and comes out from the other side in the same way, and does not blink out and in.
 */
export function deckOver(p: Point): { x: number; y: number; w: number; h: number } | null {
  const b = bridges.find((q) => p.y > q - RAIL_TOP - PICTURE && p.y < q + DECK.down + PICTURE && Math.abs(p.x - river(q)) < DECK.half + PICTURE)
  return b === undefined ? null : { x: Math.round(river(b)) - DECK.half, y: b - RAIL_TOP, w: DECK.half * 2, h: RAIL_TOP + DECK.down }
}

/** What floats, and so can come out on the other side. */
export const rides = (k: LooseKind): k is Drift['k'] => k !== 'pebble'

/**
 * How far out from the middle a friend leans, as a share of the half width. Half as far as for the leaf race on the open
 * bend (`LANE`): under the lowest bridge the river turns so soon that what goes in farther out is left on the bank.
 */
export const RAIL_LANE = 0.3
/**
 * The lane a friend drops its own thing in, -1 at the west bank to 1 at the east. Without the idea of the outside of the
 * bend it leans over on the side it came from (`side`, 1 for the east bank). With it, it goes for the quick outer lane.
 * `k` is the bend of the river there (`bendK`): on a straight reach there is no outside, and it stays where it is.
 */
export const kinLane = (outside: boolean, k: number, side: 1 | -1): number => (outside && k !== 0 ? (k > 0 ? -RAIL_LANE : RAIL_LANE) : RAIL_LANE * side)

/** Two things let go nearer to each other than this, across the river, lie on top of each other. */
const APART = 9
/** Farther out than this from the middle there is too little water for a thing that is moved aside. */
const ASIDE = 0.4
/** Where that is on the upstream side of the bridge at `b`, clear of what the child lets go at `child`. */
export function kinRail(b: number, lane: number, child?: number): Point {
  const y = b - RAIL_UP,
    mid = river(y),
    x = mid + lane * riverWidth(y)
  if (child === undefined || Math.abs(x - child) >= APART) return { x, y }
  // As little aside as will do, but not out toward a bank.
  const ways = [child - APART, child + APART].sort((p, q) => Math.abs(p - x) - Math.abs(q - x))
  return { x: ways.find((p) => Math.abs(p - mid) <= ASIDE * riverWidth(y)) ?? mid, y }
}

export interface Lying extends Point {
  id: number
  kind: LooseKind
  state: HeavyState
}
/** A thing of another kind than the child's is worth this many units of walking: then both can tell whose is whose. */
const OTHER_KIND = 40
/** The thing a friend finds to drop: lying about, not far, something that floats, and rather not the same as the child's. */
export function kinFinds(things: readonly Lying[], kin: Point, child: LooseKind | undefined, leave: (p: Point) => boolean = () => false): Lying | undefined {
  let best: Lying | undefined,
    least = Infinity
  for (const q of things) {
    if (q.state !== 'rest' || !rides(q.kind) || leave(q)) continue
    const d = distance(q, kin)
    if (d > RIVER_REACH.float) continue
    const cost = d + (q.kind === child ? OTHER_KIND : 0)
    if (cost < least) {
      least = cost
      best = q
    }
  }
  return best
}

/** Seconds after the child's drop in which the friend still lets its own go. Later it would only be a second try. */
export const TOO_LATE = 1.2
export interface AtRail {
  /** The child is on a bridge with something in hand that floats. */
  ready: boolean
  /** Seconds since the child let it go there, if it has. */
  dropped?: number
  /** The friend has something in its mouth, and stands at the rail with it. */
  has: boolean
  there: boolean
}
/**
 * What the friend does about a child on a bridge. It fetches its own thing while the child still holds theirs, waits at
 * the rail, lets go when the child does, and runs across. Too late, it runs across all the same: there is one to see.
 */
export function kinAtBridge(i: AtRail): 'fetch' | 'rail' | 'wait' | 'drop' | 'cross' | null {
  if (i.dropped !== undefined) return i.has && i.there && i.dropped <= TOO_LATE ? 'drop' : 'cross'
  if (!i.ready) return null
  return !i.has ? 'fetch' : i.there ? 'wait' : 'rail'
}

/** What went over the side of one bridge together, and when each of it came out again. */
export interface Race {
  b: number
  /** The sim second it began. */
  t: number
  drops: { id: number; by: 'hero' | 'kin'; y: number; out?: number }[]
}
export const freshRace = (b: number, t: number): Race => ({ b, t, drops: [] })
export function joinRace(r: Race, id: number, by: 'hero' | 'kin', y: number): void {
  r.drops.push({ id, by, y })
}
/**
 * One step, after the bodies have moved: `t` is the sim second at its end and `h` its length. Returns whose thing came
 * out from under the far side of the deck in it, the first one first. It is read off the bodies and nothing else.
 */
export function stepRace(r: Race, t: number, h: number, thing: (id: number) => { y: number; state: HeavyState } | undefined): Race['drops'] {
  const far = r.b + DECK.down,
    came: Race['drops'] = []
  for (const d of r.drops) {
    const q = thing(d.id)
    if (!q || d.out !== undefined) continue
    if (q.state === 'float' && d.y < far && q.y >= far) {
      // The moment within the step, so that the order does not depend on where the steps fall.
      d.out = t - h * ((q.y - far) / (q.y - d.y))
      came.push(d)
    }
    d.y = q.y
  }
  return came.sort((a, b) => a.out! - b.out!)
}
/** As good as together: nobody could say which was first. Seconds. */
export const TOGETHER = 0.2
/** Whose thing was seen first at the far rail. Null while nothing has come out, and when they came as good as together. */
export function seenFirst(r: Race): Race['drops'][number] | null {
  const out = r.drops.filter((d) => d.out !== undefined).sort((a, b) => a.out! - b.out!)
  if (!out.length || (out.length > 1 && out[1].out! - out[0].out! < TOGETHER)) return null
  return out[0]
}
/** Seconds after which nobody waits at the rail any longer. The slowest lane takes about a third of it. */
export const RACE_MAX = 30
/**
 * Everything is out, or has stuck, or is gone. A leaf that the wind blew right over the bridge floats on the far side and
 * never came out from under it: nobody waits for that one. To be asked after `stepRace`.
 */
export function raceOver(r: Race, t: number, thing: (id: number) => { y: number; state: HeavyState } | undefined): boolean {
  if (t - r.t > RACE_MAX) return true
  return r.drops.every((d) => {
    const q = thing(d.id)
    return d.out !== undefined || !q || (q.state === 'float' ? q.y >= r.b + DECK.down : q.state !== 'air')
  })
}

// ---------------------------------------------------------------------------------------------------------
// The beach
// ---------------------------------------------------------------------------------------------------------

/** A thing the river took out to sea, and the game minute it went. */
export interface Drift {
  k: 'stick' | 'cone' | 'leaf'
  t: number
}
/** The line where the sea begins, by the painting of the shore. */
export const SEA_Y = 918
export const ADRIFT_MAX = 12
/**
 * The picture of the valley ends at `halfH`. What is out at sea is let go only when it is past this line, so that it
 * sails out of the picture and does not vanish on the water before the child's eyes.
 */
export const OUT_Y = halfH + 14

/** A thing that has floated out to sea. */
export const atSea = (q: { kind: LooseKind; state: HeavyState; y: number }): boolean =>
  q.state === 'float' && rides(q.kind) && q.y >= SEA_Y

/** The list with one more in it. The newest are kept, and the ones that stay are the same objects as before. */
export const setAdrift = (list: readonly Drift[] | undefined, k: Drift['k'], minute: number): Drift[] =>
  [...(list ?? []), { k, t: minute }].slice(-ADRIFT_MAX)

const DAY = 1440
const SIX = 6 * 60
/** The first six o'clock in the morning after a game minute. */
export const nextSix = (minute: number): number => (Math.floor((minute - SIX) / DAY) + 1) * DAY + SIX

/**
 * The row on the beach. It lies on the wet sand just above the foam, where a child who comes down the coast path sees it:
 * the trodden path is north of it, and one step to the south nobody can walk. Every thing stands on end, side by side.
 */
export const ROW = { x: 444, y: 904, step: 10 }
/** How much room the little boat has beside the last of them. */
const BOAT_GAP = 16
/** From the smallest to the largest, as they are drawn. */
const SIZE: Record<Drift['k'], number> = { cone: 0, leaf: 1, stick: 2 }

/**
 * What lies on the beach at a game minute: all that went out before the last six in the morning, smallest first, and of
 * one kind what went first. `i` is its place in the list. Along the row nothing depends on chance.
 */
export function washedUp(list: readonly Drift[], minute: number): { k: Drift['k']; x: number; y: number; i: number }[] {
  const here = list
      .map((d, i) => ({ d, i }))
      .slice(-ADRIFT_MAX)
      .filter(({ d }) => nextSix(d.t) <= minute)
      .sort((a, b) => SIZE[a.d.k] - SIZE[b.d.k] || a.d.t - b.d.t || a.i - b.i),
    left = ROW.x - (Math.max(0, here.length - 1) * ROW.step + BOAT_GAP) / 2
  return here.map(({ d, i }, n) => ({ k: d.k, x: left + n * ROW.step, y: ROW.y, i }))
}
/** The bark boat at the end of the row. It is not the child's, and nobody says whose it is. No row, no boat. */
export function barkBoat(row: readonly Point[]): Point | null {
  const last = row[row.length - 1]
  return last ? { x: last.x + BOAT_GAP, y: last.y } : null
}
/** Where a Rillip stands and straightens the row, just past the boat, if one has ever come out for this player (`dew`). */
export function tidier(row: readonly Point[], dew: boolean): Point | null {
  const boat = barkBoat(row)
  return dew && boat ? { x: boat.x + 20, y: boat.y - 4 } : null
}

// ---------------------------------------------------------------------------------------------------------
// The save
// ---------------------------------------------------------------------------------------------------------

/** `play.skips` from a save: 1, 2, or absent. */
export const restoreSkips = (raw: unknown): Skips | undefined => (raw === 1 || raw === 2 ? raw : undefined)

/** `play.adrift` from a save: known kinds with a real minute, the newest twelve, oldest first. Absent if there is none. */
export function restoreAdrift(raw: unknown): Drift[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: Drift[] = []
  for (const r of raw as unknown[]) {
    if (!r || typeof r !== 'object') continue
    const { k, t } = r as { k?: unknown; t?: unknown }
    if ((k === 'stick' || k === 'cone' || k === 'leaf') && typeof t === 'number' && t >= 0 && t <= Number.MAX_SAFE_INTEGER) out.push({ k, t })
  }
  return out.length ? out.sort((a, b) => a.t - b.t).slice(-ADRIFT_MAX) : undefined
}
