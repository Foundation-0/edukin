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
import { POOL, RACE_HALF, Trails, halfH, halfW, inRace, raceCentre, river, riverWidth, steppingStones, steppingStonesOpen, type Block, type OpenKey } from '../land'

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

/**
 * How long the thought bubble stays (unless the child looks first), and how long after it a press of E still
 * asks the question. Long enough for a 9-year-old to notice the companion trotting off and sitting down.
 */
export const NOTICE_LIFE = 12
export const NOTICE_LISTEN = 14
/** How fast (world units a second) the companion trots over to what it noticed: a little quicker than a walk. */
export const TROT_SPEED = 120
/** If the hero wanders this far (world units) from what the companion is sitting by, it gives up and follows. */
export const NOTICE_LEASH = 190
/**
 * Where the companion sits to look at what it noticed: a step to the side of it nearest the companion, on
 * open ground, turned to face it.
 */
export function sitSpot(s: Point, from: Point, ok: (x: number, y: number) => boolean): Point {
  const side = from.x < s.x ? -1 : 1
  for (const [dx, dy] of [
    [16 * side, 4],
    [16 * side, 10],
    [-16 * side, 4],
    [0, 12],
    [22 * side, 0],
    [-22 * side, 10],
    [8 * side, 18],
    [-8 * side, 18],
    [28 * side, 12],
    [-28 * side, 12],
  ])
    if (ok(s.x + dx, s.y + dy)) return { x: s.x + dx, y: s.y + dy }
  return { x: s.x + 16 * side, y: s.y + 6 }
}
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
 * one, picked by the seed and the count of notices so far. Undefined when nothing fits. `ready` says which questions
 * the child could go and try there and then: those come first, so a kin's question nearly always leads somewhere.
 * `resting` ones have been looked at from enough sides, and are not asked again.
 */
export function questionFor(
  taxon: TaxonId,
  heard: readonly string[],
  seed: number,
  n: number,
  ready?: (key: InvestigationId | PatternId) => boolean,
  resting?: (key: InvestigationId | PatternId) => boolean,
): InvestigationId | PatternId | undefined {
  const near = questionsNear(taxon),
    all = resting ? near.filter((k) => !resting(k)) : near
  if (!all.length) return undefined
  const fresh = all.filter((k) => !heard.includes(k))
  const now = ready ? fresh.filter(ready) : []
  const pool = now.length ? now : fresh.length ? fresh : all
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
/**
 * Rillip rises from the river and Horolune falls into the ring itself; the others step out toward the hero,
 * onto ground that `walkable` passes (the world also asks that nothing tall hides it there).
 */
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
  // Nothing open on the straight line: any open ground round the spot, then beside the hero.
  const near = openSpotNear(spot, walkable, STAND_OFF)
  if (near.x !== spot.x || near.y !== spot.y) return { ...spot, ...near }
  return { ...spot, x: Math.round(hero.x), y: Math.round(hero.y) - 2 }
}

/** Where a stirring species leaves its sign when no open ground is checked: beside a tree or rock, on the river. */
export function signSpot(id: Id, spot: Point): Point {
  if (id === 'dew') return { x: spot.x, y: spot.y }
  return { x: spot.x + 16, y: spot.y + 9 }
}

/**
 * The nearest point to `anchor` that passes `ok` (open, walkable ground in plain view), searching rings
 * outward and trying the front (south, drawn in front of the anchor) first. The anchor itself when nothing
 * within 72 units passes.
 */
export function openSpotNear(anchor: Point, ok: (x: number, y: number) => boolean, from = 14): Point {
  const angles = [90, 60, 120, 30, 150, 0, 180, -30, -150, -60, -120, -90]
  for (let r = from; r <= 72; r += r < 30 ? 6 : 10)
    for (const a of angles) {
      const x = Math.round(anchor.x + Math.cos((a * Math.PI) / 180) * r),
        y = Math.round(anchor.y + Math.sin((a * Math.PI) / 180) * r * 0.75)
      if (ok(x, y)) return { x, y }
    }
  return { x: anchor.x, y: anchor.y }
}

/**
 * Whether a tree crown or a house would hide a small thing standing at `p`, from the specimens' sizes. A tree
 * drawn `h` units tall (24 + 2.7 per metre) hides what stands behind it (north of its foot) within about
 * 0.4 h of its trunk, up to h above its foot. A rough rule for tests and for when no pictures are at hand.
 */
