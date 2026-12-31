/**
 * Kin moments (Edukin / Edumon v2): the contract between the rules in src/field (pure, tested in node) and the view
 * (browser). Design records: docs/field-battles.md (the core) and docs/kin-moments.md (what the moments are).
 *
 * Layers, from the core outward:
 *   surfaces + reactions (surfaces.ts)  the land and the weather doing real physics
 *   traits, minds, dodging (traits.ts, mind.ts)  kin that act on their own
 *   noticing puzzles (notice.ts)  the learning heart
 *   GOAL (goals.ts)  what the moment is for: calm a wild kin, keep a grass fire off the orchard, keep a flood off the
 *   beds, save seedlings on a frost night. Minds pick plans toward `Objective`s that the goal hands out, so a new
 *   moment (a crossing, a contest) is a new goal, not a new engine.
 *
 * Everything here is plain JSON so a moment can live in `Game.moment` and be saved and restored.
 * World units: 1 unit = 0.5 m (see living/types METRES_PER_UNIT). Screen up is north, x is east.
 */
import type { Id } from '../game'
import type { Element, Point, SourceKind, Surroundings } from '../clash/types'

export type { Point, Element, SourceKind, Surroundings }
export type Sky = Surroundings['sky']

export const CELL = 16
export const COLS = 24
export const ROWS = 24
/** Fixed internal step in seconds. `step` slices any dt into these. */
export const TICK = 0.05
export const MAX_OUT = 3

export type Temper = 'bold' | 'steady' | 'curious'
export const TEMPERS: Temper[] = ['bold', 'steady', 'curious']
export type ItemId = 'flint' | 'wire' | 'feather' | 'waxLeaf' | 'lens' | 'scarf'
export const ITEMS: ItemId[] = ['flint', 'wire', 'feather', 'waxLeaf', 'lens', 'scarf']

/** What lies on a cell. 'water' is open water (river, pond) and never changes. */
/** 'flood' is river water out of its bed, 'bank' is heaped earth. */
export type Ground = 'bare' | 'water' | 'flood' | 'puddle' | 'wet' | 'mud' | 'leaves' | 'grass' | 'fire' | 'ash' | 'frost' | 'ice' | 'rocks' | 'vines' | 'bank'
export const GROUNDS: Ground[] = ['bare', 'water', 'flood', 'puddle', 'wet', 'mud', 'leaves', 'grass', 'fire', 'ash', 'frost', 'ice', 'rocks', 'vines', 'bank']
/** A gas layer over the ground. */
export type Air = 'none' | 'steam' | 'mist'
export const AIRS: Air[] = ['none', 'steam', 'mist']
export type Soil = 'grass' | 'dirt' | 'sand' | 'rock' | 'snow'
export const SOILS: Soil[] = ['grass', 'dirt', 'sand', 'rock', 'snow']

/** Grid of COLS x ROWS cells of CELL units, index = row * COLS + col. Parallel arrays keep the save small. */
export interface Grid {
  /** World position of the top-left corner of cell 0. */
  origin: Point
  ground: Ground[]
  /** Seconds left (fire, vines, frost thaw, ash) or elapsed (puddle freezing). */
  timer: number[]
  /** Seconds of electric charge left on water, puddles and wet ground. */
  charge: number[]
  air: Air[]
  airT: number[]
  soil: Soil[]
  /** Unit vector downhill and the rise over run, from the real land. */
  downX: number[]
  downY: number[]
  slope: number[]
}

export type PlanKind = 'idle' | 'attack' | 'big' | 'signature' | 'move' | 'guard' | 'rest' | 'come' | 'dash' | 'focus' | 'work'
export interface Plan {
  kind: PlanKind
  /** Move index 0..3 for attack plans. */
  move?: number
  to?: Point
  /** Unit key (guard) or cell index (work). */
  who?: string
  cell?: number
  /** Dash: the land move to do on arrival. */
  land?: { move: number; at: Point; why?: string }
  /** Game time the plan stops being valid. */
  until: number
}

export interface Unit {
  /** Kin id for allies; 'wild' for the wild kin in a calm moment. */
  key: string
  side: 'ally' | 'wild'
  species: Id
  level: number
  evolved: boolean
  /** How many of the four moves it knows. */
  moves: number
  pos: Point
  vel: Point
  hp: number
  maxHp: number
  stamina: number
  maxStamina: number
  plan: Plan
  /** Seconds until the next think (about one). */
  thinkIn: number
  /** Seconds left before each of the four moves can be used again. */
  cd: number[]
  temper: Temper
  held: ItemId | null
  /** Id of the wind-up it is casting, or null. */
  casting: number | null
  /** Damage it can still absorb. */
  shield: number
  /** Seconds it cannot act (stung). */
  stun: number
  downed: boolean
}

