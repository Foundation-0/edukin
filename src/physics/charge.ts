/**
 * How strongly the wool of a kin is charged, 0 to 1.
 *
 * Three things lift it, and a magnet is none of them.
 *
 * - Rubbing. A coat that moves is always being charged, and the charge is always leaking away along its hairs. How fast
 *   it leaks goes by the damp in them: the electrical resistance of wool falls about ten times for each 12 percent of
 *   relative humidity (Hearle 1953; Morton and Hearle, "Physical Properties of Textile Fibres", ch. 22, gives the
 *   steepness; the middle is a game value). In balance the charge held is gain / (gain + leak). So a dry day lifts
 *   the wool and a damp one lays it flat.
 * - A thundercloud. The strong field under it lifts hair, wet or dry. It is felt before the first flash. (Real advice:
 *   if your hair stands up outdoors, go inside at once.)
 * - Warmth, in a roundabout way. Air that is warmed is drier. So wool rises on the side where a warm friend lies, and stays
 *   flat on the other (`sideCharge`).
 */
import { skyAt } from '../living/almanac'
import { clamp } from './num'

/** The relative humidity, percent, at which a coat holds half of what it could. */
export const HALF_RH = 50
/** The leak grows ten times for this much more humidity, percent. */
export const TENFOLD_RH = 12

/** The charge a coat holds in air of this relative humidity (percent), 0 to 1. */
export const dryCharge = (rh: number): number => 1 / (1 + 10 ** ((clamp(rh, 0, 100) - HALF_RH) / TENFOLD_RH))

/** Vapour pressure over water, hPa (Magnus form of Alduchov and Eskridge 1996, as in bodyheat.ts). */
const vapour = (c: number): number => 6.1094 * Math.exp((17.625 * c) / (243.04 + c))
/**
 * The relative humidity, percent, of the same air when something warms or cools it from `fromC` to `toC`. No water comes or
 * goes, but warm air can hold more of it: so it is drier.
 */
export const warmedRh = (rh: number, fromC: number, toC: number): number => clamp((rh * vapour(fromC)) / vapour(toC), 0, 100)
/** The air in a coat is this far on its way from the air outside to the warm thing that lies against it. */
export const COAT_WARMS = 0.6
/** The charge that wool holds on the side where something so warm lies against it (`press` 0 to 1), in this air. */
export const sideCharge = (rh: number, airC: number, thingC: number, press = 1): number => dryCharge(warmedRh(rh, airC, airC + (thingC - airC) * COAT_WARMS * clamp(press, 0, 1)))

/** The cloud is felt this many game minutes before the storm breaks, and this many after it has gone. */
export const STORM_COMES = 15
export const STORM_GOES = 10

/** How near a thunderstorm is in time, 0 (none) to 1 (over us). A function of the whole game minute. */
export function stormNear(minute: number, seed: number): number {
  const m = Math.floor(minute),
    storm = (t: number) => skyAt(t, seed).weather.thunder
  if (storm(m)) return 1
  let near = 0
  for (let k = 1; k < STORM_COMES && !near; k++) if (storm(m + k)) near = 1 - k / STORM_COMES
  for (let k = 1; k < STORM_GOES; k++)
    if (storm(m - k)) {
      near = Math.max(near, 1 - k / STORM_GOES)
      break
    }
  return near
}

/** Both together: whichever is stronger. */
export const chargeOf = (rh: number, storm: number): number => Math.max(dryCharge(rh), clamp(storm, 0, 1))
