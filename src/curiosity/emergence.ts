// When each companion comes out of hiding. A species is hidden, then stirring (the player has done a first
// discovery in its domain), then ready (all learning needs met), then emerged (it showed itself at its place
// when the world allowed). Learning needs read the living world's readings and identifications; world
// conditions read the almanac. Pure and deterministic: no DOM, no Math.random.
//
// Choices worth knowing (for docs/science.md):
// - Horolune's "watch the Moon on 2 nights" is two stone-sight readings taken on the Moon (`extra.moon === 1`)
//   on 2 different nights. A night runs from noon to noon, so 23:00 and 01:00 are the same night.
//   The two sightings must also find the Moon at two different bearings (at least 10 degrees apart), so the
//   child has seen it move along the horizon, not merely looked twice at the same sky.
// - Rillip's "wet reading" is a temperature taken by the water (a water reading, or an air reading within
//   60 units of open water) at a minute when rain was falling, fog lay, or the air was within 1.5 degrees of
//   its dew point (read back from the almanac). Rain earlier in the day does not count: the reading itself
//   must be taken in the wet, because no investigation is called "dew".
// - Cindrift's pair is a real sun and shade pair: one air reading in sunlight and one in shade, taken within
//   two hours of each other, so the difference is the shade and not the time of day.
//
// Where a companion shows itself follows what the child studied last in its domain (`lastStudied`): Spriglet
// comes out of the plant named last, Shardle out of a pebble by the rock studied last, Cindrift on the rock
// nearest the last temperature, Rillip where the river was timed. Zipfinch always comes at the lodestone and
// Horolune at the stone ring. `revealLine` words the reveal card to match the spot.
import { species, type Game, type Id } from '../game'
import { airTemperature, dewPoint, rainSince, skyAt } from '../living/almanac'
import { stoneRing, specimensOf } from '../living/specimens'
import { taxa } from '../living/taxa'
import { DAY, type InvestigationId, type Minutes, type Reading, type Specimen, type TaxonId } from '../living/types'
import { inPond, inPool, river, riverWidth } from '../land'
import { LANDMARKS, PLACES, RIVER_HEAD, heightAt, placeAt } from './geography'
import { LORE } from './lore'
import { freshCuriosity } from './state'
import type { EmergenceRule, Need, NeedProgress, Place, PlaceId, Point, Stage } from './types'

const DEFAULT_SEED = 7
const seedOf = (g: Game) => g.living?.seed ?? DEFAULT_SEED
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const spot = (x: number, y: number): Place => ({ x, y, altitude: Math.max(0, heightAt(x, y)) })

const PLANT_KINDS = new Set(['tree', 'shrub', 'flower', 'moss'])
const isPlant = (id: TaxonId) => PLANT_KINDS.has(taxa[id]?.kind)
const isRock = (id: TaxonId) => taxa[id]?.kind === 'rock'

// ---------- Places ----------

const valley = specimensOf('valley')
const byId = new Map(valley.map((s) => [s.id, s]))
const cottage = valley.find((s) => s.taxon === 'cottage')
const HEARTH = { x: cottage?.x ?? -155, y: cottage?.y ?? -61 }
const rocks = valley.filter((s) => s.kind === 'rock')
const byDistance = <T extends { x: number; y: number }>(from: { x: number; y: number }, items: T[]) =>
  [...items].sort((a, b) => dist(from, a) - dist(from, b))
/** A place a companion can show itself, with the specimen it comes out of (for the words on its card). */
export type Spot = Place & { specimen?: string; hearth?: boolean }
const onSpecimen = (s: { x: number; y: number; altitude: number; id?: string }): Spot =>
  s.id ? { x: s.x, y: s.y, altitude: s.altitude, specimen: s.id } : { x: s.x, y: s.y, altitude: s.altitude }

