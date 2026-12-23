/**
 * What the world tells a body, at the body's own place. Every kin reads the world through this one thing, and nothing
 * in it is made up: each reading comes from the same function the ground, the seeds, the sky and the lens go by. So a
 * child can look at a friend, guess, and go and check.
 *
 * `senseOf` builds it from the live fields and the almanac, once a step for each kin. `calmSense` is a mild spring noon
 * for portraits, with any reading changed that the picture is about.
 *
 * TWO CLOCKS, and one rule. The hours of the valley run on game minutes, bodies on real seconds; one real second is
 * `rate` game minutes (one, as the game goes). Each amount has one of the two for its own:
 *   game minutes   warmth of ground and body, drying, wilting, rain that has fallen (mm of rain and mm an hour, which are
 *                  hours of the game), dew, clouds, Sun, Moon, how the soil dries
 *   real seconds   wind, water that sloshes, whatever swings, sounds and echoes, legs, breath, drinking
 * Never add one to the other as it is. What fills on real seconds and is told in amounts of the game (drinking, told as
 * mm of rain) keeps a store of its own, and is not called rain. For game time in a step use `DT * sense.rate`. If the
 * clock jumps (the child slept), `stepKin` lets each body live through the hours it missed.
 *
 * Heights are METRES above the ground. A body is drawn at 60 units to the metre (BODY), so an ear 30 px up is at 0.5.
 */
import { MINUTES_PER_SECOND, type Season } from '../living/types'
import { airTemperature, dewPoint, rainSince, recentRain, skyAt, soilMoisture } from '../living/almanac'
import { relativeHumidity } from '../play/porch'
import type { Around } from '../physics/bodyheat'
import { chargeOf, stormNear } from '../physics/charge'
import { compassAt, type Compass } from '../physics/compass'
import { forcingAt } from '../physics/heat'
import type { Vec } from '../physics/num'
import type { Heard } from '../physics/sound'
import { bedExcess, bedOf, surfaceC, TOUCH_K, waterK, type Bed } from '../physics/surface'
import type { Fields, GroundKind } from '../physics/types'
import { limpOf } from '../physics/wilt'

const DAY = 1440
const clamp = (v: number, lo = 0, hi = 1): number => (v > lo ? (v < hi ? v : hi) : lo)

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
  /** The wind over the whole valley as the weather has it, m/s. The rocks cool by this one. A body asks `wind` at its place. */
  breeze: number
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
    /**
     * The temperature of bare rock that lies here, C, whatever is under its feet: the same number the lens gives for the
     * rocks. And what it was ten game minutes ago, so that a rock that is carried about can follow it (`stepShell`).
     */
    rockC: number
    rockWas: number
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
    /**
     * How much of the direct Sun reaches the kin, 0 in shade or under cloud to 1: for looks, and for what opens or turns
     * to the light. Shade AND cloud are taken off already.
     */
    lit: number
    /**
     * Sunlight on a face turned straight to the Sun here, W/m^2. Shade AND cloud are taken off already: never multiply it
     * by `lit` or by `cover`, or both count twice. Only the angle of the face is missing, and `sunOn` puts it in.
     */
    beam: number
    /** The same on level ground, W/m^2, ready for use: what the ground and the rocks here get. */
    flat: number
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

export interface SenseWorld {
  fields: Fields
  seed: number
  /** Game minutes. */
  minute: number
  /** Leave out for the game's own pace. */
  rate?: number
  /** How much of the direct Sun reaches a spot, 0 shade to 1. Left out, every spot lies in the open. */
  sunAt?: (x: number, y: number) => number
  /** How high a spot is and how deep in a hollow, metres, for the temperature of the air. See sense-valley.ts. */
  lies?: (x: number, y: number) => { altitude: number; hollow: number }
}
export interface SenseAt extends Vec {
  /** It stands on something that is not the ground of the map there: a bridge or a step, or the top of a rock. */
  on?: 'plank' | 'rock'
  /** What it hears there (`heardAt` in src/physics/sound.ts). */
  sounds?: readonly Heard[]
}

