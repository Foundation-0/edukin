// Contract for the Curious Valley phase (capability id `curiosity`).
// Owners code against these names; change them only through the lead.
import type { Id } from '../game'
import type { Minutes, TaxonId, InvestigationId, PatternId } from '../living/types'

/** How far a species has come out of hiding for this player. */
export type Stage = 'hidden' | 'stirring' | 'ready' | 'emerged'

export type WonderId =
  | 'rainbow'
  | 'river-mist'
  | 'dew-webs'
  | 'hoar-frost'
  | 'meteor-shower'
  | 'moon-halo'
  | 'fairy-ring'
  | 'frogspawn'
  | 'dawn-chorus'
  | 'glow-worms'
  | 'swallows'
  | 'bluebells'
  | 'mayfly-swarm'

/** Named places on the wider map (shown in the field book map and the HUD). */
export type PlaceId =
  | 'sunleaf-meadow'
  | 'willow-banks'
  | 'amber-orchard'
  | 'crystal-grove'
  | 'starfall-ridge'
  | 'ridge-summit'
  | 'old-wood'
  | 'waterfall'
  | 'echo-cave'
  | 'reed-pond'
  | 'heath'
  | 'old-mill'
  | 'stepping-stones'
  | 'coast-path'

export interface Point {
  x: number
  y: number
}

/** Where something can happen: a spot in the world plus its height above sea level (m). */
export interface Place extends Point {
  altitude: number
}

/** One requirement of an emergence rule, checked against living readings and known taxa. */
export type Need =
  | { kind: 'taxa'; of: 'plant' | 'rock'; count: number; families?: number }
  | { kind: 'readings'; investigation: InvestigationId; count: number; distinctDays?: boolean }
  | { kind: 'any-readings'; investigations: InvestigationId[]; count: number }
  | { kind: 'pair'; label: string; investigations: InvestigationId[] } // e.g. sun vs shade
  | { kind: 'pattern'; any: PatternId[] }

export interface NeedProgress {
  label: string // plain words for the field book, e.g. "Name 3 different plants"
  have: number
  need: number
  done: boolean
}

export interface EmergenceRule {
  id: Id
  /** Learning conditions, all required. */
  needs: Need[]
  /** True when the world allows the reveal at this place and minute. */
  worldReady(t: Minutes, seed: number, at: Place): boolean
  /** Where the creature reveals itself (one or more candidate spots). */
  spots: Place[]
  /** Plain hint shown when the world condition is not met yet. */
  waitHint: string
}

/** Battle modifier from real conditions, always within [0.6, 1.4]. */
export interface MoveFactor {
  factor: number
  why: string // one plain sentence, e.g. "Plants make sugar from light. No light, no sugar."
}

export interface Lore {
  id: Id
  emergeLine: string // story line on the reveal card
  firstWords: string
  helps: string // what it helps the player learn, plain words
  evolveLine: string // story line on the evolution card, only when every pattern it names was really found
  loves: string // what it cannot resist, in a few plain words, for the kin page
  grows: string // the closing line of the evolution card: how it is different now, true however it grew
  sign: string // what the stirring sign looks like, for the field book
  signHint: string // whimsical, true hint shown when the sign is examined
  idle: string // short description of idle behaviour (for art and remarks)
  sound: SoundMotif
  /** Patterns in its domain; finding one (plus three lessons) lets it evolve. */
  evolvePatterns: PatternId[]
}

export interface SoundMotif {
  notes: number[] // Hz
  wave: OscillatorType
  gap: number // seconds between notes
  decay: number // seconds
  noise?: 'rustle' | 'crackle' | 'bubble' // optional filtered noise layer
}

export interface WonderDef {
  id: WonderId
  name: string
  /** 0 when absent, up to 1 at its strongest, at this place and minute. */
  strength(t: Minutes, seed: number, at: Place): number
  /** Where it is drawn. */
  where: 'sky' | PlaceId | 'near-water' | 'grass' | 'trees'
  /** Shown after the first sighting: what it is and why it happened. */
  explain: string
  /** Conditions the child can learn to look for (shown once seen). */
  look: string[]
  /** Taxa or investigations it relates to, for field book links. */
  relates?: (TaxonId | InvestigationId)[]
}

/** The kin that asked a question, the specimen it was looking at (its id) and the minute. */
export interface Asked {
  who: Id
  at: string
  t: Minutes
}

/** Saved per game as `g.curiosity`. All fields optional-safe for old saves. */
export interface Curiosity {
  /** Minute each species emerged (or 0 for species carried over from an old save). */
  emerged: Partial<Record<Id, number>>
  /** Minute the stirring sign was first examined. */
  signs: Partial<Record<Id, number>>
  /** The place where each sign was seen (old saves have none; the book then falls back to the first spot). */
  signPlaces?: Partial<Record<Id, PlaceId>>
  /** Minutes each wonder was seen (newest last, at most 8 kept per wonder). */
  wonders: Partial<Record<WonderId, number[]>>
  /** Explored map cells as a base64 bitset over a 64 x 48 grid of the map. */
  explored: string
  /** Places visited, in order of first visit. */
  places: PlaceId[]
  /** Wonderings (questions) heard, by investigation or pattern id they lead to. */
  wonderings: (InvestigationId | PatternId)[]
  /**
   * Who asked each question, about which specimen, and when, so the book can lead the child back to it. Optional:
   * older saves have only the question.
   */
  asked?: Partial<Record<InvestigationId | PatternId, Asked>>
  /**
   * Minute each species' learning was first all done. Once stamped it stays ready even if old readings are
   * later trimmed from the log. Optional: older saves have none.
   */
  ready?: Partial<Record<Id, number>>
}