/** A move being prepared: visible to the player and to the dodge roll. */
export interface Windup {
  id: number
  by: string
  move: number
  name: string
  element: Element
  /** What it does to the land when it lands. */
  effect: Effect
  from: Point
  /** Where it lands. */
  to: Point
  /** Unit key it is aimed at, or null for a place. */
  at: string | null
  total: number
  left: number
  damage: number
  radius: number
  /** How much farther than usual it reaches, when the child worked it out. */
  wide?: number
  /** From `boostFor` where the caster stood. */
  source: Point | null
  sourceKind: SourceKind
  boosted: boolean
  /** Dodge roll done at the reaction time. */
  rolled: boolean
  dodged: string[]
}

/** A move's footprint on the land, kept briefly so two companions meeting in one reaction make a Together move. */
export interface Mark {
  at: Point
  element: Element
  by: string
  t: number
}

export interface Roll {
  pos: Point
  dir: Point
  life: number
  hit: string[]
  by: string
}

/** What a moment's land and kin can do to help. Tags used by goals to say what they want. */
export type Effect = 'ignite' | 'drench' | 'mist' | 'flood' | 'zap' | 'roll' | 'vines' | 'gust' | 'warm' | 'bank' | 'cover' | 'shade' | 'soothe' | 'none'

/** What a wild kin is in trouble from. */
export type Need = 'hot' | 'coldwet' | 'fog' | 'mud' | 'fright'
export interface Area {
  name: string
  at: Point
  r: number
  /** Cells of the area that have burned or flooded so far. */
  hits: number[]
  /** Cells that could burn when the event began (fire only). */
  fuel: number
}
export interface Seedling {
  at: Point
  /** Degrees C at the seedling. */
  temp: number
  /** Seconds of covering left. */
  cover: number
  /** Seconds of freezing spray left (freezing water gives off heat). */
  spray: number
  /** A rock warmed by the day is close and gives its heat back. */
  rock: boolean
  /** Seconds spent too cold; at HURT_LIMIT the seedling is lost. */
  hurt: number
  lost: boolean
  /** The kin leave this one until the child comes near it (or sends a kin to it). */
  wait?: boolean
}

/**
 * What the moment is for. Plain data; behaviour lives in goals.ts. A goal hands out objectives, runs its own
 * dynamics (the flood rises, the frost bites, the wild kin panics) and says when the moment is over and what was
 * saved. `limit` is the longest it can last, in seconds.
 */
export type Goal =
  | { kind: 'calm'; need: Need; calm: number; wild: string; met: number; limit: number }
  | { kind: 'fire'; areas: Area[]; limit: number; /** Seconds with no flame left so far. */ out?: number }
  | { kind: 'flood'; areas: Area[]; rise: number; limit: number }
  | { kind: 'frost'; seedlings: Seedling[]; limit: number }

/** Something a goal wants done at a place, by any kin who has a move with one of the wanted effects. */
export interface Objective {
  id: string
  at: Point
  wants: Effect[]
  /** Higher first. */
  urgency: number
}

export type PlanLabel = PlanKind

/** Things the view animates, in order. Positions are world units. */
export type FieldEvent =
  | { kind: 'plan'; who: string; plan: PlanKind; to?: Point }
  | { kind: 'windup'; id: number; by: string; name: string; element: Element; from: Point; to: Point; time: number; at: string | null; sourceKind: SourceKind }
  | { kind: 'dodge'; who: string; success: boolean; from: Point; to: Point }
  | {
      kind: 'move'
      by: string
      name: string
      element: Element
      from: Point
      to: Point
      source: Point | null
      sourceKind: SourceKind
      boosted: boolean
      damage: number
    }
  /** A sting (a spark, a rock, an ember, fire underfoot). `by` is a unit key, 'world' or 'ground'. */
  | { kind: 'hit'; target: string; amount: number; by: string }
  | { kind: 'heal'; who: string; amount: number }
  | { kind: 'surface'; cell: number; at: Point; from: Ground | Air; to: Ground | Air; layer: 'ground' | 'air' | 'charge' }
  /** A reaction happened. `why` is one true sentence for a 9-year-old. `firstTime` is true when the book gains it. */
  | { kind: 'reaction'; id: string; name: string; why: string; at: Point; firstTime: boolean }
  | { kind: 'combo'; id: string; name: string; why: string; actors: string[]; from: Point[]; to: Point; damage: number; found: boolean }
  | { kind: 'guard'; by: string; for: string }
  /** Calm of the wild kin changed. `why` is set when a need was met (one true sentence). */
  | { kind: 'calm'; calm: number; delta: number; why?: string }
  /** A frost-night seedling changed. */
  | { kind: 'seedling'; index: number; temp: number; lost: boolean; why?: string }
  | { kind: 'faint'; who: string }
  /** The child sent a kin to a place. `ok` is false when there is no safe way to do anything there. */
  | { kind: 'sent'; who: string; to: Point; ok: boolean }
  | { kind: 'end'; result: 'won' | 'lost'; score: number }