const oaks = byDistance(
  HEARTH,
  valley.filter((s) => s.taxon === 'oak'),
)
const geode = valley.find((s) => s.feature === 'geode')
const lodestone = byDistance(
  LANDMARKS.lodestone,
  valley.filter((s) => s.kind === 'rock'),
).find((s) => dist(s, LANDMARKS.lodestone) < 4)

const nearRock = (at: Place) => rocks.some((s) => dist(s, at) <= 60)
const nearHearth = (at: Place) => dist(HEARTH, at) <= 70
const nearRiver = (at: Place) => Math.abs(at.x - river(at.y)) <= 90
const nearLodestone = (at: Place) => dist(LANDMARKS.lodestone, at) <= 90
const nearRing = (at: Place) => dist(stoneRing().centre, at) <= 160

// ---------- World conditions ----------

const hasThunder = (t: Minutes, seed: number) => {
  for (let k = 0; k <= 60; k += 10) if (skyAt(t - k, seed).weather.thunder) return true
  return false
}
const rainingOrJustRained = (t: Minutes, seed: number) =>
  skyAt(t, seed).weather.rain > 0 || rainSince(t, seed, 1) >= 0.1

/** Is minute t a wet one: rain falling, fog lying, or the air within 1.5 degrees of its dew point? */
export const wetMoment = (t: Minutes, seed: number) => {
  const sky = skyAt(t, seed)
  if (sky.weather.rain > 0 || sky.weather.fog) return true
  return airTemperature(t, seed, { altitude: 0 }) - dewPoint(t, seed, 0) <= 1.5
}
/** World units from a point to the nearest open water: the river below the falls, its pool, or the pond. */
function toWater(p: Point) {
  let d = p.y >= RIVER_HEAD.y ? Math.max(0, Math.abs(p.x - river(p.y)) - riverWidth(p.y)) : Infinity
  if (inPond(p.x, p.y) || inPool(p.x, p.y)) return 0
  const pond = LANDMARKS.pond
  d = Math.min(d, Math.max(0, Math.hypot((p.x - pond.x) / pond.rx, (p.y - pond.y) / pond.ry) - 1) * Math.min(pond.rx, pond.ry))
  return d
}
/** Was a reading taken by the water? A water reading always is; an air reading within 60 units of it. */
export function byWater(r: Reading): boolean {
  if (r.investigation === 'water-temp' || r.investigation === 'water-speed') return true
  const s = byId.get(r.specimen)
  return !!s && (s.kind === 'water' || toWater(s) <= 60)
}

const RULE_WORLD: Record<Id, (t: Minutes, seed: number, at: Place) => boolean> = {
  pip: (t, seed) => skyAt(t, seed).daylight,
  stone: () => true,
  dew: (t, seed, at) => {
    if (!nearRiver(at)) return false
    const sky = skyAt(t, seed)
    const afterRise = (sky.hour - sky.sunrise) * 60
    const dewy =
      afterRise >= 0 &&
      afterRise <= 90 &&
      airTemperature(t, seed, { altitude: at.altitude }) - dewPoint(t, seed, at.altitude) <= 1.5
    return dewy || rainingOrJustRained(t, seed)
  },
  ember: (t, seed, at) => {
    const sky = skyAt(t, seed)
    if (nearRock(at) && sky.sun.elevation > 0 && sky.weather.cover < 0.6) return true
    return nearHearth(at) && sky.hour >= sky.sunset && sky.hour < 23
  },
  volt: (t, seed, at) => nearLodestone(at) || hasThunder(t, seed),
  luna: (t, seed, at) => {
    if (!nearRing(at)) return false
    const sky = skyAt(t, seed)
    return sky.sun.elevation < -6 && sky.moon.elevation > 0 && sky.weather.cover < 0.5
  },
}

// ---------- Learning conditions ----------

