/**
 * The warmth of a small body, part by part.
 *
 * A body is a handful of parts joined up. Each part holds heat (`holds`, J for each degree). Between two joined parts
 * heat flows from the warmer to the colder, as fast as they differ (Fourier's law). At the skin it is swapped with the
 * ground a part rests on, the water it stands in and the air that blows past (Newton's law of cooling). The Sun warms
 * the side it shines on, the open sky takes some back, and a wet skin is cooled as it dries. A body makes no heat of
 * its own here: every joule in it came in from somewhere, and `flows` says from where. Two bodies that lean on each
 * other swap heat with `lean`: what leaves one enters the other, to the last joule.
 *
 * How it is solved. Every swap is worked out in closed form, one after the other, there and back again (Strang
 * splitting). So a step of any length is stable, heat never runs from cold to warm, and nothing is lost between parts
 * but the rounding of the numbers. One part alone, and a pair alone, come out exact.
 *
 * Time is GAME MINUTES, like the ground's own heat: one real second is one game minute, so a body that takes half an
 * hour to warm does it in half a minute. The numbers of a body describe its outer layer, about what a hand would feel,
 * and not the whole animal, which would take all day.
 */
export interface HeatPart {
  name: string
  /** Heat it holds, J for each degree. 1 kg of an animal holds about 3500. */
  holds: number
  /** Skin that the air reaches, m^2. */
  skin: number
  /** Skin that can press on the ground, m^2. */
  sole: number
  /** Skin that can face the Sun squarely, m^2. */
  bask: number
}
export interface HeatPlan {
  parts: readonly HeatPart[]
  /** What joins them: part, part, and W for each degree between them. */
  joins: readonly (readonly [a: number, b: number, watts: number])[]
}

/** Joules that have come in (or, below zero, gone out), by where from. */
export interface Flows {
  ground: number
  water: number
  sun: number
  sky: number
  air: number
  /** By water drying off (out) or dew settling (in). */
  dew: number
  lean: number
}
export interface HeatBody {
  readonly plan: HeatPlan
  /** Temperature of each part, C. */
  t: Float64Array
  /** Water on the skin of each part, mm. */
  film: Float64Array
  flows: Flows
}

/** What is round the body. `KinSense` has every one of these: see `aroundOf` in src/kin/sense.ts. */
export interface Around {
  airC: number
  dewPointC: number
  /** Wind at the body, m/s. */
  wind: number
  groundC: number
  /** How well heat crosses from that ground, W per m^2 and degree (`TOUCH_K`). */
  groundK: number
  waterC: number
  waterK: number
  /** Sunlight on a face turned straight to the Sun, W/m^2. */
  sun: number
  /** What a face turned to the open sky loses, W/m^2 (60 under a clear sky, 20 under cloud). */
  sky: number
  /** Rain, mm an hour. */
  rain: number
}
/** How the body lies in it, for each part, 0 to 1. Leave out what is all nought. */
export interface Lie {
  /** The share of its sole that presses on the ground. */
  ground?: ArrayLike<number>
  /** The share of its skin that is under water. */
  under?: ArrayLike<number>
  /** The share of its bask that faces the Sun: the cosine, nought in shade. */
  sunny?: ArrayLike<number>
  /** The share of its skin that is not folded away from the air. Left out: all of it. */
  bare?: ArrayLike<number>
}

/** Share of sunlight a coat or hide takes in. */
export const SOAKS_SUN = 0.75
/** The heat it takes to dry off 1 mm of water from 1 m^2, J. */
export const DRYING = 2.45e6
/** The most water a skin holds, mm. More runs off. */
export const FILM_MAX = 0.25
/** A skin with this much on it is wet all over, mm. */
const FILM_WET = 0.03
/** hPa for a degree: how the heat a skin gives the air goes with the water it gives (the psychrometric constant). */
const PSYCHRO = 0.66
/** The longest inner step, seconds of game time, and the most of them in one call. */
const INNER = 20
const INNER_MOST = 4000

/** W per m^2 and degree from skin to air: the same law as for the ground in `heat.ts`. */
export const airK = (wind: number): number => 5.7 + 3.8 * Math.max(0, wind)

/** Vapour pressure over water, hPa (Magnus form of Alduchov and Eskridge 1996, as in src/play/porch.ts). */
const vapour = (c: number): number => 6.1094 * Math.exp((17.625 * c) / (243.04 + c))
/** The slope of that curve between two temperatures, hPa a degree. */
function vapourSlope(a: number, b: number): number {
  if (Math.abs(a - b) > 0.01) return (vapour(a) - vapour(b)) / (a - b)
  return (vapour(a) * 17.625 * 243.04) / (243.04 + a) ** 2
}

const none = (): Flows => ({ ground: 0, water: 0, sun: 0, sky: 0, air: 0, dew: 0, lean: 0 })

/** A body that is `at` degrees all through. */
export const newHeat = (plan: HeatPlan, at: number): HeatBody => ({
  plan,
  t: new Float64Array(plan.parts.length).fill(at),
  film: new Float64Array(plan.parts.length),
  flows: none(),
})

/** The heat in it, J, counted from 0 C. */
export function heatOf(b: HeatBody): number {
  let e = 0
  for (let i = 0; i < b.t.length; i++) e += b.t[i] * b.plan.parts[i].holds
  return e
}
/** Everything that has come in from outside since it was made, J. Always the same as the change of `heatOf`. */
export const heatIn = (b: HeatBody): number => {
  const f = b.flows
  return f.ground + f.water + f.sun + f.sky + f.air + f.dew + f.lean
}