/** A command from the player. The next command after a `pick` goes to the picked ones only. */
export type Command =
  | { kind: 'pick'; ids: Id[] }
  | { kind: 'come'; to: Point }
  /** The picked kin go to a place and do what helps there. */
  | { kind: 'send'; to: Point }
  | { kind: 'bold' }
  | { kind: 'focus' }

/** What the player has noticed so far, per concept. Saved on the game. */
export interface Noticing {
  /** Right answers per concept; harder questions come with more. */
  right: Record<string, number>
  /** Concept and kind of the last puzzle, so none repeats back to back. */
  last?: string
}

export type FeatureKind = 'puddle' | 'river' | 'leaves' | 'sunRock' | 'iron' | 'fog' | 'slope' | 'frost' | 'plants'
export interface Feature {
  kind: FeatureKind
  at: Point
  /** Plain words, e.g. "the puddle". */
  label: string
}
export type PuzzleKind = 'who' | 'what' | 'which' | 'find'
export interface PuzzleStep {
  prompt: string
  options: { id: string; text: string; icon?: string }[]
  /** Wrong option id -> a true line that points back at what was on screen (shown before the real reason). */
  counters?: Record<string, string>
}
/** A noticing puzzle that is open (see notice.ts). Answers and reasons are kept with it so `answer` needs no other state. */
export interface Puzzle {
  id: string
  kind: PuzzleKind
  /** Key into `Noticing.right`. */
  concept: string
  feature: Feature
  step: number
  steps: PuzzleStep[]
  /** Correct option id and the one true sentence for each step. */
  right: string[]
  reasons: string[]
  /** Kin that does the dash on a right answer: who, move slot and the place. */
  dash: { who: string; move: number } | null
}

export interface Moment {
  v: 1
  goal: Goal
  /** Where the player stood; kin gather here on `come`. */
  player: Point
  time: number
  /** Time carried between calls to `step`, less than TICK. */
  acc: number
  /** mulberry32 state. */
  rng: number
  /** Game minute and weather seed of the fight, for reading the real valley. */
  t0: number
  seed: number
  centre: Point
  /** The sky over the fight (a copy of the real one; tests may change it). */
  sky: Sky
  units: Unit[]
  grid: Grid
  windups: Windup[]
  marks: Mark[]
  rolls: Roll[]
  /** Companions the next command goes to; empty = all. */
  picked: Id[]
  /** Seconds the team has been gathering for a focus move, or null. */
  focus: number | null
  nextId: number
  /** Reactions and Together moves already in the player's books at the start, and found in this fight. */
  known: { reactions: string[]; combos: string[] }
  found: { reactions: string[]; combos: string[] }
  noticing: Noticing
  /** The open noticing puzzle, or null. The view slows the moment while it is open. */
  puzzle: Puzzle | null
  /** Seconds before the next puzzle may open (a wrong answer costs only this). */
  noticeWait: number
  /** Occasional cooldown for a reaction to be told again, by id. */
  told: Record<string, number>
  events: FieldEvent[]
  over: 'won' | 'lost' | null
  /** 0..1 of what was saved (the calm reached, the share of the orchard unburnt, beds dry, seedlings alive). */
  score: number
  /** A wild kin of the place that came to help, when nobody on the team knew a move for this event. Not on the team. */
  guest?: Id
}

export interface MomentResult {
  won: boolean
  /** What was saved, 0..1. */
  score: number
  time: number
  hp: Partial<Record<Id, number>>
  fainted: Id[]
  reactions: string[]
  combos: string[]
  noticing: Noticing
  /** A wild kin that was calmed, for the Kin book. */
  calmed: Id | null
}

/** Team setup, saved on the game. */
export interface Party {
  out: Id[]
  temper: Partial<Record<Id, Temper>>
  held: Partial<Record<Id, ItemId>>
}