/** Needs the contract's Need union cannot say, checked against the readings directly. */
type ExtraNeed = {
  label: string
  count: number
  test: (r: Reading, seed: number) => boolean
  /** Count distinct keys instead of readings (for example one per night). */
  key?: (r: Reading) => number
  /** Count the readings that pass `test` some other way (overrides `key`). */
  tally?: (hits: Reading[]) => number
}
/** The smallest angle between two bearings, degrees. */
const turn = (a: number, b: number) => Math.abs((((a - b + 180) % 360) + 360) % 360 - 180)
/** Moon sightings that count: 2 once two of them were on different nights with the Moon 10 degrees apart. */
function moonSightings(hits: Reading[]) {
  if (!hits.length) return 0
  for (let i = 0; i < hits.length; i++)
    for (let j = i + 1; j < hits.length; j++)
      if (nightOf(hits[i]) !== nightOf(hits[j]) && turn(hits[i].value, hits[j].value) >= 10) return 2
  return 1
}
/** Which night a minute belongs to: nights run from noon to noon. */
const nightOf = (r: Reading) => Math.floor((r.t - DAY / 2) / DAY)
/** Has the Moon been sighted along the stones already on this night? It takes another night to see that it moved. */
export function moonSeenTonight(g: Game): boolean {
  const tonight = Math.floor(((g.living?.t ?? 0) - DAY / 2) / DAY)
  return readingsOf(g).some((r) => r.investigation === 'stone-sight' && r.extra?.moon === 1 && nightOf(r) === tonight)
}
const noonHour = (r: Reading) => {
  const h = Number(r.extra?.hour)
  return Number.isFinite(h) && h >= 11.5 && h <= 12.5
}
const EXTRA: Partial<Record<Id, ExtraNeed[]>> = {
  dew: [
    {
      label: 'Take a temperature by the water in dew, fog or rain',
      count: 1,
      test: (r, seed) =>
        (r.investigation === 'water-temp' || r.investigation === 'air-temp') && byWater(r) && wetMoment(r.t, seed),
    },
  ],
  luna: [
    {
      label: 'Sight the Moon along the standing stones on 2 nights, over 2 different places',
      count: 2,
      test: (r) => r.investigation === 'stone-sight' && r.extra?.moon === 1,
      tally: moonSightings,
    },
    {
      label: 'Read a shadow at noon',
      count: 1,
      test: (r) => r.investigation === 'shadow-bearing' && noonHour(r),
    },
  ],
}

export const RULES: Record<Id, EmergenceRule> = {
  pip: {
    id: 'pip',
    needs: [{ kind: 'taxa', of: 'plant', count: 3 }],
    worldReady: RULE_WORLD.pip,
    spots: oaks.slice(0, 3).map(onSpecimen),
    waitHint: 'Spriglet shows itself in daylight, by an old tree. Wait for the Sun.',
  },
  stone: {
    id: 'stone',
    needs: [
      { kind: 'taxa', of: 'rock', count: 2, families: 2 },
      { kind: 'readings', investigation: 'rock-scratch', count: 1 },
    ],
    worldReady: RULE_WORLD.stone,
    spots: [geode ? onSpecimen(geode) : spot(PLACES['crystal-grove'].x, PLACES['crystal-grove'].y)],
    waitHint: 'Shardle waits at the cracked geode in Crystal Grove. Go and look.',
  },
  dew: {
    id: 'dew',
    needs: [{ kind: 'readings', investigation: 'water-speed', count: 1 }],
    worldReady: RULE_WORLD.dew,
    spots: [-200, 0, 200].map((y) => spot(river(y), y)),
    waitHint: 'Rillip comes to the river at dawn when the air is damp, or in and just after rain.',
  },
  ember: {
    id: 'ember',
    needs: [
      { kind: 'any-readings', investigations: ['air-temp', 'water-temp'], count: 3 },
      { kind: 'pair', label: 'Air temperature in sun and in shade, within two hours', investigations: ['air-temp'] },
    ],
    worldReady: RULE_WORLD.ember,
    spots: [...byDistance(HEARTH, rocks).slice(0, 2).map(onSpecimen), { ...spot(HEARTH.x, HEARTH.y), hearth: true }],
    waitHint: 'Cindrift comes to a rock warmed by the Sun, or to the cottage hearth on an evening.',
  },
  volt: {
    id: 'volt',
    needs: [
      { kind: 'readings', investigation: 'thunder-time', count: 1 },
      { kind: 'readings', investigation: 'compass-swing', count: 1 },
    ],
    worldReady: RULE_WORLD.volt,
    // Only the lodestone: its card tells of a spark off the dark, heavy stone, and the needle swings there any time.
    spots: [lodestone ? onSpecimen(lodestone) : spot(LANDMARKS.lodestone.x, LANDMARKS.lodestone.y)],
    waitHint: 'Zipfinch comes to the lodestone, where the compass needle will not settle.',
  },
  luna: {
    id: 'luna',
    needs: [],
    worldReady: RULE_WORLD.luna,
    spots: [onSpecimen(stoneRing().centre)],
    waitHint: 'Horolune comes to the stone ring on a clear night, when the Moon is up.',
  },
}