const VALLEY = { altitude: 0 }
const QUIET: readonly Heard[] = Object.freeze([])
/** The Sun this high gives its whole daylight to the picture, degrees. */
const DAY_FULL = 6

/**
 * Dew on cold things in the open. After sunrise it is the world's own rule (`dewy` in src/world.ts): dew if the air came
 * within 1.5 C of its dew point at sunrise, gone 2.5 hours later. Before sunrise the same dew is still settling, over
 * the last four hours of the night.
 */
export function dewAt(minute: number, seed: number): number {
  const m = Math.floor(minute),
    sky = skyAt(m, seed),
    since = sky.hour - sky.sunrise
  if (since <= -4 || since >= 2.5) return 0
  const rise = sky.day * DAY + Math.round(sky.sunrise * 60)
  if (airTemperature(rise, seed, { altitude: 0 }) - dewPoint(rise, seed) >= 1.5) return 0
  return since > 0 ? 1 - since / 2.5 : 1 + since / 4
}

/** The readings that are the same all over the valley, for the last whole minute asked for. */
function valleyWide(m: number, seed: number) {
  const sky = skyAt(m, seed)
  return {
    m,
    seed,
    sky,
    rainLately: recentRain(m, seed),
    rainDay: rainSince(m, seed, 24),
    rainWeek: rainSince(m, seed, 168),
    soil: soilMoisture(m, seed),
    dew: dewAt(m, seed),
    storm: stormNear(m, seed),
    breeze: forcingAt(m, seed).wind,
    // Bare rock over the air, now and ten minutes ago, and how much colder the air was then, K.
    rock: bedExcess('rock', m, seed),
    rockWas: bedExcess('rock', m - 10, seed),
    cooler: airTemperature(m - 10, seed, VALLEY) - airTemperature(m, seed, VALLEY),
    // The light the ground gets, and the same before a low Sun spreads it out.
    flat: forcingAt(m, seed).sun,
    beam: sky.sunny ? forcingAt(m, seed).sun / Math.max(0.07, Math.sin((sky.sun.elevation * Math.PI) / 180)) : 0,
  }
}
let last: ReturnType<typeof valleyWide> | undefined

