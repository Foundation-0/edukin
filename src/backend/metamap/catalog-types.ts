// MetaMap-native catalog shapes. These mirror the MetaMap v0.4 authored JSON
// (skills, edges, activities) in a compact, typed, zero-IO form. The unified
// graph types live in ../types.ts; catalog.ts maps between the two.

/** The eleven MetaMap lenses, one per authored skill/edge file pair. */
export const METAMAP_LENSES = [
  'cognitive',
  'mathematical',
  'natural',
  'physical',
  'engineering',
  'digital',
  'economic',
  'social',
  'creative',
  'practical-civic',
  'self',
] as const
export type MetaMapLens = (typeof METAMAP_LENSES)[number]

export type DepthClass = 'D20' | 'D40' | 'D70' | 'D100'

/** MetaMap's four evidence channels. Never merged (SPEC section 4). */
export type Channel = 'study' | 'drill' | 'application' | 'consequence'
export const CHANNELS: readonly Channel[] = ['study', 'drill', 'application', 'consequence']

/** Study and drill can be self-reported; application and consequence need provenance. */
export const SELF_REPORTABLE: Readonly<Record<Channel, boolean>> = {
  study: true,
  drill: true,
  application: false,
  consequence: false,
}

/** The eight roots every gate must be reachable from (validate.py ROOTS). */
export const METAMAP_ROOTS = [
  'curiosity',
  'attention',
  'observation',
  'gross_motor',
  'fine_motor_dexterity',
  'emotional_recognition',
  'arithmetic',
  'reading_comprehension',
] as const

export interface RawSenescenceRecord {
  onset_age: number
  annual_ceiling_loss: number
  accelerated_onset_age?: number
  accelerated_annual_ceiling_loss?: number
  recoverable?: boolean
  rust_applies?: boolean
}

export interface RawSkillRecord {
  id: string
  name: string
  lens: MetaMapLens
  /** True for the nine substrate-skills.json nodes (the foundational layer). */
  substrate: boolean
  primary: string
  hidden: string[]
  depth: DepthClass
  max: number
  root: boolean
  spBase: number
  topology: string
  decayClass?: 'C' | 'F' | 'D' | 'M' | null
  halfLife: number | null
  floor: number | null
  senescence: RawSenescenceRecord | null
  ageBand: number[] | null
  risk: string
  /** SP cost per level, bands 1..7. */
  spPerLevel: number[]
  /** min_elapsed_days per band, 0 where unauthored. */
  minElapsed: number[]
  /** Per-band [study, drill, application, consequence] override, or null for defaults. */
  caps: (number[] | null)[] | null
  bandDefs: string[]
}

/** [skill, level] requirement. */
export type Requirement = [string, number]
/** [target, target_level, requires]. */
export type GateTuple = [string, number, Requirement[]]
/** [target, band_index, requires]. */
export type BandGateTuple = [string, number, Requirement[]]
/** [from, to, score 1..10]. `to` is a skill id (targeted) or a label selector (broadcast). */
export type InfluenceTuple = [string, string, number]
/** [from, to, score, mechanism, breakthrough, from_band_min]. */
export type NegativeTuple = [string, string, number, string, string, number]

export interface RawActivityTier {
  tier: number
  name: string
  gate: Requirement[]
  activityGate: [string, number][]
  pool: number
  lag: number
  bandCeiling: number
  failLocked: number
  minElapsed: number
  /** [skill, share percent, sp]. */
  contribution: [string, number, number][]
  instance: string
}

export interface RawActivityRecord {
  id: string
  name: string
  cluster: string
  lens: MetaMapLens
  primary: string
  hidden: string[]
  tierRange: number[]
  risk: string
  ageCap: Record<string, number | null> | null
  tiers: RawActivityTier[]
}

export interface RawCatalogData {
  schemaVersion: string
  /** Default caps per band 1..7 as [study, drill, application, consequence]. */
  defaultCaps: number[][]
  skills: RawSkillRecord[]
  gates: GateTuple[]
  bandGates: BandGateTuple[]
  influence: InfluenceTuple[]
  broadcast: InfluenceTuple[]
  negative: NegativeTuple[]
  activities: RawActivityRecord[]
}