const READING_LABEL: Partial<Record<InvestigationId, string>> = {
  'rock-scratch': 'Scratch-test a rock',
  'water-speed': 'Time the speed of the river',
  'thunder-time': 'Time a thunderclap after its flash',
  'compass-swing': 'Read the compass swing at the lodestone',
  'air-temp': 'temperatures',
  'water-temp': 'temperatures',
}

const day = (r: Reading) => Math.floor(r.t / DAY)
const readingsOf = (g: Game) => g.living?.readings ?? []
const knownTaxa = (g: Game): TaxonId[] => g.living?.known ?? []

function countReadings(g: Game, ids: InvestigationId[], distinctDays: boolean | undefined) {
  const hits = readingsOf(g).filter((r) => ids.includes(r.investigation))
  return distinctDays ? new Set(hits.map(day)).size : hits.length
}

/** Minutes apart a sun reading and a shade reading may be and still make a pair. */
const PAIR_MINUTES = 120
/** A sun reading and a shade reading of the air, taken close enough in time that only the shade differs. */
function pairDone(g: Game, _need: Extract<Need, { kind: 'pair' }>) {
  const air = readingsOf(g).filter((r) => r.investigation === 'air-temp')
  const sun = air.filter((r) => r.extra?.inSun === 1)
  const shade = air.filter((r) => r.extra?.inSun === 0)
  return sun.some((a) => shade.some((b) => Math.abs(a.t - b.t) <= PAIR_MINUTES))
}

function needProgress(g: Game, need: Need): NeedProgress {
  switch (need.kind) {
    case 'taxa': {
      const known = knownTaxa(g).filter(need.of === 'plant' ? isPlant : isRock)
      if (need.of === 'rock' && need.families) {
        const have = new Set(known.map((id) => taxa[id].rock?.family)).size
        return { label: `Name rocks from ${need.families} different families`, have, need: need.families, done: have >= need.families }
      }
      const noun = need.of === 'plant' ? 'plants' : 'rocks'
      return { label: `Name ${need.count} different ${noun}`, have: known.length, need: need.count, done: known.length >= need.count }
    }
    case 'readings': {
      const have = countReadings(g, [need.investigation], need.distinctDays)
      const label = READING_LABEL[need.investigation] ?? `Take a ${need.investigation} reading`
      return { label, have, need: need.count, done: have >= need.count }
    }
    case 'any-readings': {
      const have = countReadings(g, need.investigations, false)
      return { label: `Take ${need.count} temperature readings`, have, need: need.count, done: have >= need.count }
    }
    case 'pair': {
      const done = pairDone(g, need)
      return { label: need.label, have: done ? 1 : 0, need: 1, done }
    }
    case 'pattern': {
      const found = (g.living?.patterns ?? []).some((p) => need.any.includes(p))
      return { label: 'Find a pattern', have: found ? 1 : 0, need: 1, done: found }
    }
  }
}

