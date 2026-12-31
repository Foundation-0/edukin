/**
 * How warm the ground is at a spot, and how fast it takes or gives heat to whoever touches it.
 *
 * The temperature is the air at that spot plus the ground's own excess, which `heat.ts` replays from the almanac. That
 * is the same number that makes the air rise over warm rock, so a kin, the lens and a drifting seed cannot disagree.
 * River and pond have the almanac's water temperature. Ground in the shade of a crown is colder by day: say how much of
 * the direct Sun reaches it. Simplification: it is taken to have lain in that same shade for the last hours, and the air
 * that rises (`heat.ts`) does not follow the shade at all.
 *
 * `heat.ts` knows grass, soil and rock. River sand is added here, with the same budget and its own numbers.
 */
import { airTemperature, waterTemperature } from '../living/almanac'
import { excessAt, forcingAt, SURFACES, type Forcing, type SurfaceProps } from './heat'
import type { GroundKind } from './types'

/** What the ground is made of, as far as warmth goes. */
export type Bed = 'grass' | 'soil' | 'sand' | 'rock' | 'water'

/**
 * Damp sand of a river bank. Paler than soil, and slower to warm: about half way between soil and rock (after the
 * thermal admittances in Oke 1987, table 2.1; the numbers themselves are game values).
 */
export const SAND: SurfaceProps = { albedo: 0.35, capacity: 1.0e5, bDry: 0.6, bWet: 0.25, deep: 8 }

/** What a kind of ground is made of. A path is bare soil, wet or dry. A wall is no ground: say what it is if you know. */
export function bedOf(kind: GroundKind): Bed {
  if (kind === 'rock' || kind === 'sand' || kind === 'water') return kind
  return kind === 'path' || kind === 'mud' ? 'soil' : 'grass'
}

const STEP_MIN = 10
const SPAN_MIN = 240
const unit = (v: number): number => (v > 0 ? (v < 1 ? v : 1) : 0)

/** The replay of `heat.ts` for any ground: K above the air at `minute`, `span` minutes after it stood at none. */
export function replayOf(p: SurfaceProps, forcing: (minute: number) => Forcing, minute: number, span = SPAN_MIN): number {
  const end = Math.floor(minute / STEP_MIN) * STEP_MIN
  const dt = STEP_MIN * 60
  let theta = 0
  for (let k = Math.max(0, Math.round(span / STEP_MIN)); k > 0; k--) {
    const f = forcing(end - k * STEP_MIN)
    const loss = (5.7 + 3.8 * Math.max(0, f.wind)) / (p.bDry + (p.bWet - p.bDry) * unit(f.wet)) + p.deep
    const ss = ((1 - p.albedo) * Math.max(0, f.sun) - (60 - 40 * unit(f.cover))) / loss
    theta = ss + (theta - ss) * Math.exp((-dt * loss) / p.capacity)
  }
  return theta
}

/** Of the light on open ground in full Sun this much comes from the sky all round, and reaches the shade as well. */
const SKY_SHARE = 0.18
/** Shade in steps of an eighth, so that few replays are enough for the whole valley. */
const SHADES = 8

const memo = new Map<string, number>()
function replayed(bed: Exclude<Bed, 'water'>, minute: number, seed: number, shade: number): number {
  const bucket = Math.floor(minute / STEP_MIN),
    key = `${bed}|${bucket}|${seed}|${shade}`
  let v = memo.get(key)
  if (v === undefined) {
    // Under cloud all light comes from all round, and a crown keeps less of it away.
    const gets = (f: Forcing) => 1 - (shade / SHADES) * (1 - SKY_SHARE) * (1 - unit(f.cover))
    v = replayOf(
      bed === 'sand' ? SAND : SURFACES[bed],
      (m) => {
        const f = forcingAt(m, seed)
        return shade ? { ...f, sun: f.sun * gets(f) } : f
      },
      bucket * STEP_MIN,
    )
    if (memo.size >= 160) memo.clear()
    memo.set(key, v)
  }
  return v
}

/**
 * How much warmer than the air the ground is, K. It changes every ten game minutes, like the rising air. `reach` is how
 * much of the direct Sun gets to it, 1 in the open to 0 in full shade.
 */
export function bedExcess(bed: Exclude<Bed, 'water'>, minute: number, seed: number, reach = 1): number {
  const shade = Math.round((1 - unit(reach)) * SHADES)
  return bed === 'sand' || shade ? replayed(bed, minute, seed, shade) : excessAt(bed, minute, seed)
}

/**
 * The temperature of the ground, C. `airC` is the air at that spot (colder up the hill). Left out, it is the air at the
 * valley floor. `reach`: how much of the direct Sun gets there, 1 in the open.
 */
export function surfaceC(bed: Bed, minute: number, seed: number, airC?: number, reach = 1): number {
  const m = Math.floor(minute)
  if (bed === 'water') return waterTemperature(m, seed)
  return (airC ?? airTemperature(m, seed, { altitude: 0 })) + bedExcess(bed, m, seed, reach)
}

/**
 * How well heat crosses between bare skin and the ground it is pressed on, W per m^2 and degree. Solid rock carries
 * heat well and touches everywhere. Grass is mostly air. This is why a cold rock feels colder than grass that is just
 * as cold. Game values of a sensible size.
 */
export const TOUCH_K: Record<Bed, number> = { rock: 90, sand: 55, soil: 40, grass: 14, water: 220 }

/** The same between skin and water that runs past at `speed` m/s. Running water carries heat off faster than still. */
export const waterK = (speed: number): number => TOUCH_K.water * (1 + 0.8 * Math.sqrt(Math.max(0, speed)))