/** Heat that goes from the second to the first in `s` seconds through `watts` a degree, J: the closed form for two. */
function swap(t1: number, c1: number, t2: number, c2: number, watts: number, s: number): number {
  const c = (c1 * c2) / (c1 + c2)
  return c * (t2 - t1) * -Math.expm1((-watts * s) / c)
}

function inside(b: HeatBody, s: number, back: boolean): void {
  const { parts, joins } = b.plan,
    n = joins.length
  for (let q = 0; q < n; q++) {
    const [i, j, watts] = joins[back ? n - 1 - q : q],
      e = swap(b.t[i], parts[i].holds, b.t[j], parts[j].holds, watts, s)
    b.t[i] += e / parts[i].holds
    b.t[j] -= e / parts[j].holds
  }
}

function outside(b: HeatBody, a: Around, lie: Lie, s: number): void {
  const { parts } = b.plan,
    f = b.flows,
    ka = airK(a.wind)
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i],
      under = lie.under?.[i] ?? 0,
      dry = p.skin * (1 - under) * (lie.bare?.[i] ?? 1),
      t0 = b.t[i]
    if (under > 0.5) b.film[i] = FILM_MAX
    else if (a.rain > 0) b.film[i] = Math.min(FILM_MAX, b.film[i] + (a.rain * s) / 3600)
    // Water leaves a wet skin toward the dew point of the air, and settles on any skin that is colder than that.
    const wet = t0 < a.dewPointC ? 1 : Math.min(1, b.film[i] / FILM_WET),
      gGround = p.sole * (lie.ground?.[i] ?? 0) * (1 - under) * a.groundK,
      gWater = p.skin * under * a.waterK,
      gAir = dry * ka,
      gDew = wet > 0 && dry > 0 ? (dry * wet * ka * vapourSlope(t0, a.dewPointC)) / PSYCHRO : 0,
      sun = p.bask * (lie.sunny?.[i] ?? 0) * (1 - under) * a.sun * SOAKS_SUN,
      // About a third of a round body looks up at the sky.
      sky = (-dry / 3) * a.sky,
      g = gGround + gWater + gAir + gDew,
      push = gGround * a.groundC + gWater * a.waterC + gAir * a.airC + gDew * a.dewPointC + sun + sky
    // One part with all it touches is a single decay toward its own balance. `mean` is its mean over the step.
    let mean = t0,
      t1 = t0 + ((sun + sky) * s) / p.holds
    if (g > 0) {
      const rest = push / g,
        x = (g * s) / p.holds,
        fade = -Math.expm1(-x)
      t1 = t0 + (rest - t0) * fade
      mean = rest + ((t0 - rest) * fade) / x
    }
    const drop = gDew * (a.dewPointC - mean) * s
    f.ground += gGround * (a.groundC - mean) * s
    f.water += gWater * (a.waterC - mean) * s
    f.air += gAir * (a.airC - mean) * s
    f.dew += drop
    f.sun += sun * s
    f.sky += sky * s
    b.t[i] = t1
    if (dry > 0) {
      const film = b.film[i] + drop / (DRYING * dry)
      // The last trace of a drying film is gone, and does not linger for ever.
      b.film[i] = drop <= 0 && film < 1e-4 ? 0 : Math.min(FILM_MAX, film)
    }
  }
}

/** Moves the warmth on by some game minutes: `dt` real seconds times the minutes a second. */
export function stepHeat(b: HeatBody, a: Around, lie: Lie, minutes: number): void {
  const all = minutes * 60
  if (!(all > 0)) return
  // A long step is cut up finer than the quickest swap in the body, so that the swaps can answer one another.
  let quick = INNER * 5
  if (all > 1) for (const [i, j, w] of b.plan.joins) quick = Math.min(quick, b.plan.parts[i].holds / w, b.plan.parts[j].holds / w)
  const n = Math.min(INNER_MOST, Math.ceil(all / Math.max(1, quick / 5))),
    s = all / n
  for (let i = 0; i < n; i++) {
    inside(b, s / 2, false)
    outside(b, a, lie, s)
    inside(b, s / 2, true)
  }
}

/**
 * Part `i` of one body leans on part `j` of another for some game minutes, through `watts` a degree (`TOUCH_K` times
 * the m^2 that touch). Returns the joules that went into the first. Call it once for each pair, not once for each body.
 */
export function lean(a: HeatBody, i: number, b: HeatBody, j: number, watts: number, minutes: number): number {
  const ca = a.plan.parts[i].holds,
    cb = b.plan.parts[j].holds,
    e = swap(a.t[i], ca, b.t[j], cb, watts, minutes * 60)
  a.t[i] += e / ca
  b.t[j] -= e / cb
  a.flows.lean += e
  b.flows.lean -= e
  return e
}

/**
 * The face of a rock that somebody leans on: the outer skin of it, and more rock behind that, which slowly brings it
 * back to what it was. Rock holds about 2.2 million J for each cubic metre and degree. `area` is m^2.
 */
export const rockFace = (area: number): HeatPlan => ({
  parts: [
    { name: 'face', holds: area * 0.02 * 2.2e6, skin: area, sole: 0, bask: area },
    { name: 'deep', holds: area * 0.12 * 2.2e6, skin: 0, sole: 0, bask: 0 },
  ],
  joins: [[0, 1, (area * 2.8) / 0.07]],
})
