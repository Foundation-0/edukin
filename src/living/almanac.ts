// The living world's clock and weather. Pure functions of game minutes and a save seed:
// ask twice, get the same answer. No DOM, no randomness at call time.
//
// Simplifications, collected for docs/science.md:
// - Clock time is local solar time, so the Sun is due south at 12:00 (no equation of time).
// - Sunrise and sunset use the geometric horizon (no refraction, no disc radius).
// - The Sun's declination steps once a day (integer day of year); the Moon's runs on the
//   continuous date so it does not jump at midnight.
// - The Moon is treated as moving on the ecliptic (its real orbit is tilted about 5 degrees).
// - Day 80 is the March equinox. Counting from 1 January as day 0 that is 22 March; the real
//   equinox falls on the 20th or 21st. The solstices (day 171, 21 June and day 354, 21 December) match.
// - Weather comes from a smooth pressure curve; one location, no fronts, one-hour rain buckets.
//   Each bucket samples the rain rate at four points in its hour, so a 48 or 72 hour total can differ
//   from minute-by-minute addition of the displayed rate by a few millimetres. Every consumer (soil,
//   river, dew point, fog, patterns) reads the same buckets, so comparisons stay fair.
// - Rain rate wobbles from hour to hour by a hash of the seed. Thunderstorms are single bursts inside a
//   low-pressure spell, latched on gate-held minutes toward 20 to 60 minutes, more often in the warm
//   afternoon. A spell shorter than the burst can still cut it short.
// - Precipitation is snow when the air where you stand is at or below 1 C. Rain and snow share one rate,
//   in millimetres of water an hour (melted snow).
// - The day's coldest moment is sunrise and its warmest is 15:00: two half cosines joined at those times.
// - Leaves open and fall over weeks, on a day of the year per species shifted a few days for each tree.
// - Soil and river respond to recent rain with simple decay, not a catchment model.
import {
  DAY,
  LATITUDE,
  YEAR_DAYS,
  type Bearing,
  type CloudGenus,
  type Minutes,
  type MoonName,
  type Season,
  type Shadow,
  type Sky,
  type SkyState,
  type Weather,
} from './types'

const RAD = Math.PI / 180
const TAU = 2 * Math.PI
const TILT = 23.44
const SYNODIC = 29.530588
const NEW_MOON_DAY = 5.0
const SIN_LAT = Math.sin(LATITUDE * RAD)
const COS_LAT = Math.cos(LATITUDE * RAD)
const TAN_LAT = Math.tan(LATITUDE * RAD)
const MAX_PRESSURE_RAIN = 1005
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const mod = (a: number, n: number) => ((a % n) + n) % n
const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
/** The nearest of the eight compass points to a bearing in degrees clockwise from north. */
export const compassName = (azimuth: number) => POINTS[Math.round(mod(azimuth, 360) / 45) % 8]
const round1 = (x: number) => Math.round(x * 10) / 10

// ---------- Calendar ----------

const MONTHS = [
  ['January', 31],
  ['February', 28],
  ['March', 31],
  ['April', 30],
  ['May', 31],
  ['June', 30],
  ['July', 31],
  ['August', 31],
  ['September', 30],
  ['October', 31],
  ['November', 30],
  ['December', 31],
] as const

export function seasonOf(dayOfYear: number): Season {
  const d = mod(Math.floor(dayOfYear), YEAR_DAYS)
  if (d >= 59 && d <= 150) return 'spring'
  if (d >= 151 && d <= 242) return 'summer'
  if (d >= 243 && d <= 333) return 'autumn'
  return 'winter'
}

