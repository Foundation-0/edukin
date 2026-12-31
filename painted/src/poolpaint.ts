/**
 * How the second half of the hat story looks (sim/pool.ts, sim/wheelie.ts): the old ring in the grass and Wheelie, the branch at the ledge, the water that comes out of the hat, and what shines behind the fall.
 * Wheelie's pictures lie at the end of the page and are cut when the first picture of the valley stands. Until then, and if they do not come, a plain ring is painted, so nobody waits.
 * All places are of the picture, px.
 */
import { TAU, clamp, curve, glow, layer, put, ribbon, type G, type Pic } from './lib'
import { SQUASH } from './sim/ground'
import { AT } from './sim/pool'
import { TIMES, type Wheelie as Mind } from './sim/wheelie'
import { loadWheelie, makeWheelie, type Wheelie } from './wheelie/wheelie'

/** Only what it does here. The rest of the sheets stays closed: it would be nothing but weight. */
const DOES = ['stand', 'turn', 'look', 'point', 'raise', 'wave', 'tuck', 'fold', 'roll', 'walk', 'lift', 'leap'] as const
/** The tip of the branch, and where it comes out of the rock. */
export const TIP: [number, number] = [AT.tip[0], AT.tip[1] * SQUASH - AT.high], ROOT: [number, number] = [TIP[0] + 31, TIP[1] + 9]
/** The place of the hat on its branch: a hollow in the rock, dark as they are, and the sun falls on what hangs before it. So a grey hat is no grey stone there. 0 of `on` only for the check. */
export const NOOK = { on: 1, warm: 0.3 }
/** The foot of the rock behind the ledge. */
export const WALL = 410