/** One line per learning need, in plain words, for the field book. Empty for an unknown id. */
export function progressOf(g: Game, id: Id): NeedProgress[] {
  const rule = RULES[id]
  if (!rule) return []
  const seed = seedOf(g)
  const out = rule.needs.map((n) => needProgress(g, n))
  for (const x of EXTRA[id] ?? []) {
    const hits = readingsOf(g).filter((r) => x.test(r, seed))
    const have = x.tally ? x.tally(hits) : x.key ? new Set(hits.map(x.key)).size : hits.length
    out.push({ label: x.label, have: Math.min(have, x.count), need: x.count, done: have >= x.count })
  }
  // Learning once done stays done: the log keeps only 240 readings, and trimming must not undo it.
  if (g.curiosity?.ready?.[id] !== undefined)
    return out.map((p) => ({ ...p, have: Math.max(p.have, p.need), done: true }))
  return out
}

/** Investigations and patterns that count as a first discovery in each domain. */
const DOMAIN: Record<Id, { investigations: InvestigationId[]; taxon: (id: TaxonId) => boolean }> = {
  pip: { investigations: ['tree-height', 'tree-girth', 'tree-rings', 'tree-leaf', 'shrub-fruit', 'flower-visitors', 'flower-look'], taxon: isPlant },
  ember: { investigations: ['air-temp', 'water-temp'], taxon: () => false },
  dew: { investigations: ['water-speed', 'water-temp'], taxon: (id) => taxa[id]?.kind === 'water' },
  volt: { investigations: ['thunder-time', 'compass-swing'], taxon: () => false },
  stone: { investigations: ['rock-look', 'rock-scratch', 'rock-acid'], taxon: isRock },
  luna: { investigations: ['shadow-bearing', 'stone-sight'], taxon: () => false },
}

/** Out in the world: marked emerged, or already on the team (a companion that joined another way is never revealed again). */
export const isEmerged = (g: Game, id: Id) =>
  g.team.some((m) => m.id === id) || (g.curiosity ? g.curiosity.emerged[id] !== undefined : false)

/**
 * How far a species has come. Reaching 'ready' is stamped in `g.curiosity.ready` (with the game minute), so
 * it holds after old readings are trimmed from the log.
 */
export function stageOf(g: Game, id: Id): Stage {
  if (isEmerged(g, id)) return 'emerged'
  if (g.curiosity?.ready?.[id] !== undefined) return 'ready'
  const progress = progressOf(g, id)
  if (progress.length && progress.every((p) => p.done)) {
    if (g.curiosity) (g.curiosity.ready ??= {})[id] = Math.max(0, Math.floor(g.living?.t ?? 0))
    return 'ready'
  }
  const d = DOMAIN[id]
  const patterns = (g.living?.patterns ?? []).some((p) => LORE[id].evolvePatterns.includes(p))
  const discovered =
    knownTaxa(g).some(d.taxon) || readingsOf(g).some((r) => d.investigations.includes(r.investigation)) || patterns
  return discovered || progress.some((p) => p.have > 0) ? 'stirring' : 'hidden'
}

/**
 * Stamps every species whose learning needs are all done. Call after readings are recorded, before old
 * readings can be trimmed, so a finished need is never lost.
 */
export function stampReady(g: Game): void {
  for (const id of Object.keys(RULES) as Id[]) if (!isEmerged(g, id)) stageOf(g, id)
}

/** True when the learning is done and the world allows the reveal here and now. */
export function readyToReveal(g: Game, id: Id, t: Minutes, at: Place): boolean {
  return stageOf(g, id) === 'ready' && RULES[id].worldReady(t, seedOf(g), at)
}

/** Marks the species emerged at minute t. Joining the team is the integration's job. */
export function emerge(g: Game, id: Id, t: Minutes): void {
  if (!g.curiosity) g.curiosity = freshCuriosity()
  if (g.curiosity.emerged[id] === undefined) g.curiosity.emerged[id] = t
}

// ---------- Where the learning happened ----------

