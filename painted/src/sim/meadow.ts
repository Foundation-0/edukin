/** Where the grass is high, and where the dandelions stand: one place that both the rules and the picture read. */
import { H, W, tall } from '../place'
import { clamp, rng, sm } from '../lib'
void H; void clamp
/** Fernip's lawn: low bright grass, room to run. 1 in its middle. */
export const lawn = (x: number, y: number) => sm(1, 0.72, Math.hypot((x - 495) / 115, (y - 790) / 95))
export const high = (x: number, y: number) => x > 1300 ? 0 : tall(x, y) * (1 - 0.75 * lawn(x, y))
let L: [number, number][] | null = null
export const clocksAt = (): [number, number][] => { if (!L) { const r = rng(12), D: [number, number][] = []; for (let i = 0; i < 900 && D.length < 34; i++) { const x = r() * W, y = 540 + r() * 440, v = high(x, y); if (v > 0.2 && Math.hypot(x - 395, (y - 580) * 1.6) > 46 && D.every((d) => Math.hypot(d[0] - x, d[1] - y) > 15)) D.push([x, y]) } L = D.sort((a, b) => a[1] - b[1]) } return L }
