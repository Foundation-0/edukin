/**
 * Battles in the valley itself (Edumon v2). This file is the contract between the rules (engine.ts, surroundings.ts,
 * boosts.ts, combos.ts: pure, tested in node) and the view (view.ts, fx.ts, world.ts: browser only).
 * Design record: docs/game-design.md, "Battles in the valley".
 */
import type { Id } from '../game'
import type { PlaceId, Point } from '../curiosity/types'

export type { Point }
export type Element = 'leaf' | 'fire' | 'water' | 'spark' | 'earth' | 'sky'

/** What lies around one spot in the valley at one minute, read only from the real world data. */
export interface Surroundings {
  at: Point
  /** Metres above the meadow floor. */
  altitude: number
  place: PlaceId
  water: {
    /** The nearest open water point within reach (river, pond, pool, mill race or sea), or null. */
    near: Point | null
    distance: number
    kind: 'river' | 'pond' | 'pool' | 'race' | 'sea' | null
    /** How full the river runs today, 1 = usual. */
    riverFactor: number
  }
  plants: {
    /** The nearest tree, shrub, flower or moss within reach, or null. Animations draw leaves from here. */
    near: Point | null
    count: number
    trees: number
    flowers: number
    /** Flowers and shrubs in bloom today. */
    inFlower: number
    /** Leaves are on the ground: autumn, or under deciduous trees in winter. */
    leafFall: boolean
  }
  ground: {
    kind: 'grass' | 'dirt' | 'sand' | 'rock' | 'snow'
    /** Rise over run of the land under the spot. */
    slope: number
    /** Unit vector pointing downhill (0,0 on flat ground). */
    downhill: Point
    rocks: number
    nearRock: Point | null
  }
  sky: {
    sunny: boolean
    sunElevation: number
    /** Degrees clockwise from north. */
    sunAzimuth: number
    cover: number
    /** Millimetres per hour. */
    rain: number
    thunder: boolean
    fog: boolean
    windSpeed: number
    windFrom: number
    night: boolean
    moonUp: boolean
    moonLit: number
    moonAzimuth: number
    /** Air temperature at the spot, degrees C. */
    air: number
    /** Air temperature minus dew point. Small means mist forms easily. */
    dewGap: number
  }
  /** The nearest iron within reach (the mill's wheel and gears, a lodestone), or null. */
  metal: Point | null
  /** Inside the echo cave. */
  echo: boolean
}

export type SourceKind =
  | 'river'
  | 'rain'
  | 'plants'
  | 'flowers'
  | 'leaves'
  | 'sun'
  | 'rock'
  | 'slope'
  | 'sand'
  | 'wind'
  | 'storm'
  | 'moon'
  | 'stars'
  | 'metal'
  | 'cold'
  | 'mist'
  | 'cave'
  | 'none'

/** How the place around a companion changes one move. */
export interface Boost {
  /** Place factor alone (the sky factor from curiosity/conditions is applied separately). 1 = no change. */
  factor: number
  element: Element
  /** Where the power comes from, in world units, for the animation. Null when nothing nearby feeds the move. */
  source: Point | null
  sourceKind: SourceKind
  /** One true sentence a 9-year-old reads, e.g. "The river is right here, so there is a whole river to throw." */
  why: string
  /** Two or three words for the move button, e.g. "River here", "Sunny rock". Empty when the factor is 1. */
  label: string
}

export type ComboEffect = 'dazzle' | 'heal' | 'shield' | 'push' | 'none'

export interface ComboDef {
  id: string
  name: string
  /** Two or three elements, sorted. A team matches when its chosen companions' elements equal this multiset. */
  members: Element[]
  /** Null when the place and sky allow the combo right now, else a short true hint about what it still needs. */
  needs: (s: Surroundings) => string | null
  /** Damage multiplier over the sum of the members' best moves. */
  power: number
  effect: ComboEffect
  why: string
  /** Shown on the silhouette in the Together book before it is found. */
  hint: string
}

/** The ring on the ground while a battle is on. Lives in `Battle.field`. */
export interface FieldState {
  centre: Point
  radius: number
  /** Companions in the ring, at most three, in order. */
  out: Id[]
  at: Partial<Record<Id, Point>>
  foeAt: Point
  /** 0..METER_FULL. */
  meter: number
  /** The step for this turn has been used. */
  stepped: boolean
  /** Turns the wild one must skip (dazzle). */
  dazed: number
  /** Damage blocked from the next hit (shield). */
  shield: number
}

export const METER_FULL = 2
export const RING_RADIUS = 120
export const MAX_OUT = 3
/** A boost at or above this fills the Together meter and makes the button glow. */
export const BOOSTED = 1.15

export type Action =
  | { kind: 'step'; actor: Id; to: Point }
  | { kind: 'move'; actor: Id; index: number }
  | { kind: 'together'; actors: Id[] }

export type Who = Id | 'foe'

/** Things the view animates, in order. Positions are world units. */
export type FxEvent =
  | { kind: 'walk'; who: Who; from: Point; to: Point }
  | {
      kind: 'move'
      by: Who
      name: string
      element: Element
      from: Point
      to: Point
      source: Point | null
      sourceKind: SourceKind
      boosted: boolean
      damage: number
    }
  | { kind: 'combo'; id: string; actors: Id[]; from: Point[]; to: Point; damage: number; found: boolean }
  | { kind: 'hit'; target: Who; amount: number; blocked: number; missed?: boolean }
  | { kind: 'heal'; who: Id; amount: number }
  | { kind: 'dazzle'; who: Who }
  | { kind: 'faint'; who: Who }
  | { kind: 'end'; result: 'won' | 'rested' }

export interface Outcome {
  /** Plain words for the log line under the buttons. */
  log: string
  events: FxEvent[]
  /** A combo found for the first time, for the discovery card. */
  discovered?: ComboDef
}
