// How warmth and water behave, for a hand and a hug. Rules only: no drawing, no clock of their own, no map, no save.
//
// This is not the valley's own heat (src/physics/heat.ts). That runs over the whole land in real units and in the
// valley's time. These bodies are single things that are touched, and what happens to them happens in seconds. A stone
// of the valley that is to be hugged starts with the temperature the valley has there.
//
// Two things are never made from nothing here. Warmth is counted in "pots": one pot warms one unit of `mass`
// by one degree. Water is counted in cups. Every rule below moves pots or cups from one place to another, and
// the tests add them up before and after.
//
// What is true to life: warmth runs only from the warmer thing to the cooler, faster the bigger the gap
// (Newton's law of cooling); dark surfaces take in more sunlight than pale ones; water takes a great deal of
// warmth with it when it evaporates, and evaporates faster the warmer it is; air warmed from below rises.
// What is simplified: sizes and speeds are picked so that a thing happens in seconds, not hours, and each body
// has one temperature all through.

export interface Body {
  /** Degrees C. */
  temp: number
  /** Pots of warmth it takes to warm this one degree. A boulder is about 40, a kin 6. */
  mass: number
  /** Share of sunlight it takes in: 0.9 for black basalt, 0.3 for white marble. */
  dark: number
  /** Cups of water lying on it or soaked into it. */
  wet: number
  /** True where trees keep the Sun off it. */
  shaded?: boolean
  /** How much of its skin is open to the air and the Sun: 1 for bare rock, less for anything with a coat. */
  bare?: number
}

/** Pots a cup of water takes to warm one degree: water is slow to warm, about five times slower than rock. */
export const CUP = 8
/** Pots carried off by each cup that evaporates. Real water takes as much to evaporate as to heat it 540 degrees. */
export const LATENT = 240
/** How fast warmth passes between two things that touch, in pots a second for each degree between them. */
export const TOUCH = 0.6
/** How fast a body gives warmth to the air, in pots a second for each degree, for each unit of its surface. */
export const AIRING = 0.025
/** Sunlight on a fully dark, fully lit surface, in the same units: a black rock at noon settles about 36 degrees over the air. */
export const SUN = AIRING * 36

/** A body's surface grows more slowly than its bulk: twice the mass is not twice the skin. */
const skin = (b: Body) => b.mass ** (2 / 3) * (b.bare ?? 1)
/** Wind carries warmth off faster. */
const airing = (w: Weather) => AIRING * (1 + w.wind / 6)

/** The warmth in a body, counted from 0 degrees, including the water on it. */
export const pots = (b: Body) => (b.mass + b.wet * CUP) * b.temp

/**
 * Two bodies touch for `dt` seconds. Warmth runs from the warmer to the cooler and never the other way, and the
 * two end no closer than equal. Returns the pots that moved from a to b (negative if they went from b to a).
 */
export function touch(a: Body, b: Body, dt: number, rate = TOUCH): number {
  const ma = a.mass + a.wet * CUP,
    mb = b.mass + b.wet * CUP,
    gap = a.temp - b.temp,
    // Exactly what Newton's law gives over dt, so a long step cannot overshoot.
    settle = 1 - Math.exp((-rate * dt * (ma + mb)) / (ma * mb)),
    moved = ((gap * ma * mb) / (ma + mb)) * settle
  a.temp -= moved / ma
  b.temp += moved / mb
  return moved
}

export interface Weather {
  /** Air temperature here, degrees C. */
  air: number
  /** Sine of the Sun's height: 0 at the horizon or below, 1 overhead. */
  sun: number
  /** 0 under full cloud to 1 in a clear sky. */
  clear: number
  /** Metres a second. */
  wind: number
}

/** How much of full sunlight reaches a body: shade and cloud leave only the sky's own glow. */
export const sunlight = (b: Body, w: Weather) => w.sun * (b.shaded ? 0.12 : 0.12 + 0.88 * w.clear)

/** The temperature a dry body would settle at if the weather stayed as it is. */
export const settled = (b: Body, w: Weather) => w.air + (SUN * b.dark * sunlight(b, w)) / airing(w)

/** Cups a second that evaporate from a wet body: faster when warm (doubling about every 10 degrees) and in wind. */
export function drying(b: Body, w: Weather): number {
  if (b.wet <= 0) return 0
  return 0.02 * Math.exp((b.temp - 20) / 14) * (1 + w.wind / 4)
}

export interface Aired {
  /** Pots taken in from the Sun, given to the air, and carried off by evaporating water. */
  sun: number
  air: number
  vapour: number
  /** Cups that evaporated. */
  cups: number
}

/** A body sits in the weather for `dt` seconds: the Sun warms it, the air evens it out, and it dries. */
export function weather(b: Body, w: Weather, dt: number): Aired {
  const m = b.mass + b.wet * CUP,
    s = skin(b),
    gain = SUN * b.dark * sunlight(b, w) * s,
    k = airing(w) * s,
    // The temperature it is heading for, and how far it gets there in dt.
    aim = w.air + gain / k,
    before = b.temp
  b.temp = aim + (before - aim) * Math.exp((-k * dt) / m)
  const sun = gain * dt,
    air = sun - (b.temp - before) * m,
    cups = Math.min(b.wet, drying(b, w) * dt),
    // The water that left was at the body's temperature, and took its latent warmth out of what stays.
    vapour = cups * LATENT
  b.wet -= cups
  const left = b.mass + b.wet * CUP
  b.temp -= vapour / left
  return { sun, air, vapour, cups }
}

/**
 * Pours `cups` of water at `temp` degrees onto a body. The water and the body come to one temperature at once
 * (a thin film on a rock does). Returns that temperature.
 */
export function pour(b: Body, cups: number, temp: number): number {
  const before = b.mass + b.wet * CUP
  b.temp = (before * b.temp + cups * CUP * temp) / (before + cups * CUP)
  b.wet += cups
  return b.temp
}

/**
 * How fast the air rises `above` a warm body (units up, straight over it) and `out` from its middle, in units a
 * second. Air warmed from below is lighter than the air round it and floats up; the pull grows with the square
 * root of how much warmer it is. Nothing rises unless the body is clearly warmer than the air.
 */
export function rising(b: Body, air: number, out: number, above: number): number {
  const spare = b.temp - air - 4
  if (spare <= 0 || above < 0) return 0
  const reach = 26 + Math.sqrt(b.mass) * 4,
    top = 420
  if (out >= reach || above >= top) return 0
  return 5.2 * Math.sqrt(spare) * (1 - (out / reach) ** 2) * Math.min(1, (top - above) / 260)
}

/** How lively a kin that takes its warmth from outside is: slow when cold, quick when warm. 0 to 1. */
export const lively = (temp: number) => Math.min(1, Math.max(0, (temp - 9) / 13))

/** Share of sunlight each rock takes in. Dark rocks are warm to the hand on a sunny day; pale ones stay cool. */
export const ROCK_DARK: Record<string, number> = {
  basalt: 0.9,
  magnetite: 0.88,
  slate: 0.8,
  granite: 0.6,
  standingstone: 0.58,
  sandstone: 0.5,
  limestone: 0.4,
  quartz: 0.3,
  marble: 0.28,
}
