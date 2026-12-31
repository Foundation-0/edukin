/** One wind for all: grass, crowns, ears, seeds, spray. Long gusts come in from the left and go over the bowl; behind the big stone in the meadow the air is slow, for everything. */
import { clamp, lerp, vn } from './lib'
const raw = (x: number, y: number, t: number) => { const u = (x + y * 0.35) * 0.0085 - t * 0.42, a = vn(u * 1.35, y * 0.004 + t * 0.03, 2), b = vn(u * 4.1, y * 0.013 + t * 0.09, 4); return clamp(0.02 + 1.15 * a * a * 1.25 + (b - 0.5) * 0.24) }
/** How even the wind is just now: 0 comes and goes, 1 goes on alike, as in a match. A gust of its own passes over at the start. */
export const air = { even: 0, puff: -99 }
/** Small gusts of a story: air that runs along a way close to the ground, in the time of the wind. The grass knows no difference. */
export interface Puff { x: number; y: number; r: number; from: number; life: number; k: number }
export const puffs: Puff[] = []
const near = (x: number, y: number, t: number) => { let g = 0; for (const p of puffs) { const u = (t - p.from) / p.life; if (u <= 0 || u >= 1) continue; const dx = (x - p.x) / p.r, dy = (y - p.y) / (p.r * 0.6), d = dx * dx + dy * dy; if (d < 1) g = Math.max(g, p.k * (1 - d) * Math.sin(Math.PI * u)) } return g }
let slow: ((x: number, y: number) => number) | null = null
export const cover = (f: (x: number, y: number) => number) => { slow = f }
const all = (x: number, y: number, t: number) => { let g = raw(x, y, t); if (air.even > 0) g = lerp(g, 0.33 + 0.12 * (g - 0.35), air.even); const p = t - air.puff - (x - 300) * 0.0042; if (p > 0 && p < 2.6) g = Math.max(g, 0.98 * Math.sin((Math.PI * p) / 2.6) ** 0.7); return g }
/** The same as metres a second to the east, at a height of about half a metre. */
/** The same without a story's small gusts: these are only seen. Bodies go by this one. */
export const steady = (x: number, y: number, t: number) => 0.7 + 4.6 * all(x, y, t)
export const speed = (x: number, y: number, t: number) => { const v = 0.7 + 4.6 * (puffs.length ? Math.max(all(x, y, t), near(x, y, t)) : all(x, y, t)); return slow && x > 470 && x < 730 && y > 660 && y < 810 ? v * slow(x, y) : v }
/** 0 still to 1 a strong gust, at a place and a time in seconds. */
export const gust = (x: number, y: number, t: number) => clamp((speed(x, y, t) - 0.7) / 4.6)