/** Which readings count as studying in each species' domain, for its sign and where it shows itself. */
const STUDY: Record<Id, (r: Reading) => boolean> = {
  pip: (r) => isPlant(r.taxon),
  stone: (r) => isRock(r.taxon),
  dew: (r) => r.investigation === 'water-speed' || r.investigation === 'water-temp',
  ember: (r) => r.investigation === 'air-temp' || r.investigation === 'water-temp',
  volt: (r) => r.investigation === 'compass-swing' || r.investigation === 'thunder-time',
  luna: (r) => r.investigation === 'stone-sight' || r.investigation === 'shadow-bearing',
}

/**
 * The specimen the child studied last in a species' domain: the newest reading of that kind, or for plants
 * and rocks the last one looked at through the lens. Undefined when there is none.
 */
export function lastStudied(g: Game, id: Id): Specimen | undefined {
  const rs = readingsOf(g)
  for (let i = rs.length - 1; i >= 0; i--)
    if (STUDY[id](rs[i])) {
      const s = byId.get(rs[i].specimen)
      if (s) return s
    }
  if (id !== 'pip' && id !== 'stone') return undefined
  const seen = g.living?.seen ?? []
  for (let i = seen.length - 1; i >= 0; i--) {
    const s = byId.get(seen[i])
    if (s && (id === 'pip' ? isPlant(s.taxon) : isRock(s.taxon))) return s
  }
  return undefined
}

/** How recently the child worked in a species' domain: the newest such reading's number, or -1. */
function recency(g: Game, id: Id) {
  const d = DOMAIN[id]
  let best = -1
  for (const r of readingsOf(g)) if (r.n > best && (STUDY[id](r) || d.investigations.includes(r.investigation) || d.taxon(r.taxon))) best = r.n
  return best
}

/**
 * Where the reveal can happen now, best first. Each companion first tries the spot the child studied last
 * (Spriglet: the plant named last; Shardle: the rock studied last; Rillip: the river where it was timed;
 * Cindrift: the rock nearest the last temperature), then its fixed spots. Spriglet also tries the plants
 * already named, nearest the hero first, so a reveal kept waiting for daylight can happen at any of them.
 */
export function spotsFor(g: Game, id: Id): Spot[] {
  const fixed = RULES[id].spots as Spot[]
  const last = lastStudied(g, id)
  switch (id) {
    case 'pip': {
      const from = g.position ?? HEARTH
      const named = valley.filter((s) => isPlant(s.taxon) && knownTaxa(g).includes(s.taxon) && (g.living?.seen ?? []).includes(s.id))
      const near = byDistance(from, named).slice(0, 3).filter((s) => s !== last)
      return [...(last ? [last] : []), ...near].map(onSpecimen).concat(fixed)
    }
    case 'stone':
      return last ? [onSpecimen(last), ...fixed] : fixed
    case 'dew':
      return last && Math.abs(last.x - river(last.y)) <= 90 && last.y >= RIVER_HEAD.y
        ? [{ ...spot(river(last.y), last.y), specimen: last.id }, ...fixed]
        : fixed
    case 'ember': {
      if (!last) return fixed
      const rock = byDistance(last, rocks)[0]
      return rock && dist(rock, last) <= 60 ? [onSpecimen(rock), ...fixed] : fixed
    }
    default:
      return fixed
  }
}

/** The sign of each stirring species in a few words, as the child sees it in the world. */
export const SIGN_WORDS: Record<Id, string> = {
  pip: 'A leaf turns',
  stone: 'A pebble clinks',
  dew: 'A ripple runs upstream',
  ember: 'Warm air shimmers',
  volt: 'A needle will not settle',
  luna: 'A star moves',
}

/** All the learning a species needs, added up: how much is done and how much there is (for "1/3"). */
export function progressCount(g: Game, id: Id): { have: number; need: number } {
  let have = 0,
    need = 0
  for (const p of progressOf(g, id)) {
    have += Math.min(p.have, p.need)
    need += p.need
  }
  return { have, need }
}