export function clockText(t: Minutes): string {
  const m = Math.floor(mod(t, DAY))
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export function dateText(t: Minutes): string {
  const day = Math.floor(t / DAY)
  let d = mod(day, YEAR_DAYS)
  const year = Math.floor(day / YEAR_DAYS) + 1
  for (const [name, len] of MONTHS) {
    if (d < len) return `${d + 1} ${name}, year ${year}`
    d -= len
  }
  return `31 December, year ${year}`
}

// ---------- Sun and Moon ----------

export function declination(dayOfYear: number): number {
  return TILT * Math.sin((TAU * (dayOfYear - 80)) / YEAR_DAYS)
}

/** Elevation and azimuth (degrees, azimuth clockwise from north) for a hour angle and declination. */
function bearingOf(hourAngle: number, dec: number): Bearing {
  const H = hourAngle * RAD
  const dr = dec * RAD
  const sinEl = SIN_LAT * Math.sin(dr) + COS_LAT * Math.cos(dr) * Math.cos(H)
  const elevation = Math.asin(clamp(sinEl, -1, 1)) / RAD
  const azimuth = mod(
    180 + Math.atan2(Math.sin(H), Math.cos(H) * SIN_LAT - Math.tan(dr) * COS_LAT) / RAD,
    360,
  )
  return { elevation, azimuth }
}

/** Clock hours of sunrise and sunset on a day (integer day of year). */
function dayTimes(dayOfYear: number): { sunrise: number; sunset: number } {
  const c = clamp(-TAN_LAT * Math.tan(declination(dayOfYear) * RAD), -1, 1)
  const h0 = Math.acos(c) / RAD
  return { sunrise: 12 - h0 / 15, sunset: 12 + h0 / 15 }
}

const moonPhase = (t: Minutes) => mod((t / DAY - NEW_MOON_DAY) / SYNODIC, 1)

function moonName(phase: number): MoonName {
  const near = (x: number) =>
    Math.min(Math.abs(phase - x), Math.abs(phase - x - 1), Math.abs(phase - x + 1)) <= 0.02
  if (near(0)) return 'New Moon'
  if (near(0.25)) return 'First quarter'
  if (near(0.5)) return 'Full Moon'
  if (near(0.75)) return 'Last quarter'
  if (phase < 0.25) return 'Waxing crescent'
  if (phase < 0.5) return 'Waxing gibbous'
  if (phase < 0.75) return 'Waning gibbous'
  return 'Waning crescent'
}

/** Moon's hour angle in degrees: the Sun's, minus 360 degrees for each full phase cycle. */
function moonHourAngle(t: Minutes, phase: number): number {
  const hour = mod(t, DAY) / 60
  return 15 * (hour - 12) - 360 * phase
}

function moonBearing(t: Minutes, phase: number): Bearing {
  const d = mod(t / DAY, YEAR_DAYS)
  const dec = TILT * Math.sin((TAU * (d - 80)) / YEAR_DAYS + TAU * phase)
  return bearingOf(moonHourAngle(t, phase), dec)
}

/** Metres. Two highs a lunar day; spring tides at new and full Moon fall out of the sum. */
export function tideHeight(t: Minutes): number {
  const hour = mod(t, DAY) / 60
  const hs = 15 * (hour - 12) * RAD
  const hm = moonHourAngle(t, moonPhase(t)) * RAD
  return 2.0 + 0.9 * Math.cos(2 * hm - 0.5) + 0.3 * Math.cos(2 * hs - 0.5)
}

// ---------- Pressure and weather ----------

interface Phases {
  a: number
  b: number
  c: number
}
const phaseCache = new Map<number, Phases>()

/** mulberry32 step, so the checker can reproduce the phases. */
function unit(seed: number, k: number): number {
  let a = (seed + Math.imul(k, 0x9e3779b1)) >>> 0
  a = (a + 0x6d2b79f5) >>> 0
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function pressurePhases(seed: number): Phases {
  let p = phaseCache.get(seed)
  if (!p) {
    p = { a: TAU * unit(seed, 1), b: TAU * unit(seed, 2), c: TAU * unit(seed, 3) }
    if (phaseCache.size > 64) phaseCache.clear()
    phaseCache.set(seed, p)
  }
  return p
}

/** Sea-level pressure in hPa: three slow waves, so a fall always comes before a rain. */
export function pressureAt(t: Minutes, seed: number): number {
  const { a, b, c } = pressurePhases(seed)
  const days = t / DAY
  return (
    1013 +
    9 * Math.sin((TAU * days) / 5.3 + a) +
    6 * Math.sin((TAU * days) / 2.9 + b) +
    2 * Math.sin((TAU * days) / 11 + c)
  )
}

/** hPa per hour over the last three hours. */
function tendency(t: Minutes, seed: number): number {
  return (pressureAt(t, seed) - pressureAt(t - 180, seed)) / 3
}

const seasonalMean = (d: number) => 10 + 9 * Math.sin((TAU * (d - 110)) / YEAR_DAYS)

/**
 * Air at sea level before rain, Sun or altitude adjust it. It is warmest at 15:00 and coldest at sunrise,
 * so it never warms in the dark: it cools from 15:00 until sunrise, then warms until 15:00.
 */
function airSea(t: Minutes, cover: number): number {
  const day = mod(Math.floor(t / DAY), YEAR_DAYS)
  const hour = mod(t, DAY) / 60
  const rise = dayTimes(day).sunrise
  let x: number
  if (hour >= 15) x = (hour - 15) / (24 + dayTimes(mod(day + 1, YEAR_DAYS)).sunrise - 15)
  else if (hour < rise) x = (hour + 9) / (rise + 9)
  else x = 1 - (hour - rise) / (15 - rise)
  // x runs 0 (15:00) to 1 (sunrise) while cooling, and 1 back to 0 while warming.
  return seasonalMean(day) + 6 * (1 - 0.6 * cover) * Math.cos(Math.PI * x)
}

interface Raw {
  p: number
  tend: number
  state: SkyState
  cloud: CloudGenus
  cover: number
  rain: number
  windSpeed: number
  windFrom: number
}

/**
 * The raw burst window hashed into one hour: it starts inside that hour and runs 20 to 60 minutes,
 * crossing the hour line if it must. Bursts favour the afternoon. Most windows fall outside any low
 * spell and do nothing; `stormGate` decides which ones count.
 */
function burstWindow(hour: number, seed: number): { start: number; length: number } | null {
  const clock = mod(hour, 24)
  const chance = 0.05 + 0.25 * Math.exp(-(((clock - 16) / 3) ** 2))
  if (unit(seed, hour * 4 + 12) >= chance) return null
  const length = 20 + 40 * unit(seed, hour * 4 + 13)
  const start = hour * 60 + (60 - length) * unit(seed, hour * 4 + 14)
  return { start, length }
}

/**
 * The storm gate at minute `t` before bursts: rain pressure, warm air. `raw` uses it to latch a burst,
 * and the burst walk below uses it to count gate-held minutes without recursing through `raw`.
 */
function stormGate(t: Minutes, seed: number): boolean {
  return pressureAt(t, seed) < 1001 && airSea(t, 1) > 12
}

/**
 * Is minute `t` inside a thunderstorm burst spell? One spell per low stretch: walk back over
 * gate-held minutes from `t` to the stretch's first held minute, then find the earliest burst
 * window that opened at or before that minute. That window heads the spell, which then runs for
 * its full 20 to 60 gate-held minutes. Later windows inside the same stretch are part of the same
 * spell, so a gate blink cannot mint a second short spell, and the spell still ends when its
 * held minutes run out or the low stretch ends.
 */
function inStormSpell(t: Minutes, seed: number): boolean {
  if (!stormGate(t, seed)) return false
  // First held minute of the stretch reaching `t` (held minutes joined across short closed gaps
  // of up to two minutes, which are gate blinks, not spell ends).
  let start = t
  let gap = 0
  for (let m = t - 1; m >= t - 4000; m--) {
    if (stormGate(m, seed)) {
      start = m
      gap = 0
    } else if (++gap > 2) break
  }
  // The heading window: the earliest window that opened at or before `start`. Its held minutes are
  // counted from `start`, the first minute of this stretch, so a window that opened during an
  // earlier stretch cannot spend out early here. A window opening after `start` heads nothing new
  // in this stretch.
  for (let hour = Math.floor(start / 60); hour >= Math.floor(start / 60) - 6; hour--) {
    const win = burstWindow(hour, seed)
    if (!win) continue
    const open = Math.ceil(win.start)
    if (open > start) continue
    let spent = 0
    for (let m = start; m <= t; m++) if (stormGate(m, seed)) spent++
    if (spent >= 1 && spent <= win.length) return true
    // The heading window already spent this stretch: no later window heads a spell here.
    if (spent > win.length) return false
  }
  return false
}

function raw(t: Minutes, seed: number): Raw {
  const p = pressureAt(t, seed)
  const tend = tendency(t, seed)
  let state: SkyState
  let cloud: CloudGenus
  let cover: number
  if (p > 1018) {
    state = 'clear'
    cloud = tend < -0.25 ? 'cirrus' : 'none'
    cover = cloud === 'cirrus' ? 0.15 : 0
  } else if (p >= 1011) {
    state = 'fair'
    cloud = 'cumulus'
    cover = 0.2 + (0.3 * (1018 - p)) / 7
  } else if (p >= MAX_PRESSURE_RAIN) {
    state = 'overcast'
    cloud = 'stratus'
    cover = 0.75 + (0.15 * (1011 - p)) / 6
  } else {
    state = 'rain'
    cloud = 'nimbostratus'
    cover = 1
  }
  // A storm needs warm air to feed it. The air is judged before the cooling effect of the rain.
  if (state === 'rain' && stormGate(t, seed)) {
    state = 'storm'
    cloud = 'cumulonimbus'
  }
  // A thunderstorm is a short burst inside the low-pressure spell, not the whole spell. The spell is
  // latched on gate-held minutes, so a blink of the pressure gate cannot end it under 20 minutes.
  if (state === 'storm' && !inStormSpell(t, seed)) {
    state = 'rain'
    cloud = 'nimbostratus'
  }
  let rain = 0
  if (state === 'storm') rain = 5 + 7 * clamp((1001 - p) / 6, 0, 1)
  else if (state === 'rain') {
    const hour = Math.floor(t / 60)
    const depth = clamp((1005 - p) / 10, 0, 1)
    rain = clamp((0.3 + 0.8 * depth) * (0.6 + 0.8 * unit(seed, hour * 4 + 11)), 0.3, 1.5)
  }
  // Wind grows with how fast the pressure is changing. Storms are never calm.
  let windSpeed = 1 + 11 * clamp(Math.abs(tend) / 1.0, 0, 1)
  if (state === 'storm') windSpeed = Math.max(windSpeed, 8)
  const { a, b } = pressurePhases(seed)
  const days = t / DAY
  const windFrom = mod(
    225 + 70 * Math.sin((TAU * days) / 5.3 + a + 0.8) + 25 * Math.sin((TAU * days) / 2.9 + b),
    360,
  )
  return { p, tend, state, cloud, cover, rain, windSpeed, windFrom }
}

// Hourly rain buckets: millimetres fallen in whole hour h, sampled every 15 minutes.
const buckets = new Map<number, Map<number, number>>()
function bucket(seed: number, h: number): number {
  let m = buckets.get(seed)
  if (!m) {
    if (buckets.size > 16) buckets.clear()
    m = new Map()
    buckets.set(seed, m)
  }
  let v = m.get(h)
  if (v === undefined) {
    v = 0
    for (let i = 0; i < 4; i++) v += raw(h * 60 + 7.5 + 15 * i, seed).rain * 0.25
    if (m.size > 30000) m.clear()
    m.set(h, v)
  }
  return v
}

/** Sum of bucket rain over [t - hours, t], each hour weighted by `weight(ageHours)`. */
function windowSum(t: Minutes, seed: number, hours: number, weight: (age: number) => number): number {
  const e = t / 60
  const s = e - hours
  let sum = 0
  for (let h = Math.floor(s); h <= Math.floor(e); h++) {
    const overlap = Math.min(h + 1, e) - Math.max(h, s)
    if (overlap <= 0) continue
    const rain = bucket(seed, h)
    if (rain > 0) sum += rain * overlap * weight(e - (h + 0.5))
  }
  return sum
}

const memo = new Map<string, number>()
function memoised(key: string, f: () => number): number {
  let v = memo.get(key)
  if (v === undefined) {
    if (memo.size > 4000) memo.clear()
    v = f()
    memo.set(key, v)
  }
  return v
}

/** Millimetres fallen in the last `hours` hours. */
export function rainSince(t: Minutes, seed: number, hours: number): number {
  return memoised(`r|${seed}|${hours}|${t}`, () => windSumRound(windowSum(t, seed, hours, () => 1)))
}
const windSumRound = (x: number) => Math.round(x * 100) / 100

/** 0 to 1. Rises with the last 72 hours of rain (older rain counts less) and drains by itself. */
export function soilMoisture(t: Minutes, seed: number): number {
  return memoised(`s|${seed}|${t}`, () => {
    const wet = windowSum(t, seed, 72, (age) => Math.exp(-age / 30))
    return 0.1 + (0.9 * wet) / (wet + 8)
  })
}

/**
 * Millimetres of rain in the last 48 hours, each hour weighted by how long ago it fell (an 18 hour decay), so
 * last night's rain counts for more than rain from two days ago. This is the total that drives the river.
 */
export function recentRain(t: Minutes, seed: number): number {
  return memoised(`rr|${seed}|${t}`, () => windSumRound(windowSum(t, seed, 48, (age) => Math.exp(-age / 18))))
}

/** 1 in normal flow, up to 1.8 after heavy rain. Follows the last 48 hours of rain, recent rain counting most. */
export function riverFactor(t: Minutes, seed: number): number {
  return memoised(`f|${seed}|${t}`, () => {
    const wet = windowSum(t, seed, 48, (age) => Math.exp(-age / 18))
    return 1 + 0.8 * (1 - Math.exp(-wet / 12))
  })
}

/** Dew point at sea level in degrees C. It can never be above the air temperature. */
function dewRaw(t: Minutes, seed: number): number {
  const day = mod(Math.floor(t / DAY), YEAR_DAYS)
  return seasonalMean(day) - 7.5 + 6 * soilMoisture(t, seed)
}

/**
 * Cloud cover and rain change the air temperature, but the air does not answer in one minute: a front
 * cools or warms it over about half an hour. This is the average of the last 30 minutes (every second
 * minute) of cover, and of the share of them with rain, so two readings a minute apart differ by a
 * small step rather than the whole 1.9 C of a sudden change.
 */
const easedCache = new Map<string, { cover: number; wet: number; storm: number }>()
function easedWeather(t: Minutes, seed: number): { cover: number; wet: number; storm: number } {
  const key = `${seed}|${t}`
  let v = easedCache.get(key)
  if (!v) {
    let c = 0,
      w = 0,
      st = 0
    const N = 15
    for (let k = 0; k < N; k++) {
      const r = raw(t - 2 * k, seed)
      c += r.cover
      if (r.state === 'rain' || r.state === 'storm') w++
      if (r.state === 'storm') st++
    }
    v = { cover: c / N, wet: w / N, storm: st / N }
    if (easedCache.size > 4000) easedCache.clear()
    easedCache.set(key, v)
  }
  return v
}

export function weatherAt(t: Minutes, seed: number): Weather {
  const r = raw(t, seed)
  const day = mod(Math.floor(t / DAY), YEAR_DAYS)
  const hour = mod(t, DAY) / 60
  const { sunrise } = dayTimes(day)
  // Fog: around dawn, in calm air under a clear or fair sky, after rain, once the air has cooled
  // to within 1 C of its dew point.
  let fog = false
  if (
    (r.state === 'clear' || r.state === 'fair') &&
    round1(r.windSpeed) < 3 &&
    hour >= sunrise - 1 &&
    hour <= sunrise + 1.5 &&
    rainSince(t, seed, 48) >= 1
  ) {
    fog = airSea(t, easedWeather(t, seed).cover) <= dewRaw(t, seed) + 1
  }
  return {
    state: r.state,
    cloud: r.cloud,
    cover: r.cover,
    windFrom: r.windFrom,
    windSpeed: round1(r.windSpeed),
    rain: round1(r.rain),
    pressure: round1(r.p),
    fog,
    thunder: r.state === 'storm',
  }
}

const DEW_LAPSE = 0.0019 // degrees C per metre: dew point falls about 1.9 C per km

/** Dew point in degrees C at a height above the meadow. It is never above the air temperature there. */
export function dewPoint(t: Minutes, seed: number, altitude = 0): number {
  const air = airTemperature(t, seed, { altitude })
  // Moist air cools more slowly with height than the air around it does, so the dew point falls about
  // 1.9 C per km and the gap to the air temperature at height stays close to the gap at sea level.
  const dry = dewRaw(t, seed) - DEW_LAPSE * altitude
  // Falling rain saturates the air, so the dew point sits just under the air temperature. The change
  // from dry to saturated is eased over the same minutes as the cooling, so the dew point does not jump,
  // in the first rainy minute too.
  const wet = easedWeather(t, seed).wet
  const dew = (1 - wet) * Math.min(dry, air) + wet * (air - 0.3)
  // The cap binds above the cloud base: air at height is saturated whenever the sea level spread
  // (air minus dew point) is under 0.3 * 4.6 = 1.38 C at 300 m, because the spread shrinks 4.6 C per km.
  return Math.min(round1(dew), air)
}

// ---------- Sky ----------

const skyCache = new Map<number, Map<number, Sky>>()

const smooth = (x: number) => x * x * (3 - 2 * x)

function buildSky(t: Minutes, seed: number): Sky {
  const day = Math.floor(t / DAY)
  const dayOfYear = mod(day, YEAR_DAYS)
  const hour = mod(t, DAY) / 60
  const sun = bearingOf(15 * (hour - 12), declination(dayOfYear))
  const { sunrise, sunset } = dayTimes(dayOfYear)
  const phase = moonPhase(t)
  const mb = moonBearing(t, phase)
  const weather = weatherAt(t, seed)
  const daylight = sun.elevation > 0
  const sunny = sun.elevation >= 4 && (weather.state === 'clear' || weather.state === 'fair') && !weather.fog
  const lit = (1 - Math.cos(TAU * phase)) / 2
  const night = 0.18 + 0.12 * lit * clamp(mb.elevation / 15, 0, 1)
  // The light multiplier follows the eased cover (the half hour mean), not the instant state, so the
  // picture does not step by a fifth when the sky crosses from fair to overcast in one minute.
  const eased = easedWeather(t, seed)
  // The light follows the eased storm and wet shares, not the instant state, so a burst starting or
  // ending does not step the light in one minute. Storm share is part of wet, so the blend is:
  // storm minutes at 0.55, other wet minutes at the rain level, dry minutes at the cover level.
  const stormShare = eased.storm
  const rainShare = Math.max(0, eased.wet - eased.storm)
  const dryShare = Math.max(0, 1 - eased.wet)
  const mult = stormShare * 0.55 + rainShare * 0.7 + dryShare * (1 - 0.45 * eased.cover)
  const light = night + (mult - night) * smooth(clamp((sun.elevation + 6) / 12, 0, 1))
  return {
    t,
    day,
    dayOfYear,
    year: Math.floor(day / YEAR_DAYS) + 1,
    hour,
    season: seasonOf(dayOfYear),
    sun,
    sunrise,
    sunset,
    daylight,
    sunny,
    moon: { ...mb, phase, lit, name: moonName(phase) },
    weather,
    light,
  }
}

/** The whole sky at one moment. Whole minutes are cached per seed because the renderer asks every frame. */
export function skyAt(t: Minutes, seed: number): Sky {
  if (!Number.isInteger(t)) return buildSky(t, seed)
  let m = skyCache.get(seed)
  if (!m) {
    if (skyCache.size > 8) skyCache.clear()
    m = new Map()
    skyCache.set(seed, m)
  }
  let s = m.get(t)
  if (!s) {
    if (m.size > 3000) m.clear()
    s = buildSky(t, seed)
    m.set(t, s)
  }
  return s
}

// ---------- Temperatures ----------

/**
 * Cold-air pooling. On a clear, calm night, air that loses heat to the sky turns dense and drains downhill, so
 * hollows and valley floors end up colder than open ground. `hollow` is how many metres the spot lies below the
 * ground around it. The cooling is 0.6 C per metre of hollow, at most 3.5 C, strongest while the Sun is below the
 * horizon and fading to nothing by the time the Sun is 10 degrees up. Cloud (cover 0.35 or more) or wind of 3 m/s
 * or more stirs the air and stops it. Simplification: real pools reach 4 C or more on some nights (the COLPEX
 * study of the Clun valley, UK, found valleys at least 1 C colder than the hilltops on 45 percent of nights and
 * more than 4 C colder on 12 percent), and the game keeps to a safe middle.
 * Source: https://eprints.whiterose.ac.uk/id/eprint/130494/ and
 * https://www.metoffice.gov.uk/blog/2026/why-frost-can-still-occur-in-late-spring
 */
export function coldPool(sky: Sky, hollow: number): number {
  if (hollow <= 0 || sky.weather.cover >= 0.35 || sky.weather.windSpeed >= 3) return 0
  if (sky.weather.state === 'rain' || sky.weather.state === 'storm') return 0
  const strength = clamp((10 - sky.sun.elevation) / 10, 0, 1)
  return Math.min(3.5, 0.6 * hollow) * strength
}

/** Degrees C, one decimal. Altitude cools it at the standard lapse rate; a thermometer left in the Sun reads high. */
export function airTemperature(
  t: Minutes,
  seed: number,
  where: { altitude: number; inSun?: boolean; hollow?: number },
): number {
  const sky = skyAt(t, seed)
  const e = easedWeather(t, seed)
  let v = airSea(t, e.cover) - 0.0065 * where.altitude - 1.5 * e.wet - coldPool(sky, where.hollow ?? 0)
  // The Sun's share follows the eased cover and sin(elevation), which is 0 at the horizon, so it never jumps.
  if (where.inSun && sky.sun.elevation > 0) v += 6 * Math.sin(sky.sun.elevation * RAD) * (1 - e.cover)
  return round1(v)
}

/** Is snow falling? True when precipitation falls and the air at that height is at or below 1 C. */
export function snowing(t: Minutes, seed: number, altitude = 0): boolean {
  return skyAt(t, seed).weather.rain > 0 && airTemperature(t, seed, { altitude }) <= 1
}

/** A river follows the seasons slowly: about two weeks behind the air, and with a small afternoon swing. */
export function waterTemperature(t: Minutes, seed: number): number {
  const day = mod(Math.floor(t / DAY), YEAR_DAYS)
  const hour = mod(t, DAY) / 60
  const cover = easedWeather(t, seed).cover
  const v =
    10 +
    7 * Math.sin((TAU * (day - 125)) / YEAR_DAYS) +
    0.8 * (1 - 0.5 * cover) * Math.cos((TAU * (hour - 17)) / 24)
  return round1(v)
}

// ---------- Shadows ----------

export function shadowOf(height: number, sky: Sky): Shadow | null {
  if (!sky.sunny) return null
  return {
    length: height / Math.tan(sky.sun.elevation * RAD),
    bearing: mod(sky.sun.azimuth + 180, 360),
  }
}

// ---------- Events ----------

export type SkyEvent =
  | 'sunrise'
  | 'noon'
  | 'sunset'
  | 'midnight'
  | 'dusk'
  | 'full-moon'
  | 'full-moonrise'
  | 'new-moon'
  | 'rain'
  | 'dry-day'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'

const SEASON_START: Record<string, number> = { spring: 59, summer: 151, autumn: 243, winter: 334 }
const raining = (m: number, seed: number) => pressureAt(m, seed) < MAX_PRESSURE_RAIN

/** First whole minute strictly after `t`, rounded up from the event itself (an event on a whole minute lands on it), among `candidates(day)` over the coming days. */
function firstAfter(t: Minutes, at: (day: number) => number, down = false): Minutes {
  const d0 = Math.floor(t / DAY)
  for (let d = d0 - 1; d < d0 + 800; d++) {
    const m = down ? Math.floor(at(d) + 1e-9) : Math.ceil(at(d) - 1e-9)
    if (m > t) return m
  }
  return t + DAY
}

const moonUp = (m: number) => moonBearing(m, moonPhase(m)).elevation
const sunUp = (m: number) =>
  bearingOf(15 * (mod(m, DAY) / 60 - 12), declination(mod(Math.floor(m / DAY), YEAR_DAYS))).elevation

/**
 * The evening the full Moon rises, for the full instant `full`: the moonrise nearest it, then on to the
 * first minute the Moon is up and the Sun is 4 degrees down, so the sky is dark.
 */
function fullMoonEvening(full: number): Minutes {
  let rise = full
  let best = Infinity
  for (let m = full - 750; m <= full + 750; m++) {
    if (moonUp(m - 1) < 0 && moonUp(m) >= 0 && Math.abs(m - full) < best) {
      best = Math.abs(m - full)
      rise = m
    }
  }
  let m = rise
  while (m < rise + 480 && (sunUp(m) > -4 || moonUp(m) < 2)) m++
  if (m >= rise + 480) {
    // No dark, up minute near this moonrise (about once in 1,200 lunations). Fall back to the next
    // moonrise and look again there, instead of returning a bright-sky minute.
    for (let q = rise + 1; q < rise + 2000; q++) {
      if (moonUp(q - 1) < 0 && moonUp(q) >= 0) {
        m = q
        while (m < q + 480 && (sunUp(m) > -4 || moonUp(m) < 2)) m++
        break
      }
    }
  }
  return m
}

/** The next time the event happens, strictly after `t`, in whole minutes. */
export function nextTime(t: Minutes, seed: number, event: SkyEvent): Minutes {
  switch (event) {
    case 'sunrise':
      return firstAfter(t, (d) => d * DAY + dayTimes(mod(d, YEAR_DAYS)).sunrise * 60)
    case 'sunset':
      // Rounded down, so the minute still has the Sun on the horizon or just above it (sunrise rounds up).
      return firstAfter(t, (d) => d * DAY + dayTimes(mod(d, YEAR_DAYS)).sunset * 60, true)
    case 'dusk':
      // 30 minutes before sunset, rounded down: the Sun is still up and inside the 40 minute sighting window.
      return firstAfter(t, (d) => Math.floor(d * DAY + dayTimes(mod(d, YEAR_DAYS)).sunset * 60) - 30)
    case 'noon':
      return firstAfter(t, (d) => d * DAY + 720)
    case 'midnight':
      return firstAfter(t, (d) => d * DAY)
    case 'full-moon':
    case 'new-moon': {
      const half = event === 'full-moon' ? 0.5 : 0
      let k = Math.floor((t / DAY - NEW_MOON_DAY) / SYNODIC - half) - 1
      for (;;) {
        const m = Math.round(DAY * (NEW_MOON_DAY + SYNODIC * (k + half)))
        if (m > t) return m
        k++
      }
    }
    case 'full-moonrise': {
      let k = Math.floor((t / DAY - NEW_MOON_DAY) / SYNODIC - 0.5) - 1
      for (;;) {
        const m = fullMoonEvening(Math.round(DAY * (NEW_MOON_DAY + SYNODIC * (k + 0.5))))
        if (m > t) return m
        k++
      }
    }
    case 'rain': {
      let m = Math.floor(t) + 1
      // If it is raining now, first wait for the spell to end, then for the next onset.
      let guard = 0
      if (raining(Math.floor(t), seed)) {
        while (raining(m, seed) && guard++ < 60 * DAY) m++
      }
      while (!raining(m, seed) && guard++ < 400 * DAY) m++
      return m
    }
    case 'dry-day': {
      // The next sunrise that opens a day with no rain between sunrise and sunset.
      const dry = (d: number) => {
        const { sunrise, sunset } = dayTimes(mod(d, YEAR_DAYS))
        for (let m = Math.round(d * DAY + sunrise * 60); m <= d * DAY + sunset * 60; m += 10)
          if (raining(m, seed)) return false
        return true
      }
      const d0 = Math.floor(t / DAY)
      for (let d = d0; d < d0 + 400; d++) {
        const m = Math.round(d * DAY + dayTimes(mod(d, YEAR_DAYS)).sunrise * 60)
        if (m > t && dry(d)) return m
      }
      return t + DAY
    }
    default: {
      const start = SEASON_START[event]
      const d0 = Math.floor(t / DAY)
      for (let d = d0; d < d0 + YEAR_DAYS + 2; d++)
        if (mod(d, YEAR_DAYS) === start && d * DAY > t) return d * DAY
      return t + DAY
    }
  }
}

// ---------- Leaves ----------

interface LeafDays {
  /** Day of the year (1 January is day 0) the buds start to open on an average tree. */
  bud: number
  /** Day the leaves start to turn colour. */
  colour: number
  /** The fewest leaves it ever has, 0 for a tree that goes fully bare. */
  least?: number
}
// Estimates from the ranges Woodland Trust Nature's Calendar reports for Britain: oak, birch and the others
// open between late March and early May and colour between late September and late October. They are not
// measured for this valley.
const LEAF_DAYS: Record<string, LeafDays> = {
  oak: { bud: 108, colour: 285 },
  beech: { bud: 105, colour: 290 }, // not measured; Nature's Calendar puts beech leaf-burst in mid April and colour in late October
  willow: { bud: 88, colour: 292 },
  birch: { bud: 95, colour: 272 },
  alder: { bud: 105, colour: 295 },
  apple: { bud: 102, colour: 282 },
  hazel: { bud: 85, colour: 283 },
  dogrose: { bud: 88, colour: 288 },
  bilberry: { bud: 108, colour: 276 },
  bramble: { bud: 80, colour: 300, least: 0.3 },
}
const UNFOLD_DAYS = 21
const TURN_DAYS = 21
const FALL_AFTER = 15
const FALL_DAYS = 30

export interface LeafState {
  /** 0 bare to 1 full crown. */
  leaf: number
  /** 0 green to 1 all the leaves that remain have turned. */
  colour: number
}

/**
 * How leafy a tree or shrub is on a day of the year. Each species has its own dates, and `key` (any number
 * that stays the same for one tree, such as its seed) moves them by about four days either way, so the valley
 * greens up and turns over several weeks. Evergreens and plants without leaves of their own are always 1, 0.
 */
export function leafState(taxon: string, dayOfYear: number, key = 0): LeafState {
  const days = LEAF_DAYS[taxon]
  if (!days) return { leaf: 1, colour: 0 }
  const d = mod(dayOfYear, YEAR_DAYS)
  // The per-tree shift is at most 4.2 days either way (the colour shift scales with it).
  const shift = (unit(key | 0, 701) - 0.5) * 8.4
  const bud = days.bud + shift
  const colourDays = days.colour + shift
  const least = days.least ?? 0
  const opening = smooth(clamp((d - bud) / UNFOLD_DAYS, 0, 1))
  const falling = smooth(clamp((d - colourDays - FALL_AFTER) / FALL_DAYS, 0, 1))
  // Tint runs on a year circle: it rises after the colour day, holds at 1 through winter while the
  // leaves that remain are turned, drops back to green as the next buds open, and stays 0 through the
  // growing season. Without the circle a bramble's colour snapped from 1 on day 364 to 0 on day 0.
  const sinceColour = mod(d - colourDays, YEAR_DAYS)
  const sinceBud = mod(d - bud, YEAR_DAYS)
  const tint =
    sinceColour < sinceBud
      ? smooth(clamp(sinceColour / TURN_DAYS, 0, 1))
      : 1 - smooth(clamp(sinceBud / TURN_DAYS, 0, 1))
  const leaf = least + (1 - least) * opening * (1 - falling)
  return { leaf: Math.round(leaf * 100) / 100, colour: Math.round(tint * 100) / 100 }
}

/** The leaf fraction alone: 0 bare, 1 full crown. The art draws its crown from this. */
export const leafFraction = (taxon: string, dayOfYear: number, key = 0) =>
  leafState(taxon, dayOfYear, key).leaf

/** Is the tree in full enough leaf to make sugar in the Sun? At least half a crown. */
export const inLeaf = (taxon: string, dayOfYear: number, key = 0) =>
  leafState(taxon, dayOfYear, key).leaf >= 0.5

// ---------- Thunder ----------

/**
 * The next lightning flash during a thunderstorm, and how long its thunder takes to arrive. Null when no storm
 * is raging at `t` or no flash comes before the burst ends. In a storm, each whole minute has a 30 percent chance
 * of a flash. A flash is 1 to 8.5 km away in half-kilometre steps, fixed by the seed and the minute, and the gap
 * from flash to bang is `seconds = km x 3`. Sound travels about 343 m/s, so a kilometre takes 2.9 s, and the
 * game rounds that to 3 s a kilometre, the rule of thumb the children learn.
 * Source: https://www.weather.gov/safety/lightning-science-thunder
 */
export function thunderAt(t: Minutes, seed: number): { flash: Minutes; seconds: number } | null {
  const start = Math.ceil(t)
  for (let m = start; m < start + 40; m++) {
    if (weatherAt(m, seed).state !== 'storm') return null
    if (unit(seed, m * 5 + 20001) < 0.3) {
      const km = 1 + 0.5 * Math.floor(unit(seed, m * 5 + 20002) * 15.999)
      return { flash: m, seconds: km * 3 }
    }
  }
  return null
}