export function senseOf(w: SenseWorld, at: SenseAt): KinSense {
  const { fields, seed } = w,
    { x, y, on } = at,
    m = Math.floor(w.minute),
    v = last && last.m === m && last.seed === seed ? last : (last = valleyWide(m, seed)),
    { sky, storm } = v,
    lies = w.lies?.(x, y),
    airC = airTemperature(m, seed, { altitude: lies?.altitude ?? 0, hollow: lies?.hollow ?? 0 }),
    dewPointC = Math.min(airC, dewPoint(m, seed, lies?.altitude ?? 0)),
    humidity = relativeHumidity(airC, dewPointC),
    g = fields.ground(x, y),
    bed: Bed = on === 'rock' ? 'rock' : on === 'plank' ? 'soil' : bedOf(g.kind),
    depth = on ? 0 : fields.depth(x, y),
    flow = (!on && fields.current(x, y)) || { x: 0, y: 0 },
    el = sky.sun.elevation,
    // What a crown lets through. Without the Sun there is no shade to tell of.
    open = sky.sunny && w.sunAt ? clamp(w.sunAt(x, y)) : 1,
    reach = sky.sunny ? open : 0
  return {
    t: fields.t,
    minute: w.minute,
    rate: w.rate ?? MINUTES_PER_SECOND,
    dayOfYear: sky.dayOfYear,
    season: sky.season,
    hour: sky.hour,
    wind: (z, dx = 0, dy = 0) => fields.wind(x + dx, y + dy, z),
    rise: (z, dx = 0, dy = 0) => fields.rise(x + dx, y + dy, z),
    airC,
    dewPointC,
    humidity,
    rain: sky.weather.rain,
    rainLately: v.rainLately,
    rainDay: v.rainDay,
    rainWeek: v.rainWeek,
    dew: v.dew,
    breeze: v.breeze,
    cover: sky.weather.cover,
    ground: {
      kind: on === 'rock' ? 'rock' : on === 'plank' ? 'path' : g.kind,
      bed,
      surfaceC: surfaceC(bed, m, seed, airC, open),
      touchK: TOUCH_K[bed],
      rockC: airC + (open === 1 ? v.rock : bedExcess('rock', m, seed, open)),
      rockWas: airC + v.cooler + (open === 1 ? v.rockWas : bedExcess('rock', m - 10, seed, open)),
      wet: g.wet,
      slope: on ? { x: 0, y: 0 } : g.slope,
      grip: g.grip,
      soil: v.soil,
    },
    water: { depth, tempC: surfaceC('water', m, seed), flow },
    sun: {
      bearing: sky.sun.azimuth,
      height: el,
      day: clamp(el / DAY_FULL),
      lit: reach * (1 - sky.weather.cover),
      beam: reach * v.beam,
      // As in surface.ts: 0.18 of the light comes from the sky all round and reaches the shade too; under cloud all of it does.
      flat: v.flat * (1 - (1 - open) * (1 - 0.18) * (1 - clamp(sky.weather.cover))),
    },
    moon: {
      phase: sky.moon.phase,
      lit: sky.moon.lit,
      side: sky.moon.phase < 0.5 ? 1 : -1,
      bearing: sky.moon.azimuth,
      height: sky.moon.elevation,
    },
    compass: compassAt(x, y),
    charge: chargeOf(humidity, storm),
    storm,
    sounds: at.sounds ?? QUIET,
  }
}

/** What is round a body, for `stepHeat`. `z`: how high the middle of it is, metres. `own`: how fast it runs, m/s. */
export function aroundOf(s: KinSense, z = 0.25, own: Vec = { x: 0, y: 0 }): Around {
  const w = s.wind(z)
  return {
    airC: s.airC,
    dewPointC: s.dewPointC,
    wind: Math.hypot(w.x - own.x, w.y - own.y),
    groundC: s.ground.surfaceC,
    groundK: s.ground.touchK,
    waterC: s.water.tempC,
    waterK: waterK(Math.hypot(s.water.flow.x, s.water.flow.y)),
    sun: s.sun.beam,
    sky: 60 - 40 * clamp(s.cover),
    rain: s.rain,
  }
}

/**
 * The sunlight on a face of the body here, W/m^2: cloud, shade and the slant of the face are in it once each. The way the
 * face looks is given on the map (`east`, `south`) and `up`, of length 1. Nothing comes to a face turned from the Sun.
 */
export function sunOn(s: KinSense, east: number, south: number, up: number): number {
  const a = (s.sun.bearing * Math.PI) / 180,
    h = (s.sun.height * Math.PI) / 180
  if (h <= 0) return 0
  return s.sun.beam * Math.max(0, east * Math.sin(a) * Math.cos(h) - south * Math.cos(a) * Math.cos(h) + up * Math.sin(h))
}

/** How limp a soft leaf hangs here if it stays like this, 0 to 1. Move toward it with `limpStep` (src/physics/wilt.ts). */
export const limpHere = (s: KinSense): number => limpOf(s.ground.soil, s.airC, s.dewPointC, s.sun.lit)

/** Any of it changed, also a single reading inside `ground`, `water`, `sun` or `moon`. */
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
    breeze: 2.6,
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
      kind: 'grass', bed: 'grass', surfaceC: 22, touchK: TOUCH_K.grass, rockC: 31, rockWas: 31, wet: 0, slope: { x: 0, y: 0 }, grip: 1, soil: 0.35,
    },
    water: { depth: 0, tempC: 11.5, flow: { x: 0, y: 0 } },
    sun: { bearing: 180, height: 56, day: 1, lit: 0.8, beam: 860, flat: 713 },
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
