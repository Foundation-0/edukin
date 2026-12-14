// The world side of the curious valley, as pure rules the world (src/world.ts) asks each second or each
// game minute: which specimens give a tell, what the lead companion notices and what it wonders aloud,
// when a companion reveals itself, when the stepping stones open, which wonders have just come into view,
// and how loud each ambient sound should be. No drawing and no DOM here, so the rules are unit tested.
import type { Game, Id } from '../game'
import { ids } from '../game'
import { LANDMARKS, PLACES, RIVER_HEAD, heightAt } from './geography'
import { QUESTIONS } from './questions'
import { readyToReveal, spotsFor, stageOf } from './emergence'
import type { Place, PlaceId, Point, WonderId } from './types'
import { investigationsFor, availability } from '../living/investigations'
import type { InvestigationId, Living, PatternId, Specimen, TaxonId, Availability } from '../living/types'
import { POOL, RACE_HALF, Trails, halfH, halfW, inRace, raceCentre, river, riverWidth, steppingStonesOpen, type Block } from '../land'

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** A stable number in [0, 1) from up to three integers (the same mixing as the art's hash). */
export function mix(a: number, b = 0, c = 0): number {
  let n = Math.imul(Math.floor(a), 374761393) ^ Math.imul(Math.floor(b), 668265263) ^ Math.imul(Math.floor(c), 1274126177)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

// ---------- tells ----------

/** How near (world units) an unexamined specimen gives its tell: about six tiles of 16 units. */
export const TELL_RANGE = 96

/**
 * Investigations whose chance comes and goes with the season, the weather, the hour or a new instrument.
 * Only these make an examined specimen tell again: the rest are always there to do.
 */
const CHANGEABLE: ReadonlySet<InvestigationId> = new Set<InvestigationId>([
  'tree-height',
  'shadow-bearing',
  'stone-sight',
  'thunder-time',
  'tree-leaf',
  'flower-visitors',
  'flower-look',
  'fungus-look',
])
const STARTING_KIT = new Set(['stick', 'lens'])

/**
 * The investigations on an examined specimen that have newly opened up: possible right now, of a kind
 * that comes and goes (season, weather, hour) or needs an instrument the child has found since, and never
 * done on any specimen of this taxon. Counting by taxon keeps the valley calm: once one oak's height is
 * measured, the other oaks do not keep calling.
 */
export function freshInvestigations(
  s: Specimen,
  living: Living,
  avail: (id: InvestigationId, s: Specimen, living: Living) => Availability = availability,
): InvestigationId[] {
  const out: InvestigationId[] = []
  for (const inv of investigationsFor(s)) {
    const gated = CHANGEABLE.has(inv.id) || (!!inv.instrument && !STARTING_KIT.has(inv.instrument))
    if (!gated) continue
    if (living.readings.some((r) => r.investigation === inv.id && r.taxon === s.taxon)) continue
    if (avail(inv.id, s, living).ok) out.push(inv.id)
  }
  return out
}

/** Whether a specimen near the hero should give its tell: never examined, or something new to do on it. */
export function tells(s: Specimen, seen: ReadonlySet<string> | readonly string[], fresh: ReadonlySet<string>): boolean {
  const looked = Array.isArray(seen) ? seen.includes(s.id) : (seen as ReadonlySet<string>).has(s.id)
  return !looked || fresh.has(s.id)
}

/** How much direct sunlight reaches a rock, for its glint: none at night or under thick cloud. */
export function glintLight(sunny: boolean, cover: number): number {
  return sunny ? clamp(1 - 0.7 * cover, 0.4, 1) : 0.2
}

// ---------- the lead companion notices things ----------

/** Seconds of play between one notice and the next: 20 to 60, different each time but fixed by the seed. */
export function noticeGap(seed: number, n: number): number {
  return 20 + mix(seed, n, 71) * 40
}

/** How long the thought bubble stays, and how long after it a press of E still asks the question. */
export const NOTICE_LIFE = 4
export const NOTICE_LISTEN = 9
/** How near (world units) the companion looks for something to notice. */
export const NOTICE_RANGE = 130

export interface NoticeCandidate {
  specimen: Specimen
  distance: number
}
/**
 * The most interesting nearby thing the child has not examined: a kind they cannot name yet beats one they
 * can, something a companion has a question about beats something it has not, nearer beats farther, and
 * small things (easy to walk past) get a little extra.
 */
export function chooseNotice(
  candidates: NoticeCandidate[],
  living: Pick<Living, 'seen' | 'known'>,
  heard: readonly string[] = [],
): Specimen | undefined {
  let best: Specimen | undefined,
    score = -Infinity
  for (const { specimen: s, distance } of candidates) {
    if (living.seen.includes(s.id) || distance > NOTICE_RANGE) continue
    const asks = questionsNear(s.taxon)
    let v = 0
    if (!living.known.includes(s.taxon)) v += 3
    if (asks.length) v += 2
    if (asks.some((k) => !heard.includes(k))) v += 1
    if (s.kind === 'flower' || s.kind === 'fungus' || s.kind === 'moss') v += 0.5
    v -= distance / NOTICE_RANGE
    if (v > score) {
      score = v
      best = s
    }
  }
  return best
}

/** The questions a companion can wonder about near a taxon, in a fixed order. */
export function questionsNear(taxon: TaxonId): (InvestigationId | PatternId)[] {
  return (Object.keys(QUESTIONS) as (InvestigationId | PatternId)[]).filter((k) => QUESTIONS[k]!.near.includes(taxon))
}

/**
 * The question the companion asks about something it noticed: one the child has not heard yet if there is
 * one, picked by the seed and the count of notices so far. Undefined when nothing fits.
 */
export function questionFor(
  taxon: TaxonId,
  heard: readonly string[],
  seed: number,
  n: number,
): InvestigationId | PatternId | undefined {
  const all = questionsNear(taxon)
  if (!all.length) return undefined
  const fresh = all.filter((k) => !heard.includes(k))
  const pool = fresh.length ? fresh : all
  return pool[Math.floor(mix(seed, n, 13) * pool.length)]
}

// ---------- emergence in the world ----------

/** How near (world units) the hero must come to a spot for a ready companion to show itself: four tiles. */
export const REVEAL_RANGE = 64
/** Seconds the reveal plays. */
export const REVEAL_SECONDS = 3

/**
 * The companion that should reveal itself now, and where: the first species (in the game's order) that is
 * ready, with a spot within reach of the hero where the world allows it. Tree and rock spots are the trunk
 * or boulder itself, so the creature shows a step out from it toward the hero, on open ground (`walkable`).
 * Null when none.
 */
export function revealDue(
  g: Game,
  t: number,
  hero: Point,
  rules: {
    stage?: typeof stageOf
    ready?: typeof readyToReveal
    spots?: typeof spotsFor
    walkable?: (x: number, y: number) => boolean
  } = {},
): { id: Id; spot: Place } | null {
  const stage = rules.stage ?? stageOf,
    ready = rules.ready ?? readyToReveal,
    spots = rules.spots ?? spotsFor
  for (const id of ids) {
    if (stage(g, id) !== 'ready') continue
    for (const spot of spots(g, id))
      if (dist(spot, hero) <= REVEAL_RANGE + STAND_OFF && ready(g, id, t, spot))
        return { id, spot: revealSpot(id, spot, hero, rules.walkable ?? (() => true)) }
  }
  return null
}
/** How far from a tree trunk or boulder (world units) a creature steps out to show itself. */
const STAND_OFF = 20
/** Rillip rises from the river and Horolune falls into the ring itself; the others step out toward the hero. */
export function revealSpot(id: Id, spot: Place, hero: Point, walkable: (x: number, y: number) => boolean): Place {
  if (id === 'dew' || id === 'luna') return spot
  const d = Math.max(1, dist(spot, hero)),
    ux = (hero.x - spot.x) / d,
    uy = (hero.y - spot.y) / d
  for (let r = STAND_OFF; r <= Math.max(STAND_OFF, d); r += 4) {
    const x = Math.round(spot.x + ux * r),
      y = Math.round(spot.y + uy * r)
    if (walkable(x, y)) return { ...spot, x, y }
  }
  return { ...spot, x: Math.round(hero.x), y: Math.round(hero.y) - 2 }
}

/** Where a stirring species leaves its sign: beside the spot (a tree or rock) or on it (the river, the ring). */
export function signSpot(id: Id, spot: Point): Point {
  if (id === 'dew' || id === 'luna') return { x: spot.x, y: spot.y }
  return { x: spot.x + 16, y: spot.y + 9 }
}
/** How near (world units) the hero must be to examine a sign or an instrument lying in the grass. */
export const PICK_RANGE = 26

// ---------- places that open and close ----------

/**
 * Marks every cell of the walking grid that lies inside one of the boxes as a wall, exactly as Trails does
 * for the boxes it is given (a cell is inside when |x - b.x| <= rx and |y - b.y| <= ry).
 */
export function stampBoxes(paths: Trails, boxes: Block[]) {
  const step = Trails.step,
    { cols, rows, walls } = paths
  for (const b of boxes) {
    const c0 = Math.max(0, Math.ceil((b.x - b.rx + halfW) / step - 1e-9)),
      c1 = Math.min(cols - 1, Math.floor((b.x + b.rx + halfW) / step + 1e-9)),
      r0 = Math.max(0, Math.ceil((b.y - b.ry + halfH) / step - 1e-9)),
      r1 = Math.min(rows - 1, Math.floor((b.y + b.ry + halfH) / step + 1e-9))
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const x = c * step - halfW,
          y = r * step - halfH
        if (Math.abs(x - b.x) <= b.rx && Math.abs(y - b.y) <= b.ry) walls[r * cols + c] = 1
      }
  }
}


/** Hours of no rain before the stepping stones are dry enough to cross. */
export const DRY_HOURS = 168
/**
 * The stepping stones are safe to cross when the river runs low (the land's rule on the almanac's river
 * factor) and no rain at all has fallen in the last seven days.
 */
export function stonesOpen(riverFactor: number, rainLastWeek: number): boolean {
  return steppingStonesOpen(riverFactor) && rainLastWeek === 0
}

// ---------- wonders ----------

/** A spot for each wonder that belongs to one place (drawn there, and its strength read there). */
export const WONDER_ANCHORS: Partial<Record<WonderId, Point & { w: number; h: number }>> = {
  // A ring in open meadow grass south-west of the start, clear of trails, trees and instruments.
  'fairy-ring': { x: -76, y: 30, w: 60, h: 26 },
  // The shallows at the pond's north-east edge, among the reeds.
  frogspawn: { x: LANDMARKS.pond.x + 30, y: LANDMARKS.pond.y - LANDMARKS.pond.ry + 6, w: 70, h: 22 },
  bluebells: { x: PLACES['old-wood'].x, y: PLACES['old-wood'].y, w: 520, h: 360 },
  'glow-worms': { x: PLACES.heath.x + 150, y: PLACES.heath.y, w: 120, h: 600 },
}
/** The anchor as a Place, for a strength function. */
export function anchorPlace(id: WonderId): Place | null {
  const a = WONDER_ANCHORS[id]
  return a ? { x: a.x, y: a.y, altitude: Math.max(0, heightAt(a.x, a.y)) } : null
}
/** Which PlaceId a place-bound wonder lives in, so the world knows where to look. */
export const WONDER_PLACE: Partial<Record<WonderId, PlaceId>> = {
  'fairy-ring': 'sunleaf-meadow',
  frogspawn: 'reed-pond',
  bluebells: 'old-wood',
  'glow-worms': 'heath',
}

/**
 * Remembers which wonders are in view so each sighting is reported once: a wonder is reported when it is
 * happening and on screen and was not already reported for this spell. The spell ends when the wonder
 * stops happening (not merely when it leaves the screen), so walking to and fro does not report it twice.
 */
export class WonderWatch {
  private told = new Set<WonderId>()
  /** `happening` is every wonder going on now; `inView` those also drawn on screen. Returns the new sightings. */
  update(happening: ReadonlyMap<WonderId, number>, inView: ReadonlySet<WonderId>): { id: WonderId; strength: number }[] {
    for (const id of [...this.told]) if (!happening.has(id)) this.told.delete(id)
    const out: { id: WonderId; strength: number }[] = []
    for (const [id, strength] of happening)
      if (inView.has(id) && !this.told.has(id)) {
        this.told.add(id)
        out.push({ id, strength })
      }
    return out
  }
}

// ---------- ambient sound ----------

/** Distance (world units) from a point to the nearest open water: the river, its pool, the pond, the race. */
export function waterDistance(x: number, y: number): number {
  let d = Infinity
  if (y >= RIVER_HEAD.y) d = Math.max(0, Math.abs(x - river(y)) - riverWidth(y))
  else d = Math.hypot(x - river(RIVER_HEAD.y), y - RIVER_HEAD.y)
  const pool = LANDMARKS.plungePool,
    pond = LANDMARKS.pond
  d = Math.min(d, Math.max(0, Math.hypot((x - pool.x) / POOL.rx, (y - pool.y) / POOL.ry) - 1) * Math.min(POOL.rx, POOL.ry))
  d = Math.min(d, Math.max(0, Math.hypot((x - pond.x) / pond.rx, (y - pond.y) / pond.ry) - 1) * Math.min(pond.rx, pond.ry))
  const { from, to } = LANDMARKS.millRace
  if (inRace(x, y)) return 0
  if (y >= from && y <= to) d = Math.min(d, Math.max(0, Math.abs(x - raceCentre(y)) - RACE_HALF))
  return d
}

export interface AmbientInput {
  /** Strength of the dawn chorus wonder where the hero is, 0 when there is none. */
  chorus: number
  /** Rain falling now, mm an hour. */
  rain: number
  /** True when what falls is snow, which makes no sound to speak of. */
  snow: boolean
  /** World units to the nearest water. */
  water: number
  /** The almanac's river factor (1 normal, more after rain). */
  flow: number
  /** Wind speed, m/s. */
  wind: number
  /** True near the waterfall, which roars. */
  falls?: boolean
  /** True inside Echo Cave, where the outside sounds are muffled. */
  cave?: boolean
}
/** How loud each ambient layer should be, 0 to 1, from the real state of the valley. */
export function ambientLevels(a: AmbientInput) {
  const muffle = a.cave ? 0.3 : 1
  // Heavy rain is about 8 mm an hour or more (Met Office rain rates).
  const rain = a.snow ? 0 : clamp(a.rain / 8, 0, 1) * muffle
  // Water is heard within about 100 m (200 units); a river after rain is louder.
  const near = clamp(1 - a.water / 200, 0, 1) ** 1.5
  const river = clamp(near * (0.55 + 0.45 * clamp(a.flow - 0.6, 0, 1.4)) + (a.falls ? 0.4 : 0), 0, 1)
  // A fresh breeze, about 10 m/s, shakes the trees and whistles; a calm is silent.
  const wind = clamp((a.wind - 1) / 10, 0, 1) * muffle
  return { dawnChorus: clamp(a.chorus, 0, 1) * muffle, rain, river, wind }
}

// ---------- the lens before the first companion ----------

/** Seconds of play during which the hand lens points out plants to a child with no companion yet. */
export const LENS_HELP_SECONDS = 120
/** Whether the hand lens should glint toward the nearest plants now. */
export function lensHelps(g: Pick<Game, 'curiosity' | 'team'>, playSeconds: number): boolean {
  const emerged = g.curiosity ? Object.keys(g.curiosity.emerged).length : g.team.length
  return emerged === 0 && playSeconds < LENS_HELP_SECONDS
}
const PLANTS = new Set(['tree', 'shrub', 'flower', 'moss'])
/** The nearest plants the child has not examined, nearest first, within `range`. */
export function nearestPlants(specimens: readonly Specimen[], seen: readonly string[], at: Point, range = 260, count = 3): Specimen[] {
  return specimens
    .filter((s) => PLANTS.has(s.kind) && !seen.includes(s.id) && dist(s, at) <= range)
    .sort((a, b) => dist(a, at) - dist(b, at))
    .slice(0, count)
}
