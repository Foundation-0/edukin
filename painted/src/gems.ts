/** The six crystals that sing: where they stand and hang, and how one is painted. The law is in sing.ts, the finger in crystals.ts. */
import { G, Pic, clamp, fade, glow, layer, lerp, lin, mix, poly, ribbon, rng, trace } from './lib'
import { pebble } from './tile'
export interface Gem { x: number; y: number; length: number; kind: number; /** while it is dark */ dim?: number; down: boolean }
/** On the floor: violet, teal, pink. What sounds alike has one length and one colour. */
export const FLOOR: readonly Gem[] = [{ x: 462, y: 426, length: 84, kind: 1, down: false }, { x: 520, y: 446, length: 59, kind: 0, down: false }, { x: 478, y: 486, length: 38, kind: 2, down: false }]
/** Those that hang are clear as water as long as they are dark, so their colour is no riddle and no wrong answer: each takes on the colour of the one that has lit it. */
export const HANG: readonly Gem[] = [{ x: 478, y: 215, length: 59, kind: 0, dim: 4, down: true }, { x: 503, y: 215, length: 48, kind: 1, dim: 4, down: true }, { x: 528, y: 215, length: 38, kind: 2, dim: 4, down: true }]
export const WIDE = 14
/** The big ones farther in front. They hang together with nothing, but whoever touches them hears them: x, y, kind, size, form. */
export const STANDS = [[196, 424, 1, 0.94, 0], [140, 474, 3, 0.7, 3], [250, 528, 0, 0.5, 2]] as const
export const HUE = ['#5fe0dc', '#ad8cff', '#ff93ad', '#ffc85e', '#cfe0ee']
const DEEP = '#17275f', TONES = [['#1b5a8c', '#2f9db8', '#74d6cf', '#c9f6e6'], ['#4a3f96', '#7e6acb', '#b7a2ee', '#e9dcff'], ['#94487a', '#cf739c', '#f5aebd', '#ffe3dc'], ['#96602c', '#d29a40', '#f5cf74', '#fff0bd'], ['#4d6f9c', '#86a9c8', '#c2d8e6', '#f2f9fb']]
const LIGHT = [['#38b3c6', '#7be9de', '#c8fff0', '#ffffff'], ['#8a6fe6', '#bda4ff', '#e6d9ff', '#ffffff'], ['#ef7da0', '#ffb1bd', '#ffe0da', '#ffffff'], ['#f2a83e', '#ffd374', '#fff0b8', '#ffffff']]
/** One straight crystal of six sides; three are seen, cut hard against each other. v goes from the root (0) to the tip (its length). */
const body = (g: G, m: Gem, look: 'rest' | 'lit' | 'hush') => {
  const L = m.length, d = m.down ? 1 : -1, r = rng(m.kind * 7 + L + (m.down ? 3 : 0)), c = look === 'lit' ? LIGHT[m.kind] : TONES[m.dim ?? m.kind].map((q) => mix(q, DEEP, look === 'rest' ? 0.04 : 0.58)), flip = m.kind === 1 || m.kind === 3 ? 1 : 0
  // Wider at the root than at the shoulders, and no two shoulders at one height: a grown thing, not a turned one.
  const P = (x: number, v: number) => [x, d * v], a = WIDE / 2 + 0.6, b = WIDE / 2 - 0.9, e1 = flip ? -0.6 : -2, e2 = flip ? 3.9 : 3.2, t = Math.min(19, L * 0.32), s0 = L - t * (flip ? 0.94 : 0.7), s1 = L - t * (flip ? 0.8 : 1.02), s2 = L - t * (flip ? 0.98 : 0.82), s3 = L - t * (flip ? 0.62 : 0.9), tip = P(flip ? 1.1 : -1.3, L), E1 = e1 * 0.9, E2 = e2 * 0.92
  const face = (q: number[][], col: string) => { poly(g, q, col); g.strokeStyle = col; g.lineWidth = 0.3; g.stroke() }
  face([P(-a, -1), P(e1, -2), P(E1, s1), P(-b, s0)], c[2]); face([P(e1, -2), P(e2, -2), P(E2, s2), P(E1, s1)], c[1]); face([P(e2, -2), P(a, -1), P(b, s3), P(E2, s2)], c[0])
  face([P(-b, s0), P(E1, s1), tip], c[3]); face([P(E1, s1), P(E2, s2), tip], mix(c[1], c[2], 0.75)); face([P(E2, s2), P(b, s3), tip], mix(c[0], c[1], 0.7))
  g.save(); trace(g, [P(-a, -1), P(a, -1), P(b, s3), tip, P(-b, s0)]); g.clip()
  // Inside of it: planes where it once cracked and healed, that catch the light on a slant, and one small neighbour grown into its side.
  for (let i = 0; i < Math.round(L / 17); i++) { const v = L * 0.24 + i * 15 + r() * 7, k = 5 + r() * 7; poly(g, [P(-b, v), P(E1, v + k * 0.5), P(E2, v + k), P(E2, v + k + 2.4), P(E1, v + k * 0.5 + 3 + r() * 2), P(-b, v + 1.2)], fade(c[3], look === 'lit' ? 0.34 : 0.18)); poly(g, [P(E2, v + k), P(b, v + k * 0.6), P(b, v + k * 0.6 + 1.6), P(E2, v + k + 2.4)], fade(c[2], 0.3)) }
  for (let i = 0; i < 7; i++) { const x = lerp(-a + 1, a - 1, r()), v = r() * L * 0.5, l = 8 + r() * L * 0.3; ribbon(g, [P(x, v), P(x * 0.96, v + l)], (u) => (0.8 + r() * 0.2) * Math.sin(Math.PI * u), fade(c[(r() * 4) | 0], 0.3)) }
  for (let i = 0; i < L / 7; i++) { const v = L * 0.2 + r() * (L * 0.5), x = lerp(e1, e2 - 1.6, r()); ribbon(g, [P(x, v), P(x + 1.4 + r() * 1.4, v)], 0.36, fade(c[3], 0.42)) }
  if (look === 'lit') { const q = P(-0.6, L * 0.5); glow(g, q[0], q[1], 7, L * 0.52, '#ffffff', 0.55); ribbon(g, [P((e1 + -a) / 2, 2), P((E1 - b) / 2, L * 0.5), P((E1 - b) / 2, s0)], (u) => 2.6 * Math.sin(Math.PI * clamp(0.1 + u * 0.86)), fade('#fffef4', 0.75)) }
  else { // The root is dark, and grown into the stone; light comes from the fall, on the left.
    const q = P(0, 0), z = P(0, L * 0.56); poly(g, [P(-a - 1, -2), P(a + 1, -2), P(a + 1, L * 0.56), P(-a - 1, L * 0.56)], lin(g, 0, q[1], 0, z[1], [[0, 'rgba(14,24,70,.72)'], [0.36, 'rgba(18,34,92,.3)'], [1, 'rgba(20,36,96,0)']])); poly(g, [P(-a + 1.4, L * 0.3), P(-a + 2.9, L * 0.32), P(-b + 2.2, s0 - 5), P(-b + 0.9, s0 - 3)], fade('#ffffff', look === 'rest' ? 0.42 : 0.08)) }
  g.restore()
  // Where faces meet, a thin light; none on the side of the shade.
  const e = look === 'lit' ? 0.95 : look === 'rest' ? 0.7 : 0.18, w = (p: number[], q: number[], k: number, z: number) => ribbon(g, [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q], (u) => k * (1 - 0.4 * Math.abs(u - 0.5)), fade(z > 1 ? '#ffffff' : c[3], e * Math.min(1, z)))
  w(P(-a + 0.3, L * 0.16), P(-b, s0), 0.7, 0.8); w(P(-b, s0), tip, 0.8, 1.2); w(P(E1, s1), tip, 0.75, 1.2); w(P(E1 * 1.05, L * 0.3), P(E1, s1), 0.5, 0.9); w(P(-b, s0), P(E1, s1), 0.45, 0.8); w(P(E1, s1), P(E2, s2), 0.45, 0.8); w(P(E2, s2), P(b, s3), 0.4, 0.5); w(P(E2, s2), tip, 0.4, 0.5)
}
export interface GemPic { rest: Pic; lit: Pic; hush: Pic; halo: Pic; foot: Pic }
const FINE = 3
export const paintGem = (m: Gem): GemPic => {
  const L = m.length, one = (look: 'rest' | 'lit' | 'hush') => layer(-9, m.down ? -4 : -L - 3, 18, L + 7, (g) => body(g, m, look), FINE), mid = (m.down ? 1 : -1) * L * 0.55
  return { rest: one('rest'), lit: one('lit'), hush: one('hush'),
    halo: layer(-46, mid - L * 0.6 - 34, 92, L * 1.2 + 68, (g) => { glow(g, 0, mid, 44, L * 0.6 + 32, HUE[m.kind], 0.62); glow(g, 0, mid, 20, L * 0.56 + 8, mix(HUE[m.kind], '#ffffff', 0.45), 0.5) }, 1),
    foot: layer(-22, -10, 44, 22, (g) => { const r = rng(L * 3 + m.x); if (m.down) return; for (const [x, y, q] of [[-9.5, 0.6, 4.6], [9.6, 1.4, 4], [-4.2, 3.4, 3.6], [4.4, 4, 4.4], [0.6, 5, 2.4], [-13, 4, 2.2], [13.6, 5, 2]]) pebble(g, x, y, q, (r() * 99) | 0, 0.5 - 0.12 * r(), 0.78); glow(g, 0, 1, 18, 7, HUE[m.kind], 0.2, 'source-atop') }) }
}
/**
 * One crystal in one moment. lean: how far the free part is turned; cut: how high the hand lies on it (0: none);
 * light: how much it shines; rise: how far up the light has come, from the root (0) to the tip (1); rest: it is the part above the hand that sings.
 */
