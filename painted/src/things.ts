/** Things that someone has left: a boat of bark, a tin cup, a red cloth tied to a birch. */
import { G, Pic, TAU, clamp, curve, fade, glow, layer, poly, put, ribbon } from './lib'
let hull: Pic | null = null, wake: Pic | null = null, tin: Pic | null = null, rag: Pic[] = []
/** The boat turns slowly on the quiet side of the pool; the water has never taken it down the brook. */
export const boat = (g: G, t: number) => {
  hull ??= layer(-11, -20, 24, 26, (q) => {
    poly(q, curve([[-9, -1], [-7, 3], [0, 4.6], [7, 3], [10, -1.6], [5, -0.4], [-4, 0]], true, 4), '#5b3f3a'); poly(q, curve([[-9, -1.4], [-4, 1.4], [4, 1.2], [10, -2], [4, -1.6], [-4, -1.4]], true, 4), '#a9785a'); ribbon(q, [[-8, -1.3], [0, 0.3], [9, -1.8]], 0.7, '#e0b382')
    ribbon(q, [[0, 0], [0.6, -9], [0.4, -17]], (v) => 1.1 - 0.4 * v, '#6d4d42'); poly(q, curve([[0.8, -17], [8, -11], [7, -4.4], [0.8, -3.4], [3, -10]], true, 5), '#7db548'); poly(q, curve([[0.8, -16.6], [6, -11], [2.6, -9.6]], true, 4), '#c6e07a'); ribbon(q, curve([[0.9, -16.4], [4.6, -10], [5.6, -4.8]], false, 4), 0.5, '#4b8a4c')
  }); wake ??= layer(-16, -5, 32, 11, (q) => { ribbon(q, curve([[-12, 1], [0, 4], [13, 0]], false, 6), (v) => 1.4 * Math.sin(Math.PI * v), fade('#ffffff', 0.7)); q.fillStyle = fade('#0f4a78', 0.35); q.beginPath(); q.ellipse(0.5, 1.6, 10, 2.6, 0, 0, TAU); q.fill() })
  const x = 402 + 5 * Math.sin(t * 0.21), y = 474 + 2.4 * Math.sin(t * 0.31 + 1), a = 0.07 * Math.sin(t * 1.3) + 0.03 * Math.sin(t * 2.1)
  put(g, wake, x, y); g.save(); g.translate(x, y); g.rotate(a); put(g, hull); g.restore()
}
export const cup = (g: G) => {
  tin ??= layer(-9, -11, 20, 16, (q) => {
    glow(q, 2, 2, 9, 3, '#12303a', 0.5); q.strokeStyle = '#6f8796'; q.lineWidth = 1.1; q.beginPath(); q.ellipse(4.6, -3.2, 2.5, 2.4, 0, 0, TAU); q.stroke()
    poly(q, [[-4.2, -7], [4, -7], [3.5, 1], [-3.7, 1]], '#8fa9b4'); poly(q, [[-4.2, -7], [-1.4, -7], [-1.6, 1], [-3.7, 1]], '#d5e2df'); poly(q, [[2, -7], [4, -7], [3.5, 1], [1.8, 1]], '#5f7c90'); q.fillStyle = '#e9f0e6'; q.beginPath(); q.ellipse(-0.1, -7, 4.1, 1.5, 0, 0, TAU); q.fill(); q.fillStyle = '#3f86a4'; q.beginPath(); q.ellipse(0, -6.7, 3.2, 1, 0, 0, TAU); q.fill(); ribbon(q, [[-3.8, -2.6], [0, -2.2], [3.7, -2.6]], 0.8, '#c65a48')
  }); put(g, tin, 497, 478)
}
/** The cloth points where the wind goes, and hangs when it is still. */
export const cloth = (g: G, x: number, y: number, u: number, t: number) => {
  if (!rag.length) for (let k = 0; k < 6; k++) rag.push(layer(-5, -9, 34, 32, (q) => {
    const s = k / 5, L: number[][] = [], M: number[][] = []; for (let j = 0; j <= 10; j++) { const v = j / 10, a = 1.42 - s * 1.15 * (0.5 + 0.5 * v) + 0.3 * Math.sin(v * 6 - k * 1.7) * v, d = 19 * v; const X = 2 + Math.cos(a) * d, Y = Math.sin(a) * d, w = 2 + 1.7 * v; L.push([X + Math.sin(a) * w, Y - Math.cos(a) * w]); M.unshift([X - Math.sin(a) * w, Y + Math.cos(a) * w]) }
    poly(q, L.concat(M), '#b8433f'); poly(q, L.concat(L.map(([a, b], i) => [(a + M[10 - i][0]) / 2, (b + M[10 - i][1]) / 2]).reverse()), '#e2664e'); ribbon(q, L.slice(0, 7), 0.6, '#ffab84'); poly(q, curve([[-3.6, -2.6], [3.4, -3.2], [3.6, 1.6], [-3.4, 2]], true, 4), '#c94f45'); ribbon(q, [[-3.4, -1.6], [3.2, -2.2]], 0.9, '#f08a68')
  }))
  put(g, rag[clamp((u * 1.2 + 0.09 * Math.sin(t * 5 + x)) * 6, 0, 5) | 0], x + 1.6, y - 33)
}