export function makePoolPaint() {
  let wheel: Wheelie | null = null, asked = false, was = '', shook = -9
  /** The branch: dry wood that grew out of a crack, five leaves, and a stub where a hat can hang. */
  let twig: Pic | null = null; const branch = () => (twig ??= layer(-40, -22, 48, 34, (g) => {
    const main = curve([[6, 3], [-4, -1.4], [-13, -3.4], [-22, -7.6], [-31, -9.4]], false, 6), side = curve([[-13, -3.4], [-19, -1.4], [-24, 2.4]], false, 5), up = curve([[-19, -6.2], [-21, -11], [-26, -14.5]], false, 5)
    for (const [P, w] of [[up, 1.5], [side, 1.4], [main, 4]] as [number[][], number][]) { ribbon(g, P, (t) => w * (1.1 - 0.72 * t), '#3b2a36'); ribbon(g, P.map(([x, y]) => [x - 0.2, y - 0.5]), (t) => w * 0.62 * (1.1 - 0.75 * t), '#7c5a4a'); ribbon(g, P.map(([x, y]) => [x - 0.3, y - 0.9]), (t) => w * 0.24 * (1 - 0.7 * t), '#c49a72') }
    ribbon(g, curve([[-29, -9], [-31.5, -11.4], [-32.4, -13.6]], false, 4), (t) => 1.5 * (1 - 0.5 * t), '#7c5a4a')
    for (const [x, y, a, k] of [[-26, -14.5, 3.5, 1], [-23, -13, 4.7, 0.85], [-24, 2.4, 2.5, 1], [-21, 0.6, 1.5, 0.8], [-9, -3.4, 4.4, 0.8]]) { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); for (const [col, s] of [['#2f7046', 1], ['#5ea24c', 0.72], ['#a5cf5e', 0.36]] as [string, number][]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(3.6 * s + 0.6, -3 * s, 8.2 * s + 0.4, 0); g.quadraticCurveTo(3.6 * s + 0.6, 2.7 * s, 0, 0); g.fill() } g.restore() } }))
  /** The hollow behind it: a small one of the kind the cave has, washed out of the rock, with its right edge in the light and green hanging over the top. */
  let nook: Pic | null = null; const hollow = () => (nook ??= layer(-32, -32, 66, 54, (g) => { g.scale(0.92, 0.78);
    const L = [[-18.6, 15], [-19.4, 9], [-17.6, 2], [-18.6, -8], [-15.4, -18], [-10, -26], [-3, -30.5], [4.6, -30], [10.4, -24.6], [13, -16.4], [17.4, -10], [16.4, -1], [18.6, 8], [17.6, 15], [19.6, 22]], P = curve(L, false, 5), shape = (k: number, x: number, c: string | CanvasGradient) => { g.fillStyle = c; g.beginPath(); P.forEach(([a, b], i) => (i ? g.lineTo(a * k + x, b * k) : g.moveTo(a * k + x, b * k))); g.closePath(); g.fill() }
    shape(1.04, -0.9, '#33447a'); const d = g.createLinearGradient(-8, -30, 6, 21); d.addColorStop(0, '#16204c'); d.addColorStop(0.45, '#0e1639'); d.addColorStop(1, '#1c2959'); shape(1, 0, d)
    g.save(); g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip(); /* its left wall, and the floor in it */ for (const [Q, c] of [[[[-20, 22], [-20, -12], [-13, -22], [-14.6, -6], [-12.4, 5], [-14, 22]], '#25336a'], [[[-20, 16], [-13, 9.4], [2, 13], [12, 12.6], [20, 17], [20, 24]], '#2d3d74']] as [number[][], string][]) { g.fillStyle = c; g.beginPath(); Q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill() } g.restore()
    ribbon(g, curve(L.slice(8, 12), false, 6), (t) => 1.5 * Math.sin(Math.PI * clamp(0.12 + t * 0.8)), '#93b3bd'); ribbon(g, curve(L.slice(11), false, 6), (t) => 1.7 * Math.sin(Math.PI * clamp(0.1 + t * 0.85)), '#a9bcbf')
    // What hangs over its edge.
    const hang = (n: number, x0: number, w: number, y0: number) => { for (let i = 0; i < n; i++) { const u = i / (n - 1), x = x0 + w * u, y = y0 + 9 * (u - 0.45) * (u - 0.45) * 4, l = 5 + 5.5 * Math.abs(Math.sin(i * 2.4 + 1)); ribbon(g, curve([[x, y - 1.6], [x + 0.9 * Math.sin(i), y + l * 0.5], [x + 0.5, y + l]], false, 4), (t) => 2.3 * (1 - 0.8 * t), i % 3 ? '#2f6f52' : '#24564a') ; ribbon(g, curve([[x - 0.4, y - 2], [x, y + l * 0.45]], false, 3), (t) => 1.3 * (1 - 0.6 * t), i % 2 ? '#4f9450' : '#7fb558') } }
    hang(13, -15, 25, -29) }))
  /** Without its pictures: a pale ring, and when it has been met, an eye and two feet. */
  const plain = (g: G, W: Mind, x: number, y: number) => { const w = Math.abs(Math.sin(W.pose === 'roll' ? W.q.head : 0.9)), rx = 5 + 11 * w; g.save(); g.translate(x, y - W.Z - 19); if (W.pose === 'roll' || W.pose === 'rest') g.rotate(W.q.lean * 0.8); g.lineWidth = 5; g.strokeStyle = '#2a3a62'; g.beginPath(); g.ellipse(0.8, 0.6, rx, 18, 0, 0, TAU); g.stroke(); g.lineWidth = 3.4; g.strokeStyle = W.met ? '#f3efe2' : '#cfd2a8'; g.beginPath(); g.ellipse(0, 0, rx, 18, 0, 0, TAU); g.stroke(); if (W.met || W.eye >= 0) { g.fillStyle = '#17233e'; g.beginPath(); g.arc(0, -3, 5, 0, TAU); g.fill(); g.fillStyle = '#59dfe2'; g.beginPath(); g.arc(0, -3, 2.6, 0, TAU); g.fill() } g.restore() }
  return {
    /** Once, when nobody waits for anything any more: `sheets` are the two pictures as they stand in the page. */
    async load(sheets: string[]) { if (asked || sheets.length < 2) return; asked = true; try { const L = await Promise.all(sheets.map(async (s): Promise<string | ImageBitmap> => { const url = 'data:image/webp;base64,' + s.trim(); if (typeof createImageBitmap !== 'function') return url; try { const b = atob(s.trim()), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return await createImageBitmap(new Blob([a], { type: 'image/webp' })) } catch { return url } })); const cut = await loadWheelie(L, DOES); for (const l of L) if (typeof l !== 'string') l.close(); wheel = makeWheelie(cut, { lively: false }) } catch { wheel = null } },
    there: () => !!wheel,
    /** Its picture goes on; once in each picture of the page. Gives whether it looks as it did before. */
    turn(W: Mind, dt: number): boolean { if (!wheel) { const k = [W.pose, W.X.toFixed(1), W.Y.toFixed(1), W.eye >= 0].join(); const s = k === was; was = k; return s }
      wheel.pose({ q: W.q, pose: W.pose === 'rest' ? 'roll' : W.pose, t: W.t, face: W.face, gait: W.gait, eye: W.eye, x: W.X, y: W.Y * SQUASH, z: W.Z, k: SQUASH, long: W.pose === 'rise' ? TIMES.rise : W.pose === 'out' ? (W.meets ? TIMES.first : TIMES.out) : W.pose === 'fold' ? TIMES.fold : 0.7 }, dt)
      const k = [wheel.f, wheel.mir, wheel.shut(), wheel.x.toFixed(1), wheel.y.toFixed(1), wheel.z.toFixed(1), W.pose === 'ring' || W.pose === 'rest' ? W.q.lean.toFixed(2) : W.pose === 'roll' || W.pose === 'rise' ? W.t : 0, W.eye >= 0 ? W.t : 0].join(); const s = k === was; was = k; return s },
    wheelie(g: G, W: Mind, eve: number, rest: boolean, T: number, x: number, y: number, later = false, rimless = false) { const lit = W.lamp ? (rest ? 0.86 : 0.82 + 0.12 * Math.sin(T * 1.9)) : 0; if (lit) { /* Warm light on the rock and on the wet stone before it: it is dry there, and somebody waits. */ glow(g, x + 16, y + 1, 58, 15, '#ffd07a', 0.72 * lit); glow(g, x + 8, y - 34, 52, 46, '#ffc25e', 0.6 * lit); glow(g, x + 4, y - 48, 27, 27, '#ffe7a6', 0.7 * lit) }
      if (wheel) { const met = W.pose !== 'ring'; if (!met) wheel.shadow(g, x, y, { eve }); wheel.draw(g, x, y, { eve, calm: rest, later: later && !lit, plain: rimless }) } else plain(g, W, x, y); if (lit) { glow(g, x + 3, y - 46, 17, 19, '#ffe08c', 0.85 * lit, 'lighter'); glow(g, x + 3, y - 46, 6.5, 8.5, '#fff8dc', 0.95 * lit, 'lighter') } },
    /** What shines of it, by itself, when it was painted with `later`: `front` paints what stands before it. */
    shine(g: G, eve: number, rest: boolean, x: number, y: number, fine: number, front: (at: [number, number, number, number]) => ((g: G) => void) | null) { wheel?.lit(g, x, y, { eve, calm: rest, fine, front }) },
    /** Somebody has touched the branch. */
    shake(T: number) { shook = T },
    branch(g: G, T: number, wind: number, rest: boolean) { const u = T - shook, s = (rest ? 0 : 0.035 * (wind - 0.4) + 0.012 * Math.sin(T * 1.7)) + (u < 1.6 ? 0.16 * Math.exp(-u * 2.6) * Math.sin(u * 15) : 0); g.save(); g.translate(...ROOT); g.rotate(s); put(g, branch()); g.restore() },
    /** The hollow in the rock behind the branch. */
    nook(g: G) { if (NOOK.on) put(g, hollow(), TIP[0] + 1, TIP[1] + 4) },
    moving: (T: number) => T - shook < 1.6,
    /** What was in the hat, on its way to his boots. u: 0 to 1. */
    pours(g: G, x: number, y0: number, y1: number, u: number, T: number) { const top = y0 + (y1 - y0) * clamp((u - 0.55) / 0.45), end = y0 + (y1 - y0) * clamp(u * 3.4); if (end - top < 1) return; for (const [o, w, col] of [[0, 6.4, 'rgba(70,160,190,.75)'], [-0.8, 4, 'rgba(150,222,226,.9)'], [1.1, 1.5, 'rgba(244,255,250,.95)']] as [number, number, string][]) { const P: number[][] = []; for (let i = 0; i <= 6; i++) { const v = i / 6; P.push([x + o + Math.sin(T * 21 + v * 7 + o) * 1.2 * v, top + (end - top) * v]) } ribbon(g, P, (t) => w * (0.55 + 0.45 * Math.sin(Math.PI * clamp(0.15 + t * 0.8))), col) } },
    /** The hat behind the falling water: one sees that it is there, and that it shines there. */
    behind(g: G, T: number, rest: boolean, hat: (g: G) => void) { const a = rest ? 0.98 : 0.93 + 0.06 * Math.sin(T * 1.3) + 0.03 * Math.sin(T * 7.1), x = AT.fall[0] + 6, y = AT.fall[1] * SQUASH - 22; glow(g, x, y, 34, 30, '#ffd070', 0.66 * a); glow(g, x, y, 17, 15, '#fff3c4', 0.7 * a); g.save(); g.globalAlpha = Math.min(1, 1.06 * a); hat(g); g.restore() },
  }
}
