// When each companion comes out of hiding. A species is hidden, then stirring (the player has done a first
// discovery in its domain), then ready (all learning needs met), then emerged (it showed itself at its place
// when the world allowed). Learning needs read the living world's readings and identifications; world
// conditions read the almanac. Pure and deterministic: no DOM, no Math.random.
//
// Choices worth knowing (for docs/science.md):
// - Horolune's "watch the Moon on 2 nights" is two stone-sight readings taken on the Moon (`extra.moon === 1`)
//   on 2 different nights. A night runs from noon to noon, so 23:00 and 01:00 are the same night.
// - Rillip's "wet reading" is any water reading or air temperature taken when rain, fog or dew was in the
//   air at that minute (read back from the almanac), because no investigation is called "dew".
// - Cindrift's pair is a sun vs shade pair of air readings, or one air and one water reading. A thermometer
//   cannot be pushed into a rock, so "rock vs water" is the second kind.
import { species, type Game, type Id } from '../game'
import { airTemperature, dewPoint, rainSince, skyAt } from '../living/almanac'
import { stoneRing, specimensOf } from '../living/specimens'
import { taxa } from '../living/taxa'
import { DAY, type InvestigationId, type Minutes, type Reading, type TaxonId } from '../living/types'
import { river } from '../land'
import { LANDMARKS, PLACES, heightAt } from './geography'
import { LORE } from './lore'
import { freshCuriosity } from './state'
import type { EmergenceRule, Need, NeedProgress, Place, Stage } from './types'

const DEFAULT_SEED = 7
const seedOf = (g: Game) => g.living?.seed ?? DEFAULT_SEED
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const spot = (x: number, y: number): Place => ({ x, y, altitude: Math.max(0, heightAt(x, y)) })

const PLANT_KINDS = new Set(['tree', 'shrub', 'flower', 'moss'])
const isPlant = (id: TaxonId) => PLANT_KINDS.has(taxa[id]?.kind)
const isRock = (id: TaxonId) => taxa[id]?.kind === 'rock'

// ---------- Places ----------

const valley = specimensOf('valley')
const cottage = valley.find((s) => s.taxon === 'cottage')
const HEARTH = { x: cottage?.x ?? -155, y: cottage?.y ?? -61 }
const rocks = valley.filter((s) => s.kind === 'rock')
const byDistance = <T extends { x: number; y: number }>(from: { x: number; y: number }, items: T[]) =>
  [...items].sort((a, b) => dist(from, a) - dist(from, b))
const onSpecimen = (s: { x: number; y: number; altitude: number }): Place => ({ x: s.x, y: s.y, altitude: s.altitude })

const oaks = byDistance(
  HEARTH,
  valley.filter((s) => s.taxon === 'oak'),
)
const geode = valley.find((s) => s.feature === 'geode')
const scar = valley.find((s) => s.feature === 'scar')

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

/** Is a reading taken at minute t from a moment with rain, fog or dew in the air? */
const wetMoment = (t: Minutes, seed: number) => {
  const sky = skyAt(t, seed)
  if (sky.weather.rain > 0 || sky.weather.fog || rainSince(t, seed, 24) >= 1) return true
  return airTemperature(t, seed, { altitude: 0 }) - dewPoint(t, seed, 0) <= 1.5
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
}
/** Which night a minute belongs to: nights run from noon to noon. */
const nightOf = (r: Reading) => Math.floor((r.t - DAY / 2) / DAY)
const noonHour = (r: Reading) => {
  const h = Number(r.extra?.hour)
  return Number.isFinite(h) && h >= 11.5 && h <= 12.5
}
const EXTRA: Partial<Record<Id, ExtraNeed[]>> = {
  dew: [
    {
      label: 'Measure the river, or a temperature by it, in dew, fog or rain',
      count: 1,
      test: (r, seed) =>
        (r.investigation === 'water-temp' || r.investigation === 'air-temp') && wetMoment(r.t, seed),
    },
  ],
  luna: [
    {
      label: 'Sight the Moon along the standing stones on 2 different nights',
      count: 2,
      test: (r) => r.investigation === 'stone-sight' && r.extra?.moon === 1,
      key: nightOf,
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
      { kind: 'pair', label: 'A sun and shade pair', investigations: ['air-temp', 'water-temp'] },
    ],
    worldReady: RULE_WORLD.ember,
    spots: [...byDistance(HEARTH, rocks).slice(0, 2).map(onSpecimen), spot(HEARTH.x, HEARTH.y)],
    waitHint: 'Cindrift comes to a rock warmed by the Sun, or to the cottage hearth on an evening.',
  },
  volt: {
    id: 'volt',
    needs: [
      { kind: 'readings', investigation: 'thunder-time', count: 1 },
      { kind: 'readings', investigation: 'compass-swing', count: 1 },
    ],
    worldReady: RULE_WORLD.volt,
    spots: [scar ? onSpecimen(scar) : spot(LANDMARKS.scarredOak.x, LANDMARKS.scarredOak.y), spot(LANDMARKS.lodestone.x, LANDMARKS.lodestone.y)],
    waitHint: 'Zipfinch comes during a storm, or just after. At the lodestone the needle swings any time.',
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

function pairDone(g: Game, need: Extract<Need, { kind: 'pair' }>) {
  const rs = readingsOf(g)
  const sun = rs.some((r) => r.investigation === 'air-temp' && r.extra?.inSun === 1)
  const shade = rs.some((r) => r.investigation === 'air-temp' && r.extra?.inSun === 0)
  if (sun && shade) return true
  return need.investigations.every((id) => rs.some((r) => r.investigation === id))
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
    const have = x.key ? new Set(hits.map(x.key)).size : hits.length
    out.push({ label: x.label, have: Math.min(have, x.count), need: x.count, done: have >= x.count })
  }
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

export const isEmerged = (g: Game, id: Id) =>
  g.curiosity ? g.curiosity.emerged[id] !== undefined : g.team.some((m) => m.id === id)

export function stageOf(g: Game, id: Id): Stage {
  if (isEmerged(g, id)) return 'emerged'
  const progress = progressOf(g, id)
  if (progress.length && progress.every((p) => p.done)) return 'ready'
  const d = DOMAIN[id]
  const patterns = (g.living?.patterns ?? []).some((p) => LORE[id].evolvePatterns.includes(p))
  const discovered =
    knownTaxa(g).some(d.taxon) || readingsOf(g).some((r) => d.investigations.includes(r.investigation)) || patterns
  return discovered || progress.some((p) => p.have > 0) ? 'stirring' : 'hidden'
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

/** Where the reveal can happen now: for Spriglet, the nearest tree the player has named, if any. */
export function spotsFor(g: Game, id: Id): Place[] {
  if (id !== 'pip') return RULES[id].spots
  const named = valley.filter((s) => s.kind === 'tree' && knownTaxa(g).includes(s.taxon))
  const from = g.position ?? HEARTH
  return named.length ? [onSpecimen(byDistance(from, named)[0]), ...RULES.pip.spots] : RULES.pip.spots
}

/** Whether the species may evolve: three lessons done and one pattern found in its domain. */
export function canEvolve(g: Game, id: Id): { ok: boolean; why: string } {
  const name = species[id].name
  const m = g.team.find((x) => x.id === id)
  if (!m) return { ok: false, why: `${name} has not joined you yet.` }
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