export const drawGem = (g: G, m: Gem, p: GemPic, lean: number, cut: number, light: number, rise = 1) => {
  const d = m.down ? 1 : -1, L = m.length, slice = (q: Pic, v0: number, v1: number, oy: number) => { if (v1 <= v0) return; const y0 = m.down ? v0 : -v1, h = v1 - v0; g.drawImage(q.c, 0, (y0 - q.y) * FINE, q.c.width, h * FINE, q.x, y0 - oy, q.w, h) }
  g.save(); g.translate(m.x, m.y); if (cut > 0) { slice(p.hush, -3, cut + 0.4, 0); g.translate(0, d * cut) } g.rotate(-d * lean); const v = cut > 0 ? cut : -3, a = g.globalAlpha
  slice(p.rest, v, L + 3, d * cut); if (light > 0.01) { g.globalAlpha = a * light; slice(p.lit, v, lerp(v, L + 3, rise), d * cut); g.globalAlpha = a } g.restore()
}
/** By hand, once, on the wall and the floor: the coloured light at their feet. */
export const stillGems = (g: G) => {
  g.save(); g.globalCompositeOperation = 'screen'; for (const m of FLOOR) { glow(g, m.x + 3, m.y + 7, 44, 14, HUE[m.kind], 0.42); glow(g, m.x + 1, m.y + 3, 20, 7, HUE[m.kind], 0.4) } g.restore()
  for (const m of FLOOR) { glow(g, m.x + 5, m.y + 3, 17, 5.5, '#070c26', 0.62) }
}
/** The lip of rock that the three hang from, broken off in pieces of every size: painted over their roots. */
export const lipPic = () => layer(446, 186, 116, 50, (g) => {
  const C = ['#203a70', '#31578a', '#4a7ba0', '#7bb0b9', '#c3e2cd']
  // x, y of the middle, width, height, how far the lower corner lies to the side, tone
  for (const [x, y, w, h, q, k] of [[470, 205, 27, 19, -4, 0], [541, 204, 24, 15, 4, 0], [515, 204, 30, 20, 2, 0], [491, 205, 24, 22, -3, 1], [479, 208, 20, 17, 1, 2], [529, 207, 21, 18, -2, 1], [462, 204, 13, 13, 2, 1], [504, 208, 19, 17, 3, 1], [543, 205, 13, 16, 1, 1], [515.6, 211, 8, 12, 0, 2], [490.4, 212, 7.4, 13, 0.6, 1], [468, 211, 8, 13, -0.6, 2], [538, 211, 7, 11, 0.4, 2]] as const) {
    const a = w / 2, b = h / 2, P = [[x - a, y - b], [x + a * 0.8, y - b - 1], [x + a, y - b * 0.1], [x + a * 0.62, y + b * 0.66], [x + q + a * 0.12, y + b], [x + q - a * 0.3, y + b * 0.9], [x - a * 0.8, y + b * 0.42], [x - a * 1.04, y - b * 0.2]], m = [x + a * 0.16 + q * 0.4, y - b * 0.1]
    poly(g, P.map(([u, v]) => [u + 1, v + 1.6]), fade('#0a1238', 0.4)); poly(g, P, C[k]); poly(g, [P[0], [x + a * 0.1, y - b], m, P[5], P[6], P[7]], C[k + 1]); poly(g, [P[7], P[6], P[5], [m[0] - a * 0.4, m[1] + b * 0.3]], C[Math.min(4, k + 2)])
    ribbon(g, [P[7], P[6], P[5], P[4]], (t) => 1.1 * Math.sin(Math.PI * (0.1 + 0.8 * t)), fade(C[Math.min(4, k + 3)], 0.7))
  }
  const r = rng(5); for (let i = 0; i < 40; i++) { const x = 456 + r() * 94, y = 194 + r() * 12; ribbon(g, [[x, y], [x + r(), y + 4 + r() * 6]], 0.8 + r() * 1.6, fade(C[(r() * 4) | 0], 0.28)) }
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = lin(g, 0, 190, 0, 204, [[0, 'rgba(0,0,0,0)'], [0.4, 'rgba(0,0,0,0.12)'], [1, '#000']]); g.fillRect(440, 180, 130, 60)
})
