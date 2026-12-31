// Saved state of the curious valley. Pure: runs under Node. Strict validation in the style of living/state.
import type { Id } from '../game'
import type {
  InvestigationId,
  PatternId,
} from '../living/types'
import type { Curiosity, PlaceId, WonderId } from './types'

// Record types make the compiler complain if an id is added to the contract and not here.
const SPECIES: Record<Id, true> = { pip: true, ember: true, dew: true, volt: true, stone: true, luna: true }
const WONDERS: Record<WonderId, true> = {
  rainbow: true,
  'river-mist': true,
  'dew-webs': true,
  'hoar-frost': true,
  'meteor-shower': true,
  'moon-halo': true,
  'fairy-ring': true,
  frogspawn: true,
  'dawn-chorus': true,
  'glow-worms': true,
  swallows: true,
  bluebells: true,
  'mayfly-swarm': true,
}
const PLACES: Record<PlaceId, true> = {
  'sunleaf-meadow': true,
  'willow-banks': true,
  'amber-orchard': true,
  'crystal-grove': true,
  'starfall-ridge': true,
  'ridge-summit': true,
  'old-wood': true,
  waterfall: true,
  'echo-cave': true,
  'reed-pond': true,
  heath: true,
  'old-mill': true,
  'stepping-stones': true,
  'coast-path': true,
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

/** The map grid the explored bitset covers (kept equal to EXPLORE_COLS and EXPLORE_ROWS in explore.ts). */
export const GRID_COLS = 64
export const GRID_ROWS = 48
/** 3072 bits = 384 bytes = exactly 512 base64 characters, no padding. */
export const EXPLORED_LENGTH = (Math.ceil((GRID_COLS * GRID_ROWS) / 8) / 3) * 4
const MAX_WONDER_MINUTES = 8
/** Saved clocks beyond this (about 1,900 game years) are treated as damage. */
const MAX_CLOCK = 1e9

export const freshCuriosity = (): Curiosity => ({
  emerged: {},
  signs: {},
  wonders: {},
  explored: 'A'.repeat(EXPLORED_LENGTH),
  places: [],
  wonderings: [],
})

const has = <T extends string>(table: Record<T, true>, v: unknown): v is T =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(table, v)
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const unique = <T>(items: T[]) => [...new Set(items)]
const minute = (v: unknown): v is number => finite(v) && v >= 0 && v <= MAX_CLOCK
const SPECIMEN_ID = /^[A-Za-z0-9_:.-]{1,60}$/
const BASE64 = /^[A-Za-z0-9+/]+$/

/**
 * Rebuilds a save from untrusted data: keeps only known ids and sane numbers. Never throws.
 * Every species in `team` counts as emerged: old saves (no curiosity data) get minute 0.
 */
export function restoreCuriosity(raw: unknown, team: Id[]): Curiosity {
  const c = freshCuriosity()
  try {
    const r = isObject(raw) ? raw : {}
    if (isObject(r.emerged))
      for (const [id, t] of Object.entries(r.emerged)) if (has(SPECIES, id) && minute(t)) c.emerged[id] = t
    if (isObject(r.signs))
      for (const [id, t] of Object.entries(r.signs)) if (has(SPECIES, id) && minute(t)) c.signs[id] = t
    if (isObject(r.signPlaces))
      for (const [id, p] of Object.entries(r.signPlaces))
        if (has(SPECIES, id) && c.signs[id] !== undefined && has(PLACES, p)) (c.signPlaces ??= {})[id] = p
    if (isObject(r.ready))
      for (const [id, t] of Object.entries(r.ready))
        if (has(SPECIES, id) && minute(t)) (c.ready ??= {})[id] = t
    if (isObject(r.wonders))
      for (const [id, times] of Object.entries(r.wonders)) {
        if (!has(WONDERS, id)) continue
        // The first sighting is kept for good, then the newest ones.
        const all = list(times).filter(minute)
        const kept = all.length > MAX_WONDER_MINUTES ? [all[0], ...all.slice(-(MAX_WONDER_MINUTES - 1))] : all
        if (kept.length) c.wonders[id] = kept
      }
    if (typeof r.explored === 'string' && r.explored.length === EXPLORED_LENGTH && BASE64.test(r.explored))
      c.explored = r.explored
    c.places = unique(list(r.places).filter((id): id is PlaceId => has(PLACES, id)))
    c.wonderings = unique(
      list(r.wonderings).filter((id): id is InvestigationId | PatternId => has(INVESTIGATIONS, id) || has(PATTERNS, id)),
    )
    // Who asked, and about what. The specimen's id is only checked for its shape: the book looks it up when it needs it.
    if (isObject(r.asked))
      for (const [key, v] of Object.entries(r.asked)) {
        const id = c.wonderings.find((w) => w === key)
        if (!id || !isObject(v) || !has(SPECIES, v.who) || !minute(v.t)) continue
        if (typeof v.at !== 'string' || !SPECIMEN_ID.test(v.at)) continue
        ;(c.asked ??= {})[id] = { who: v.who, at: v.at, t: v.t }
      }
  } catch {
    return restoreTeamOnly(freshCuriosity(), team)
  }
  return restoreTeamOnly(c, team)
}

function restoreTeamOnly(c: Curiosity, team: Id[]): Curiosity {
  if (Array.isArray(team))
    for (const id of team) if (has(SPECIES, id) && c.emerged[id] === undefined) c.emerged[id] = 0
  return c
}
