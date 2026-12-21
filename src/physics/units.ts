/**
 * Units and scales for the physics core.
 *
 * The valley is a picture map: the land is drawn small and the child is drawn big. So the game uses four
 * drawn scales. Every law is worked out in SI units (metres, seconds, kilograms) and turned into drawn units
 * by exactly one of the named scales below, at the boundary and nowhere else.
 *
 * | Name    | Value                                   | Used for                                            |
 * |---------|-----------------------------------------|-----------------------------------------------------|
 * | `MAP`   | 2 units per metre                       | positions on the ground, slopes, river geometry     |
 * | `AIR`   | 7 drawn units per second for 1 m/s      | light bodies in air (seeds, leaves, motes, streaks) |
 * | `WATER` | 22 drawn units per second for 1 m/s     | water surface, floaters, glints                     |
 * | `BODY`  | 60 units per metre                      | legs, hops, thrown things, breath jet lengths       |
 *
 * `AIR` applies to both ground axes and to height. Heights of light bodies are in `AIR` units and heights of
 * heavy bodies are in `BODY` units.
 *
 * Checks against the game as shipped: `MAP` matches METRES_PER_UNIT = 0.5, `AIR` matches the old seed drift
 * of 7, `WATER` turns a 0.6 m/s river into 13.2 units a second (the old river pace was 13), and `BODY` makes
 * the hero's 104 units a second a brisk 1.73 m/s walk.
 *
 * Two clocks: weather, sun and surface heat run on game minutes. Bodies run on real seconds, in fixed steps
 * of `H`.
 */

/** One physics step, in seconds. */
export const H = 1 / 60
/** The most steps one drawn frame may run. A longer backlog is dropped, so the world slows instead of spiralling. */
export const MAX_STEPS = 3
/** Map units per metre, for positions on the ground. */
export const MAP = 2
/** Drawn units per second for 1 m/s of air, for light bodies. */
export const AIR = 7
/** Drawn units per second for 1 m/s of water. */
export const WATER = 22
/** Drawn units per metre, for heavy bodies. */
export const BODY = 60
/** Gravity, m/s^2. */
export const G = 9.81
/** Gravity in drawn units per second squared at `BODY` scale (588.6). */
export const G_BODY = G * BODY
/** Density of air, kg/m^3, at 20 C and sea level. */
export const RHO_AIR = 1.2
/** Specific heat of air, J/(kg K). */
export const CP_AIR = 1005
/** One child step in drawn units (0.6 m at `BODY` scale). Spoken lines count whole steps. */
export const STEP_UNITS = 36
