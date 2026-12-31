/**
 * His bench, painted as the other things of the valley are. He sits behind it and looks to us:
 *   man at (x, y), yaw about 1.4, act 'sit', stool: true;  then bench(g, x + BENCH.x, y + BENCH.y), which stands in front of him
 *   (sort it by that y); then him once more with the same pose and `arms: true`, so that his hands lie on the wood.
 */
import { type G, type Pic, TAU, clamp, curve, fade, glow, layer, poly, ribbon, rng } from './lib'
const Z = 0.84
export const BENCH = { x: 1, y: 8, w: 52 }
let pic: Pic | null = null
export const bench = (g: G, x: number, y: number) => { pic ??= make(); g.drawImage(pic.c, x + pic.x * Z, y + pic.y * Z, pic.w * Z, pic.h * Z) }
const plank = (g: G, x0: number, y0: number, x1: number, y1: number, col: string, hi: string, lo: string, seed: number) => {
  const r = rng(seed); poly(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], col); const n = Math.round((x1 - x0) / 5)
  for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0 - 6), yy = y0 + 0.5 + r() * (y1 - y0 - 1), l = 4 + r() * 12; ribbon(g, [[x, yy], [Math.min(x1, x + l), yy + (r() - 0.5) * 0.5]], 0.6 + r() * 0.7, r() < 0.5 ? hi : lo) }
}
const make = () => layer(-36, -40, 72, 46, (g) => {
  const T = -30, F = -21.5, L = -31, R = 31
  glow(g, 2, 0.5, 34, 5, '#123a3c', 0.5)
  // Legs behind, legs in front, and the rail his boots know well.
  for (const x of [L + 5, R - 8]) poly(g, [[x, T + 5], [x + 3, T + 5], [x + 3, -4], [x, -4]], '#4b3038')
  poly(g, [[L + 6, -7.6], [R - 6, -7.6], [R - 6, -5.6], [L + 6, -5.6]], '#5e3d38'); poly(g, [[L + 6, -7.6], [R - 6, -7.6], [R - 6, -7], [L + 6, -7]], '#8a5c46')
  for (const x of [L + 1.5, R - 6.5]) { poly(g, [[x, F + 3], [x + 5, F + 3], [x + 4.6, 0.6], [x + 0.4, 0.6]], '#7a4e3a'); poly(g, [[x, F + 3], [x + 1.7, F + 3], [x + 1.8, 0.6], [x + 0.4, 0.6]], '#a97049'); ribbon(g, [[x + 3, F + 6], [x + 3.2, -2]], 0.7, '#5c3834') }
  // The apron with one drawer that does not quite shut.
  plank(g, L + 2, F + 2.5, R - 2, F + 7.4, '#87563d', '#a06a47', '#6b4236', 3)
  poly(g, [[6, F + 3], [22, F + 3], [22, F + 7], [6, F + 7]], '#4b2f33'); plank(g, 6.4, F + 3.5, 22.4, F + 7.2, '#a06a45', '#bb8455', '#87563d', 8); g.fillStyle = '#e8bd62'; g.beginPath(); g.ellipse(14.4, F + 5.4, 1.1, 0.9, 0, 0, TAU); g.fill()
  // The top: three old boards.
  for (let i = 0; i < 3; i++) plank(g, L, T + i * 2.85, R, T + (i + 1) * 2.85, ['#b98253', '#c78f5c', '#d09a66'][i], '#dfae78', '#a06d47', 20 + i); for (const y of [T + 2.85, T + 5.7]) ribbon(g, [[L, y], [0, y + 0.15], [R, y]], 0.5, '#80523d')
  poly(g, [[L, F], [R, F], [R, F + 2.7], [L, F + 2.7]], '#8f5c40'); poly(g, [[L, F], [R, F], [R, F + 0.7], [L, F + 0.7]], '#edc48c')
  // Plans, held down by a stone.
  poly(g, [[-27, T + 2], [-13, T + 1], [-11.5, T + 6.6], [-26, T + 7.6]], '#dbe7df'); poly(g, [[-27, T + 2], [-25, T + 1.8], [-24, T + 7.5], [-26, T + 7.6]], '#b4c9c8'); g.strokeStyle = '#6f93a6'; g.lineWidth = 0.55; g.beginPath(); g.ellipse(-18.6, T + 4.2, 3.2, 1.7, -0.05, 0, TAU); g.moveTo(-22.6, T + 4.4); g.lineTo(-14.4, T + 3.8); g.moveTo(-18.8, T + 2); g.lineTo(-18.2, T + 6.4); g.stroke()
  poly(g, curve([[-28, T + 3.4], [-26, T + 0.6], [-22.6, T + 0.8], [-22, T + 3.2], [-25, T + 4.4]], true, 5), '#8792a0'); poly(g, curve([[-27.4, T + 2.4], [-25.8, T + 0.9], [-23.4, T + 1.2], [-25.4, T + 2.4]], true, 5), '#c9cfcb')
  // A wheel of brass that waits for its axle, a spring, a cup that has gone cold.
  const wheel = (x: number, y: number, r: number, n: number) => { g.fillStyle = '#5a3a2c'; g.beginPath(); g.ellipse(x + 0.6, y + 0.9, r + 1, r * 0.55, 0, 0, TAU); g.fill(); g.beginPath(); for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * TAU, q = r + ((i & 3) < 2 ? 0.9 : 0); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.52) } g.closePath(); g.fillStyle = '#d8a548'; g.fill(); g.fillStyle = '#9a6b30'; g.beginPath(); g.ellipse(x, y, r * 0.62, r * 0.32, 0, 0, TAU); g.fill(); g.strokeStyle = '#efc878'; g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI + 0.3; g.moveTo(x - Math.cos(a) * r * 0.7, y - Math.sin(a) * r * 0.37); g.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.37) } g.stroke(); ribbon(g, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.85 + i * 0.11); return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.52] }), 0.7, '#ffe9ae') }
  wheel(9.5, T + 5, 4.2, 12); wheel(16.6, T + 6.2, 2.2, 8)
  g.strokeStyle = '#8c98a4'; g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i * 0.7; g.lineTo(-8 + i * 0.16, T + 6.4 + Math.sin(a) * 1.1) } g.stroke()
  glow(g, 25, T + 5, 5, 1.6, '#5a3a2c', 0.6); poly(g, [[22.4, T - 2.4], [27.4, T - 2.4], [26.9, T + 4.4], [22.9, T + 4.4]], '#5e8f8a'); poly(g, [[22.4, T - 2.4], [24.2, T - 2.4], [24.4, T + 4.4], [22.9, T + 4.4]], '#a3c9b8'); g.fillStyle = '#d7e8d8'; g.beginPath(); g.ellipse(24.9, T - 2.4, 2.5, 0.95, 0, 0, TAU); g.fill(); g.fillStyle = '#5b3a30'; g.beginPath(); g.ellipse(25, T - 2.2, 1.9, 0.6, 0, 0, TAU); g.fill(); g.strokeStyle = '#7fb0a4'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(28.2, T + 0.8, 1.5, 1.8, 0, -1.4, 1.4); g.stroke()
  void clamp; void fade
})