/** The words on a species' sign in the world: what it is and how far along the learning is. */
export function signLabel(g: Game, id: Id): string {
  const { have, need } = progressCount(g, id)
  return need ? `${SIGN_WORDS[id]} · ${have}/${need}` : SIGN_WORDS[id]
}

const PLANT_LURE = 150,
  ROCK_LURE = 220
/**
 * Where a stirring species' sign shows. Spriglet's leaf turns on a plant near the one named last that the
 * child has not looked at yet (one of a kind they cannot name if there is one), so each name leads on to the
 * next. Shardle's pebble clinks by a rock near the last one studied, of a family not yet named if there is
 * one. Rillip's ripple runs by the near bank where the river was last measured. The rest show at their
 * first spot. The world then moves the sign a step onto open ground in plain view.
 */
export function signAnchor(g: Game, id: Id): Point & { specimen?: string } {
  const last = lastStudied(g, id)
  const seen = new Set(g.living?.seen ?? [])
  const known = new Set(knownTaxa(g))
  const lure = (pool: Specimen[], range: number, fresh: (s: Specimen) => boolean) => {
    if (!last) return undefined
    const near = byDistance(
      last,
      pool.filter((s) => s.id !== last.id && !seen.has(s.id) && dist(s, last) <= range),
    )
    return near.find(fresh) ?? near[0]
  }
  if (id === 'pip' && last) {
    const s = lure(valley.filter((s) => isPlant(s.taxon) && s.region === 'valley'), PLANT_LURE, (s) => !known.has(s.taxon)) ?? last
    return { x: s.x, y: s.y, specimen: s.id }
  }
  if (id === 'stone' && last) {
    const families = new Set(knownTaxa(g).filter(isRock).map((t) => taxa[t].rock?.family))
    const s = lure(rocks, ROCK_LURE, (s) => !families.has(taxa[s.taxon].rock?.family)) ?? last
    return { x: s.x, y: s.y, specimen: s.id }
  }
  if (id === 'dew') {
    const y = last && last.y >= RIVER_HEAD.y && Math.abs(last.x - river(last.y)) <= 90 ? last.y : (RULES.dew.spots[1] ?? RULES.dew.spots[0]).y
    // In the water by the west bank, where a child on the bank can reach it.
    return { x: Math.round(river(y) - riverWidth(y) + 9), y: Math.round(y) }
  }
  const s = spotsFor(g, id)[0]
  return s.specimen ? { x: s.x, y: s.y, specimen: s.specimen } : { x: s.x, y: s.y }
}

/**
 * The species whose sign the child should follow now: of those stirring or ready and not out yet, the one
 * worked on most recently (game order breaks a tie). Null when there is none.
 */
export function newestSign(g: Game): { id: Id; stage: Stage; at: Point; place: PlaceId } | null {
  let best: { id: Id; stage: Stage; score: number } | null = null
  for (const id of Object.keys(RULES) as Id[]) {
    const stage = stageOf(g, id)
    if (stage !== 'stirring' && stage !== 'ready') continue
    const score = recency(g, id)
    if (!best || score > best.score) best = { id, stage, score }
  }
  if (!best) return null
  const at = best.stage === 'ready' ? spotsFor(g, best.id)[0] : signAnchor(g, best.id)
  return { id: best.id, stage: best.stage, at: { x: at.x, y: at.y }, place: placeAt(at) }
}

/** The order kin are looked for when no sign is out: the river is nearest, and the star can only come at night. */
export const CALL_ORDER: Id[] = ['pip', 'dew', 'stone', 'ember', 'volt', 'luna']
/** The one kin still in hiding that the child is led to next: the newest sign, else the first in order. */
export function calledKin(g: Game): Id | undefined {
  return newestSign(g)?.id ?? CALL_ORDER.find((id) => !isEmerged(g, id))
}

