// Saved state of the living world. Pure: runs under Node.
import { specimen } from './specimens'
import { DAY } from './types'
import {
  type InstrumentId,
  type InvestigationId,
  type Living,
  type PatternId,
  type Reading,
  type RegionId,
  type TaxonId,
} from './types'

// Record types make the compiler complain if an id is added to the contract and not here.
const INSTRUMENTS: Record<InstrumentId, true> = {
  stick: true,
  lens: true,
  thermometer: true,
  stopwatch: true,
  compass: true,
  borer: true,
  scratch: true,
  dropper: true,
  tally: true,
  almanac: true,
  lantern: true,
  net: true,
}
const INVESTIGATIONS: Record<InvestigationId, true> = {
  'tree-height': true,
  'tree-girth': true,
  'tree-rings': true,
  'tree-leaf': true,
  'shrub-fruit': true,
  'flower-visitors': true,
  'flower-look': true,
  'fungus-look': true,
  'rock-look': true,
  'rock-scratch': true,
  'rock-acid': true,
  'water-speed': true,
  'water-temp': true,
  'air-temp': true,
  'shadow-bearing': true,
  'stone-sight': true,
  'thunder-time': true,
  'compass-swing': true,
  'wheel-turns': true,
  'log-count': true,
  'pond-dip': true,
  'moss-squeeze': true,
  'drip-time': true,
}
const PATTERNS: Record<PatternId, true> = {
  'noon-shadow': true,
  'one-sun': true,
  'thirsty-trees': true,
  'thin-years': true,
  'cooler-ridge': true,
  'sun-and-shade': true,
  'fast-outside': true,
  'rock-families': true,
  'fizzing-stone': true,
  'after-rain': true,
  'warm-wings': true,
  'long-winter-shadow': true,
  'stone-calendar': true,
  'thunder-distance': true,
  'cold-air-pools': true,
  'damp-and-dark': true,
  'wheel-and-rain': true,
}
const TAXA: Record<TaxonId, true> = {
  oak: true,
  willow: true,
  birch: true,
  alder: true,
  apple: true,
  pine: true,
  spruce: true,
  bramble: true,
  hazel: true,
  bilberry: true,
  dogrose: true,
  clover: true,
  dandelion: true,
  daisy: true,
  foxglove: true,
  waterlily: true,
  flyagaric: true,
  bracket: true,
  granite: true,
  basalt: true,
  sandstone: true,
  limestone: true,
  marble: true,
  slate: true,
  quartz: true,
  river: true,
  cottage: true,
  signpost: true,
  fence: true,
  bridge: true,
  standingstone: true,
  beech: true,
  holly: true,
  heather: true,
  bluebell: true,
  sundew: true,
  reed: true,
  sphagnum: true,
  champignon: true,
  magnetite: true,
  flowstone: true,
  pond: true,
  waterfall: true,
  millrace: true,
  waterwheel: true,
  millstone: true,
  steppingstones: true,
  deadlog: true,
}
const REGIONS: Record<RegionId, true> = { valley: true, shore: true }

const MAX_READINGS = 240
/** Saved clocks beyond this (about 1,900 game years) are treated as damage. */
const MAX_CLOCK = 1e9
const DEFAULT_SEED = 7
/** Saved-state version stamped by restore. Old saves have no marker and are read as version 1. */
const LIVING_VERSION = 2
/** A reading value beyond this is damage, not a measurement. */
const MAX_VALUE = 1e6

/** A new game starts on 15 May (day 134) at 08:00: leaves out, bluebells and the dawn chorus on, insects flying. Old saves keep their own clock. */
export const NEW_GAME_START = 134 * DAY + 8 * 60

export const freshLiving = (seed: number): Living => ({
  t: NEW_GAME_START,
  seed,
  v: LIVING_VERSION,
  kit: ['stick', 'lens'],
  readings: [],
  next: 1,
  known: [],
  seen: [],
  patterns: [],
  picked: {},
})

const has = <T extends string>(table: Record<T, true>, v: unknown): v is T =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(table, v)
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const unique = <T>(items: T[]) => [...new Set(items)]

/**
 * Which extra keys each investigation may carry, and the type each must hold. Restore rebuilds a reading
 * from untrusted data: a key or value outside this table is dropped, so a corrupt save cannot smuggle an
 * empty string into a field the field book renders through its capital helper.
 */
