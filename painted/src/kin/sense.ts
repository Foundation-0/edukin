/** What the place tells a body. Only the parts that this small place needs: the types, a calm noon, and how limp a leaf hangs. */
import { limpOf } from '../physics/wilt'
interface Vec { x: number; y: number }
type Season = string
type GroundKind = string
type Bed = 'rock' | 'soil' | 'sand' | 'grass' | 'water'
type Compass = { bearing: number; swing: number; pull: number; metres: number; steps: number }
type Heard = unknown
const DAY = 1440
const MINUTES_PER_SECOND = 1
const TOUCH_K: Record<string, number> = { rock: 25, soil: 14, sand: 12, grass: 6, water: 200 }
const QUIET: readonly Heard[] = []
export interface KinSense {
  /** Sim seconds, and game minutes (with a part of a minute). */
  t: number
  minute: number
  /** Game minutes for each real second: what heat, drying and growing run on. 0 while the clock is held. */
  rate: number
  dayOfYear: number
  season: Season
  /** Hour of the day, 0 to 24. The Sun is highest at 12. */
  hour: number

  /** The wind z metres up, m/s, the way the air goes. (dx, dy): map units from the kin's own feet, the same as drawn px. */
  wind(z: number, dx?: number, dy?: number): Vec
  /** Air rising there, m/s, never below 0. */
  rise(z: number, dx?: number, dy?: number): number
  /** Air temperature in the shade, C, and the temperature at which it would drip, C. */
  airC: number
  dewPointC: number
  /** Relative humidity, percent. */
  humidity: number
  /** Rain now, mm an hour, and mm fallen: weighted to the last day or so (as the river feels it), in 24 hours, in 7 days. */
  rain: number
  rainLately: number
  rainDay: number
  rainWeek: number
  /** Dew on whatever lies in the open, 0 to 1. The same dew that shows on the grass, and the night it settles in. */
  dew: number
  cover: number

  ground: {
    kind: GroundKind
    /** What it is made of, for warmth: rock, soil, sand, grass, water. */
    bed: Bed
    /** Temperature of the surface, C. */
    surfaceC: number
    /** How well heat crosses from it, W per m^2 and degree. */
    touchK: number
    /** Wet from recent rain, 0 to 1. */
    wet: number
    /** Uphill gradient, metres of rise per metre. */
    slope: Vec
    grip: number
    /** Water in the soil that roots can drink, 0 to 1. The same over the whole valley. */
    soil: number
  }
  water: {
    /** How deep it is here, metres. 0 on land, on a bridge and on a stepping stone. */
    depth: number
    /** The temperature of the river, C, also when the kin stands beside it. */
    tempC: number
    /** How the water runs here, m/s. */
    flow: Vec
  }

  sun: {
    /** Degrees clockwise from north, and degrees above the horizon (below 0 at night). */
    bearing: number
    height: number
    /** 0 at night, 1 with the Sun 6 degrees up: for looks. */
    day: number
    /** How much of the direct Sun reaches the kin, 0 in shade or under cloud to 1. */
    lit: number
    /** Sunlight on a face turned straight to the Sun here, W/m^2. */
    beam: number
  }
  moon: {
    /** 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. The almanac's own. */
    phase: number
    /** Lit share, 0 to 1. */
    lit: number
    /** The lit side as it is seen in the sky from here: 1 the right (it grows), -1 the left (it shrinks). */
    side: 1 | -1
    bearing: number
    height: number
  }

  compass: Compass
  /** How strongly wool is charged, 0 to 1: by dry air, or by a thundercloud. */
  charge: number
  /** How near a thunderstorm is in time, 0 none to 1 over us. */
  storm: number
  sounds: readonly Heard[]
}

export const limpHere = (s: KinSense): number => limpOf(s.ground.soil, s.airC, s.dewPointC, s.sun.lit)
export type SensePart = {
  [K in keyof KinSense]?: K extends 'ground' | 'water' | 'sun' | 'moon' | 'compass' ? Partial<KinSense[K]> : KinSense[K]
}

/** A mild noon in the middle of May on the meadow: Sun, a light wind from the west, grass dry, a growing half Moon. */
export function calmSense(over: SensePart = {}): KinSense {
  const base: KinSense = {
    t: 0,
    minute: 135 * DAY + 720,
    rate: MINUTES_PER_SECOND,
    dayOfYear: 135,
    season: 'spring',
    hour: 12,
    wind: () => ({ x: 1.6, y: 0 }),
    rise: () => 0,
    airC: 17,
    dewPointC: 8.5,
    humidity: 57,
    rain: 0,
    rainLately: 2,
    rainDay: 0,
    rainWeek: 17,
    dew: 0,
    cover: 0.2,
    ground: {
      kind: 'grass', bed: 'grass', surfaceC: 22, touchK: TOUCH_K.grass, wet: 0, slope: { x: 0, y: 0 }, grip: 1, soil: 0.35,
    },
    water: { depth: 0, tempC: 11.5, flow: { x: 0, y: 0 } },
    sun: { bearing: 180, height: 56, day: 1, lit: 0.8, beam: 860 },
    moon: { phase: 0.25, lit: 0.5, side: 1, bearing: 90, height: 0 },
    compass: { bearing: 0, swing: 0, pull: 1, metres: 100, steps: 167 },
    charge: 0.2,
    storm: 0,
    sounds: QUIET,
  }
  return {
    ...base,
    ...over,
    ground: { ...base.ground, ...over.ground },
    water: { ...base.water, ...over.water },
    sun: { ...base.sun, ...over.sun },
    moon: { ...base.moon, ...over.moon },
    compass: { ...base.compass, ...over.compass },
  }
}
