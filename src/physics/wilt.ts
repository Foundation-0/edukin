/**
 * How limp a soft leaf hangs, 0 firm to 1 hanging.
 *
 * A leaf is held up by the water in it. It loses water to the air through its pores, the faster the drier the air and
 * the brighter the light, and the roots bring up what the soil lets them have. While they keep up, the leaf stays
 * firm. When they cannot, it goes limp, and it stands up again when the Sun goes down or the rain comes. So a leaf
 * hangs on a hot dry afternoon and not on a cool one with the soil just as dry. (Hsiao 1973, "Plant responses to water
 * stress", for the balance; the sizes are game values, set so that an ordinary dry day shows only a little.)
 */
import { relax } from './num'

const vapour = (c: number): number => 6.1094 * Math.exp((17.625 * c) / (243.04 + c))
/** How hard the air pulls water out of a leaf, hPa: what it could hold less what it holds. */
export const thirstOfAir = (airC: number, dewPointC: number): number => Math.max(0, vapour(airC) - vapour(dewPointC))

/** The pull the roots can keep up with, hPa, for soil water from 0.1 (as dry as it gets) to 1. */
export const rootsCan = (soil: number): number => 50 * Math.max(0, soil - 0.05) + 1

/** How limp a leaf ends up if it stays like this. `lit`: how much Sun reaches it, 0 to 1. */
export function limpOf(soil: number, airC: number, dewPointC: number, lit: number): number {
  const lost = thirstOfAir(airC, dewPointC) * (0.35 + 0.65 * lit),
    short = (lost - rootsCan(soil)) / 14
  return short > 0 ? Math.min(1, short) : 0
}

/** Moves limpness on by some game minutes. A leaf sinks in about an hour and is up again in half of one. */
export const limpStep = (limp: number, goal: number, minutes: number): number => relax(limp, goal, goal > limp ? 50 : 25, minutes)
