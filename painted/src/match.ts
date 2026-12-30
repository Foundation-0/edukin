/** The match with the hat, as numbers: where the stone and the hat are, what the wind does there, how a breath of seeds falls. No picture in here, so that a check can play it a thousand times. */
import { AIR, H60, PXU, SEED_FALL, meanProfile, profile, shelterFactor, stepLight, type Light } from './air'
import { cover, speed } from './wind'
export const ROCK = { x: 484, y: 734, r: 21, tall: 27 }
/** The stone as the game reckons one: eight heights of slow air behind it. */
const S = { x: ROCK.x / PXU, y: ROCK.y / PXU, r: ROCK.r / PXU, h: ROCK.tall / PXU / 2, porosity: 0 }, EAST = { x: 1, y: 0 }
export const lee = (x: number, y: number) => shelterFactor(x / PXU, y / PXU, EAST, S)
cover(lee)
export const LINE = ROCK.x - ROCK.r - 3
export const HAT = { x: 538, y: 735 }
/** So high the seeds are when the breath has lifted them. */
export const UP = 12.5
export interface Seed { b: Light; w: number; done: boolean; t: number }
export const breath = (x: number, y: number, r: () => number, n = 10): Seed[] => Array.from({ length: n }, () => ({ b: { x: (x + 5 + (r() - 0.5) * 6) / PXU, y: (y + (r() - 0.5) * 6) / PXU, h: UP - 1.6 + r() * 3.2, vx: 0, vy: 0, vh: 0, age: 0, windSum: 0, lo: UP, up: 0 }, w: 0.84 + 0.32 * r(), done: false, t: 0 }))
let now = 0
const F = { wind: (x: number, y: number, z: number) => ({ x: (speed(x * PXU, y * PXU, now) / profile(0.5)) * profile(z), y: 0 }), rise: () => 0 }
export const fly = (s: Seed, dt: number, t: number) => { if (s.done) return; now = t; s.t += dt; for (let q = dt; q > 1e-6; q -= H60) if (stepLight(s.b, Math.min(q, H60), F, SEED_FALL * s.w) !== 'air') { s.done = true; return } }
/** What he reckons: the wind he has measured out here in the open, and how long a seed takes to come down. How far that is, in px. */
export const reckon = (measured: number) => (measured / profile(0.5)) * meanProfile(UP / AIR) * (UP / AIR / SEED_FALL) * AIR * PXU
export const off = (s: Seed) => Math.hypot(s.b.x * PXU - HAT.x, s.b.y * PXU - HAT.y)