const lower = (id: TaxonId) => taxa[id].common.toLowerCase()
/**
 * The first line of the reveal card, true to where the companion came out. Undefined when the lore's own
 * line already fits (Zipfinch at the lodestone, Horolune in the ring, Shardle at the geode).
 */
export function revealLine(g: Game, id: Id, at: Spot): string | undefined {
  const s = at.specimen ? byId.get(at.specimen) : undefined
  switch (id) {
    case 'pip': {
      if (!s) return undefined
      const which = knownTaxa(g).includes(s.taxon) ? `the ${lower(s.taxon)} you named` : `an old ${lower(s.taxon)}`
      return `A leaf drops from ${which}. It curls, unfurls, and a small green face looks out.`
    }
    case 'stone':
      if (!s || s.feature === 'geode') return undefined
      return `A pebble by the ${lower(s.taxon)} you studied clinks, splits open, and a small stone face blinks back.`
    case 'ember':
      if (at.hearth) return 'The shimmer over the cottage hearth gathers into a curl of warm air with two bright eyes.'
      return s && isRock(s.taxon)
        ? `The shimmer above the sun-warmed ${lower(s.taxon)} gathers into a curl of warm air with two bright eyes.`
        : undefined
    case 'dew':
      return s ? 'A drop climbs out of the river where you measured it, rolls round, and opens two shy eyes.' : undefined
    default:
      return undefined
  }
}

/** What the child has explained to this kin so far (saved by the explain step as `g.explained`), read structurally. */
export function explainedTo(g: Game, id: Id): string[] {
  const raw = (g as { explained?: unknown }).explained
  const out: string[] = []
  if (Array.isArray(raw))
    for (const e of raw)
      if (e && typeof e === 'object' && (e as { kin?: unknown }).kin === id) {
        const id = (e as { id?: unknown }).id
        // Every calm is saved under one id, but shade for a hot kin and wind for a lost one are different ideas.
        const what = id === 'calm' ? 'calm:' + String((e as { line?: unknown }).line) : id
        if (typeof what === 'string' && !out.includes(what)) out.push(what)
      }
  return out
}
/**
 * Evolution by understanding, which one play session can reach: the child has explained two different things to
 * this kin, and has worked out that some pattern is the same in two places (`g.linked`).
 */
export function understoodBy(g: Game, id: Id): boolean {
  const { told, linked } = growthOf(g, id)
  return !!g.team.find((x) => x.id === id) && told >= TOLD_TO_GROW && linked
}
/** How many different things a kin must be told before it can grow by understanding. */
export const TOLD_TO_GROW = 2
/**
 * How far the child has come toward growing this kin by understanding. The rule above and the words on the kin page
 * both read this, so the page can never ask for something the rule does not.
 */
export function growthOf(g: Game, id: Id): { told: number; linked: boolean } {
  return { told: explainedTo(g, id).length, linked: (g.linked?.length ?? 0) >= 1 }
}

/**
 * Whether the species may evolve. Two ways: explain two things to it and link a pattern (one session), or three
 * lessons done and one pattern found in its domain (the slower path with instruments).
 */
export function canEvolve(g: Game, id: Id): { ok: boolean; why: string } {
  const name = species[id].name
  const m = g.team.find((x) => x.id === id)
  if (!m) return { ok: false, why: `${name} has not joined you yet.` }
  if (understoodBy(g, id))
    return { ok: true, why: `${name} is ready. What you explained, and what you saw twice, showed it the way.` }
  if (m.mastery < 3) {
    const left = 3 - m.mastery
    return { ok: false, why: `${name} has ${left} ${left === 1 ? 'lesson' : 'lessons'} left to learn.` }
  }
  const found = (g.living?.patterns ?? []).find((p) => LORE[id].evolvePatterns.includes(p))
  if (!found)
    return {
      ok: false,
      why: `${name} knows its lessons. Now it needs something you worked out yourself: find a pattern in the ${species[id].domain.toLowerCase()} of the valley.`,
    }
  return { ok: true, why: `${name} is ready. What you found out in the valley showed it the way.` }
}