export function hiddenAt(p: Point, specimens: readonly Specimen[]): boolean {
  for (const s of specimens) {
    if (s.y <= p.y || s.y - p.y > 200 || Math.abs(s.x - p.x) > 70) continue
    if (s.kind === 'tree') {
      const h = 24 + 2.7 * (s.tree?.height ?? 10)
      if (s.y - p.y < h * 0.95 && Math.abs(s.x - p.x) < h * 0.38) return true
    } else if (s.taxon === 'cottage') {
      if (s.y - p.y < 105 && Math.abs(s.x - p.x) < 60) return true
    }
  }
  return false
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

/**
 * Small ledges cut into the walking grid where the land's cliff rule would leave a thing nobody can stand
 * beside. The viewpoint ledge at the cave mouth, on the falls' east side, lets a child stand within reach of
 * the waterfall (without the lantern too), and with the cave open it joins the strip inside the mouth, from
 * which the three western flowstones can be reached.
 */
export const LEDGES: Block[] = [{ x: 138, y: -790, rx: 10, ry: 5 }]
/** Clears the ledges' cells, except any inside Echo Cave while it is shut. Run after every stampBoxes. */
export function carveLedges(paths: Trails) {
  const step = Trails.step,
    { cols, walls } = paths,
    cave = PLACES['echo-cave'],
    shut = !paths.isOpen('echo-cave')
  for (const b of LEDGES)
    for (let y = Math.ceil((b.y - b.ry) / step) * step; y <= b.y + b.ry; y += step)
      for (let x = Math.ceil((b.x - b.rx) / step) * step; x <= b.x + b.rx; x += step) {
        if (shut && ((x - cave.x) / cave.rx) ** 2 + ((y - cave.y) / cave.ry) ** 2 <= 1) continue
        const c = Math.round((x + halfW) / step),
          r = Math.round((y + halfH) / step)
        walls[r * cols + c] = 0
      }
}

/** Whether a point is on the stepping stones or inside Echo Cave (with a little margin round each). */
export function insideGate(key: OpenKey, p: Point): boolean {
  if (key === 'echo-cave') {
    const c = PLACES['echo-cave']
    return ((p.x - c.x) / (c.rx + 12)) ** 2 + ((p.y - c.y) / (c.ry + 12)) ** 2 <= 1
  }
  const stones = steppingStones(),
    a = stones[0],
    b = stones[stones.length - 1]
  return p.x > a.x - 24 && p.x < b.x + 24 && Math.abs(p.y - LANDMARKS.steppingStones.y) < 24
}

/** The walkable grid point nearest `p` (searching out to 400 units), or `p` itself when nothing is open. */
export function nearestWalkable(paths: Trails, p: Point): Point {
  const step = Trails.step
  for (let r = step; r <= 400; r += step)
    for (let a = 0; a < 360; a += Math.max(4, 360 / ((r / step) * 6))) {
      const x = Math.round((p.x + Math.cos((a * Math.PI) / 180) * r) / step) * step,
        y = Math.round((p.y + Math.sin((a * Math.PI) / 180) * r) / step) * step
      if (paths.walkable(x, y)) return { x, y }
    }
  return { x: p.x, y: p.y }
}

/**
 * Makes a loaded save stand on open ground. A save made on the stepping stones while they were closing (the
 * world waits for the hero to step off first) or inside the cave finds them open again, so the hero can walk
 * out; then the ledges are cut, and if the hero still stands on a wall they step to the nearest open cell.
 * `restamp` puts the specimens' boxes back after a gate opens. Returns where the hero stands.
 */
export function settleOnLoad(paths: Trails, hero: Point, restamp: () => void): Point {
  for (const key of ['stepping-stones', 'echo-cave'] as const)
    if (!paths.isOpen(key) && insideGate(key, hero)) {
      paths.setOpen(key, true)
      restamp()
    }
  carveLedges(paths)
  return paths.walkable(hero.x, hero.y) ? { x: hero.x, y: hero.y } : nearestWalkable(paths, hero)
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
  // A ring in open meadow grass south-west of the start, clear of trails, trees, rocks, flower patches,
  // instruments and wild companions (the old spot sat on a sandstone boulder).
  'fairy-ring': { x: -36, y: 66, w: 60, h: 26 },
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
  /** Tells of everything in sight once more: until the first friend came there was nobody to share it with. */
  forget() {
    this.told.clear()
  }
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