const EXTRA_SPEC: Partial<Record<InvestigationId, Record<string, 'number' | 'string'>>> = {
  'tree-height': { stickShadow: 'number', treeShadow: 'number' },
  'tree-girth': { estimatedAge: 'number' },
  'tree-rings': { thin: 'string' },
  'tree-leaf': { waterDistance: 'number' },
  'flower-visitors': { temperature: 'number', sunny: 'number', dry: 'number' },
  'rock-look': { family: 'string', texture: 'string' },
  'rock-scratch': { low: 'number', high: 'number' },
  'water-speed': { bank: 'string', pair: 'string', rain48: 'number', recent: 'number' },
  'air-temp': { inSun: 'number', altitude: 'number', hollow: 'number', sinceSunrise: 'number' },
  'shadow-bearing': { length: 'number', hour: 'number', dayOfYear: 'number' },
  'stone-sight': { dayOfYear: 'number', event: 'string', moon: 'number', phase: 'number' },
  'thunder-time': { seconds: 'number' },
  'compass-swing': { far: 'number', ratio: 'number' },
  'wheel-turns': { rain48: 'number', factor: 'number' },
  'log-count': { damp: 'number', dry: 'number', soil: 'number' },
  'pond-dip': { tadpoles: 'number', newts: 'number', stage: 'string' },
  'moss-squeeze': { grams: 'number', ml: 'number' },
  'drip-time': { soil: 'number' },
}

function cleanReading(raw: unknown): Reading | null {
  if (!isObject(raw)) return null
  const { n, investigation, specimen: id, t, value, unit, grade, extra, mine } = raw
  if (!Number.isSafeInteger(n) || (n as number) < 1) return null
  if (!has(INVESTIGATIONS, investigation)) return null
  if (typeof id !== 'string') return null
  const spec = specimen(id)
  if (!spec) return null
  if (!finite(t) || t < 0 || t > MAX_CLOCK || !finite(value) || Math.abs(value) > MAX_VALUE) return null
  if (typeof unit !== 'string' || unit.length === 0 || unit.length > 24) return null
  if (grade !== 'exact' && grade !== 'close') return null
  const reading: Reading = {
    n: n as number,
    investigation,
    specimen: id,
    taxon: spec.taxon,
    region: spec.region,
    t,
    value,
    unit,
    grade,
  }
  if (isObject(extra)) {
    const spec2 = EXTRA_SPEC[investigation]
    const kept: Record<string, number | string> = {}
    for (const [k, v] of Object.entries(extra)) {
      const want = spec2?.[k]
      if (!want) continue
      if (want === 'number' && finite(v) && Math.abs(v as number) <= MAX_VALUE) kept[k] = v as number
      else if (want === 'string' && typeof v === 'string' && v.length > 0 && v.length <= 120) kept[k] = v
    }
    if (Object.keys(kept).length) reading.extra = kept
  }
  if (typeof mine === 'string' && mine.length > 0 && mine.length <= 120) reading.mine = mine
  return reading
}

/** Rebuilds a save from untrusted data: keeps only known ids and sane numbers. Never throws. */
export function restoreLiving(raw: unknown): Living {
  try {
    const r = isObject(raw) ? raw : {}
    const living = freshLiving(finite(r.seed) && Number.isSafeInteger(r.seed) ? r.seed : DEFAULT_SEED)
    if (finite(r.t) && r.t >= 0 && r.t <= MAX_CLOCK) living.t = r.t
    living.kit = unique<InstrumentId>([
      'stick',
      'lens',
      ...list(r.kit).filter((id): id is InstrumentId => has(INSTRUMENTS, id)),
    ])
    const seen = new Set<number>()
    living.readings = list(r.readings)
      .map(cleanReading)
      .filter((x): x is Reading => {
        if (!x || seen.has(x.n)) return false
        seen.add(x.n)
        return true
      })
      .sort((a, b) => a.n - b.n)
      .slice(-MAX_READINGS)
    living.v = LIVING_VERSION
    const top = living.readings.reduce((m, x) => Math.max(m, x.n), 0)
    living.next = Number.isSafeInteger(r.next) && (r.next as number) > top ? (r.next as number) : top + 1
    living.known = unique(list(r.known).filter((id): id is TaxonId => has(TAXA, id)))
    living.seen = unique(list(r.seen).filter((id): id is string => typeof id === 'string' && !!specimen(id)))
    living.patterns = unique(list(r.patterns).filter((id): id is PatternId => has(PATTERNS, id)))
    if (isObject(r.picked))
      for (const [id, day] of Object.entries(r.picked))
        if (finite(day) && day >= 0 && specimen(id)) living.picked[id] = day
    return living
  } catch {
    return freshLiving(DEFAULT_SEED)
  }
}

/** Moves the game clock on. Negative or broken amounts do nothing, and the clock never passes the cap. */
export function advance(living: Living, minutes: number): void {
  if (finite(minutes) && minutes > 0) living.t = Math.min(MAX_CLOCK, living.t + minutes)
}

/** Drops the oldest readings past the cap, but never one in `keep` (the readings a pattern leans on). */
export function trimReadings(living: Living, keep: ReadonlySet<number> = new Set()): void {
  let extra = living.readings.length - MAX_READINGS
  if (extra <= 0) return
  living.readings = living.readings.filter((x) => {
    if (extra > 0 && !keep.has(x.n)) {
      extra--
      return false
    }
    return true
  })
  // If protected readings alone overfill the log, the oldest of them give way.
  if (living.readings.length > MAX_READINGS) living.readings.splice(0, living.readings.length - MAX_READINGS)
}
