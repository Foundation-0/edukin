/**
 * What somebody painted on the cave wall in red earth: a tall line with a red hand on it, and beside it, from a stroke of rock,
 * a line that hangs, just as long as the part above the hand. Small on the wall, and large in the round close view.
 * Own measure: (0, 0) is the foot of the tall line, which is 48 high; the hand lies 20 up; the hanging one is 28 long, at x = 25.
 */
import { G, Pic, TAU, clamp, curve, fade, glow, layer, lin, poly, ribbon, rng, sm } from './lib'
import type { OnMove, Paint } from './closeup'
/** Where its foot stands on the wall of the cave. */
export const ART = [547, 283] as const
export const HAND = 20, HIGH = 48, HANGS = 28, ASIDE = 25
const EARTH = '#b5684c', PALE = '#e79a68', RED = '#cf3b2c'
const TALL: number[][] = [[0.4, 0], [-0.3, -12], [0.3, -26], [-0.2, -38], [0.2, -HIGH]], HUNG: number[][] = [[ASIDE, -48.4], [ASIDE - 0.4, -40], [ASIDE + 0.3, -31], [ASIDE, -48 + HANGS]]
/** The short strokes on both sides, as when something shakes. (x, y): beside what; k: how far out. */
const shakes = (x: number, top: number, long: number) => { const L: number[][][] = []; for (const s of [-1, 1]) for (const [d, u, l] of [[5.4, 0.36, 0.42], [9, 0.3, 0.26]]) { const y = top + long * u, h = long * l; L.push(curve([[x + s * (d - 1), y - h * 0.5], [x + s * (d + 0.5), y], [x + s * (d - 0.6), y + h * 0.5]], false, 5)) } return L }
const STROKES = [...shakes(0, -HIGH, HANGS), ...shakes(ASIDE, -HIGH, HANGS)]
/** The hand: laid across the line, four fingers over it, the thumb up. */
const shapes = new Map<string, Pic>()
const hand = (g: G, c: string, a: number, fat = 0) => { const k = c + fat; let p = shapes.get(k); if (!p) shapes.set(k, (p = layer(-11, -32, 24, 21, (q) => handShape(q, c, fat), 5))); const o = g.globalAlpha; g.globalAlpha = o * a; g.drawImage(p.c, p.x, p.y, p.w, p.h); g.globalAlpha = o }
const handShape = (g: G, c: string, fat: number) => {
  const f = c; g.fillStyle = f; g.beginPath(); g.ellipse(5.6, -19.6, 4.3 + fat, 4.7 + fat, 0.1, 0, TAU); g.fill()
  for (const [y, l, b] of [[-23.4, 8.2, -0.7], [-20.9, 10.2, -0.2], [-18.4, 9.6, 0.4], [-16.2, 7, 1]]) ribbon(g, curve([[4.6, y + 0.3], [-1.6, y + b * 0.4], [4 - l - 1.6, y + b]], false, 5), (t) => (2.1 + fat * 2) * (t > 0.86 ? 0.82 : 1), f)
  for (const [y, l, b] of [[-23.4, 8.2, -0.7], [-20.9, 10.2, -0.2], [-18.4, 9.6, 0.4], [-16.2, 7, 1]]) { g.beginPath(); g.arc(4 - l - 1.4, y + b, 1.05 + fat, 0, TAU); g.fill() }
  ribbon(g, curve([[7.6, -22], [8.2, -26], [6.6, -29]], false, 5), (t) => (2.6 + fat * 2) * (1 - 0.25 * t), f)
}
/** Only the hand, warm and glowing: laid across a crystal at the height where it belongs. (x, y): the place on the crystal. */
export const handMark = (g: G, x: number, y: number, a: number, big = 1) => { g.save(); g.translate(x, y); g.scale(big, big); g.globalAlpha = 1; glow(g, 0, 0, 24, 17, '#ff6a3a', 0.62 * a, 'screen'); g.translate(-0.6, HAND); hand(g, '#ff8a4a', 0.55 * a, 0.9); hand(g, '#ff5a3c', 0.95 * a); g.globalCompositeOperation = 'screen'; hand(g, '#ffd9a0', 0.42 * a, -0.7); g.restore() }
const dab = (g: G, p: number[][], w: number, a: number, seed: number) => { const r = rng(seed), q = curve(p.filter((_, i) => i % 2 === 0 || i === p.length - 1).map(([x, y]) => [x + (r() - 0.5) * 0.5, y + (r() - 0.5) * 0.4]), false, 5), f = (t: number) => w * (0.78 + 0.22 * Math.sin(t * 17 + seed)) * (t < 0.05 ? 0.7 : t > 0.95 ? 0.6 : 1); ribbon(g, q, f, fade(EARTH, a)); ribbon(g, q.map(([x, y]) => [x - w * 0.16, y - 0.1]), (t) => f(t) * 0.42, fade(PALE, a * 0.62)) }
/** The whole thing in red earth. */
export const paintArt = (g: G, a = 0.86) => {
  dab(g, curve([[-13, 0.8], [-4, 0], [7, 0.6], [15, -0.2]], false, 6), 1.9, a * 0.9, 3); dab(g, curve(TALL, false, 6), 4, a, 5)
  dab(g, curve([[ASIDE - 11, -48.6], [ASIDE - 3, -50.4], [ASIDE + 5, -49.4], [ASIDE + 12, -51]], false, 6), 4.6, a * 0.9, 8); dab(g, curve(HUNG, false, 6), 3.6, a, 9)
  STROKES.forEach((s, i) => dab(g, s, i % 2 ? 1.2 : 1.6, a * 0.86, i + 20))
  // Red is another earth than the brown, and lies over it.
  hand(g, '#5a1c2c', 0.3 * a, 0.7); hand(g, RED, a); g.save(); g.beginPath(); g.rect(-10, -30, 12, 9); g.ellipse(5.4, -21, 1.9, 2.6, 0.1, 0, TAU); g.clip(); hand(g, '#ee6a4a', 0.5 * a, -0.45); g.restore()
  const r = rng(77); for (let i = 0; i < 26; i++) { g.fillStyle = fade(i % 3 ? EARTH : RED, 0.42 * a); g.beginPath(); g.arc(-14 + r() * 54, -54 + r() * 58, 0.25 + r() * 0.5, 0, TAU); g.fill() }
}
const soft = (g: G, p: number[][], w: number, a: number) => { for (const [k, v] of [[4.2, 0.08], [3, 0.12], [1.9, 0.2]]) ribbon(g, p, w * k, fade('#ff9d4a', v * a)); ribbon(g, p, w, fade('#ffe7ae', 0.95 * a)) }
/** Light runs up from the hand, leaps across, and fills the line that hangs. f: how far, 0 to 1. */
const run = (g: G, f: number, a: number) => {
  if (a < 0.02 || f <= 0) return
  const T = curve([[0, -HAND], [0.3, -30], [-0.2, -39], [0.2, -HIGH]], false, 8), J = curve([[0.2, -HIGH], [6, -56], [16, -58], [ASIDE, -49]], false, 6), H = curve(HUNG, false, 7), part = (p: number[][], u: number) => p.slice(0, Math.max(2, Math.ceil(p.length * clamp(u)))), line = (p: number[][], w: number, k: number) => soft(g, p, w, a * k)
  g.globalCompositeOperation = 'screen'; const u = clamp(f / 0.4), j = clamp((f - 0.38) / 0.16), h = clamp((f - 0.52) / 0.36)
  line(part(T, u), 2.2, 1); if (j > 0 && j < 1) { const n = J.length - 1, e = Math.ceil(n * j), q = J.slice(Math.max(0, e - 8), e + 1); if (q.length > 2) line(q, 1.6, 0.8) } if (h > 0) { line(part(H, h), 2.2, 1); STROKES.forEach((s, i) => { if (i > 3) line(s, 0.8, sm(0.3, 1, h)) }) }
  STROKES.forEach((s, i) => { if (i < 4) line(s, 0.8, sm(0.3, 1, u)) }); g.globalCompositeOperation = 'source-over'
}
/** The same for a slow phone: each line of light is painted once, and only laid on, as far as the light has come. */
let lit: Pic[] | null = null
const swift = (g: G, f: number, a: number) => {
  if (a < 0.02 || f <= 0) return
  lit ??= [[[0, -HAND], [0.3, -30], [-0.2, -39], [0.2, -HIGH]], HUNG].flatMap((p, k) => [layer(k ? ASIDE - 12 : -12, -58, 24, 66, (q) => { q.globalCompositeOperation = 'screen'; soft(q, curve(p, false, 8), 2.2, 1) }, 2), layer(k ? ASIDE - 18 : -18, -58, 36, 66, (q) => { q.globalCompositeOperation = 'screen'; STROKES.forEach((s, i) => { if (i > 3 === !!k) soft(q, s, 0.8, 1) }) }, 2)])
  const u = clamp(f / 0.4), h = clamp((f - 0.52) / 0.36), on = (p: Pic, k: number, y0 = -58, y1 = 8) => { if (k < 0.02 || y1 - y0 < 1) return; const m = p.c.height / p.h; g.globalAlpha = a * k; g.drawImage(p.c, 0, (y0 - p.y) * m, p.c.width, (y1 - y0) * m, p.x, y0, p.w, y1 - y0) }
  g.save(); g.globalCompositeOperation = 'screen'; on(lit[0], 1, u < 1 ? -HAND - (HIGH - HAND) * u : -58, u < 1 ? -HAND + 6 : 8); on(lit[1], sm(0.3, 1, u)); on(lit[2], 1, -58, h > 0 && h < 1 ? -HIGH + HANGS * h : h ? 8 : -58); on(lit[3], sm(0.3, 1, h))
  const j = clamp((f - 0.38) / 0.16); if (j > 0 && j < 1) { const J = curve([[0.2, -HIGH], [6, -56], [16, -58], [ASIDE, -49]], false, 6), e = Math.ceil((J.length - 1) * j), q = J.slice(Math.max(0, e - 8), e + 1); if (q.length > 2) { ribbon(g, q, 4, fade('#ff9d4a', 0.2 * a)); ribbon(g, q, 1.6, fade('#ffe7ae', 0.76 * a)) } }
  g.restore()
}
const red = (g: G, a: number) => { if (a < 0.02) return; g.globalCompositeOperation = 'screen'; glow(g, 0, -20, 15, 12, '#ff6a3a', 0.5 * a); hand(g, '#ff8a5a', 0.75 * a); g.globalCompositeOperation = 'source-over' }
/** On the wall: near is how near the child is, 0 to 1. bright: Fernip's help; then it runs slowly and does not fade, and the hand stays bright. */
export const lightArt = (g: G, near: number, t: number, still: boolean, bright: number, slow = false) => {
  const a = Math.max(near, bright), c = bright > 0 ? 9 : 7, q = t % c; if (a < 0.02) return
  g.save(); g.translate(ART[0], ART[1]); red(g, 0.55 * a + 0.45 * bright); (slow ? swift : run)(g, still ? 1 : clamp(q / (bright > 0 ? 4.6 : 3.2)), a * (still ? 0.8 : clamp((c - q) / 1.8))); g.restore()
}
let wall: Pic | null = null
const S = 2.25, X = -33, Y = 47
/** The drawing in the round close view. below: what else is painted there. A finger on the tall line is a hand on it. */
export const closeArt = (below: (g: G) => void): { paint: Paint; onMove: OnMove } => {
  let at: number[] | null = null, warm = 0, mine = 0, last = 0
  wall ??= layer(-104, -104, 208, 208, (g) => {
    const r = rng(17); g.fillStyle = lin(g, -100, -80, 90, 100, [[0, '#3d6c94'], [0.45, '#294a7c'], [1, '#182a60']]); g.fillRect(-110, -110, 220, 220)
    // The face of the rock: a few large planes, a crack, and the dry brush down the stone.
    poly(g, [[-110, -110], [-62, -110], [-70, -30], [-58, 40], [-76, 110], [-110, 110]], fade('#6d9db4', 0.4)); poly(g, [[58, -110], [110, -110], [110, 110], [72, 110], [80, 30], [66, -40]], fade('#13225a', 0.5)); poly(g, [[-110, 66], [-40, 62], [30, 69], [110, 60], [110, 110], [-110, 110]], fade('#14245a', 0.42))
    for (let i = 0; i < 170; i++) { const x = -104 + r() * 208, y = -104 + r() * 190, l = 8 + r() * 26; ribbon(g, curve([[x, y], [x + (r() - 0.5) * 1.6, y + l / 2], [x + (r() - 0.5) * 2, y + l]], false, 3), 1 + r() * 3.2, fade(['#5f92ae', '#1c3268', '#7fb0bc', '#223c74'][i & 3], 0.05 + 0.16 * r())) }
    ribbon(g, curve([[-70, -104], [-66, -60], [-72, -22], [-60, 22], [-66, 64]], false, 8), 1.4, fade('#101c4c', 0.7)); ribbon(g, curve([[-68.6, -100], [-64.6, -60], [-70.6, -22], [-58.6, 22]], false, 8), 0.8, fade('#a9d4d0', 0.5))
    glow(g, 4, -14, 74, 62, '#6f9fbe', 0.3); g.save(); g.translate(X, Y); g.scale(S, S); paintArt(g, 0.95); g.restore()
    g.save(); below(g); g.restore()
  })
  return {
    paint: (g, t, still) => {
      const dt = clamp(t - last, 0, 0.1); last = t; g.drawImage(wall!.c, wall!.x, wall!.y, wall!.w, wall!.h); const free = at ? HIGH - at[1] : 0, on = !!at && Math.abs(at[0]) < 12 && at[1] > 2 && at[1] < 44; warm += ((on ? 1 : 0) - warm) * Math.min(1, dt * 8); mine += ((on && Math.abs(free - HANGS) < 4 ? 1 : 0) - mine) * Math.min(1, dt * 3)
      g.save(); g.translate(X, Y); g.scale(S, S)
      if (warm < 0.4) { const q = t % 7; red(g, 0.5 + (still ? 0 : 0.2 * Math.sin(t * 1.4))); if (t > 0.5) run(g, still ? 1 : clamp((q - 0.6) / 3.4), (still ? 0.8 : clamp((7 - q) / 1.4)) * (1 - warm * 2.5)) }
      if (at && warm > 0.05) { // What is above the finger shakes; and the one that hangs answers only when it is as long.
        g.globalCompositeOperation = 'screen'; const y = -at[1], w = fade('#ffe7ae', 0.85 * warm) , P = curve([[0, y], [still ? 0 : 0.7 * Math.sin(t * 9), (y - HIGH) / 2], [still ? 0 : 1.5 * Math.sin(t * 9), -HIGH]], false, 8); soft(g, P, 2, warm); ribbon(g, [[-11, y], [0, y - 0.4], [11, y]], 1.6, w)
        if (mine > 0.03) { const H = HUNG.map(([a, b], i) => [a + (still ? 0 : (i / 3) * 1.5 * Math.sin(t * 9) * mine), b]); soft(g, curve(H, false, 6), 2, mine); for (const s of STROKES) ribbon(g, s, 0.9, fade('#ffe7ae', 0.8 * mine)) }
        g.globalCompositeOperation = 'source-over' }
      g.restore()
    },
    onMove: (x, y, how) => { if (how !== 'over') at = how === 'up' ? null : [(x - X) / S, -(y - Y) / S] },
  }
}
