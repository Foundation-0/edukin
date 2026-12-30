/** The mark: one letter A in three strokes; 1 = its height above the line, 0,0 = the foot of its right leg. */
import { G, clamp, curve, lerp } from './lib'
const LEG = [[-0.3643, 0.05, 0.0229], [-0.2231, -0.086, 0.0214], [-0.1292, -0.1848, 0.0214], [-0.0221, -0.2908, 0.0214], [0.0772, -0.3987, 0.0214], [0.1649, -0.4971, 0.0243], [0.237, -0.5826, 0.0314], [0.3205, -0.6986, 0.0357], [0.4008, -0.8168, 0.0371], [0.4721, -0.921, 0.0371], [0.5186, -0.99, 0.0286]]
const FOOT = [[0.2071, -0.5471, 0.0143], [0.1614, -0.45, 0.0157], [0.1054, -0.3423, 0.0171], [0.0672, -0.2615, 0.0186], [0.023, -0.1797, 0.0186], [0.0028, -0.1146, 0.0186], [0.0012, -0.0574, 0.0186], [0.0268, -0.0202, 0.0186], [0.0829, -0.0006, 0.0186], [0.1466, -0.0091, 0.0171], [0.2175, -0.0406, 0.0157], [0.2829, -0.0857, 0.0143]]
const BAR = [[-0.1671, -0.1757, 0.0143], [-0.1231, -0.1897, 0.0186], [-0.0524, -0.2155, 0.02], [0.061, -0.2471, 0.02], [0.1628, -0.2705, 0.0186], [0.2481, -0.2917, 0.0186], [0.3257, -0.2986, 0.02]]
const ways = [LEG, FOOT, BAR].map((s) => { const c = curve(s, false, 14); return c.map((p, i) => { const q = (i / (c.length - 1)) * (s.length - 1), a = Math.min(s.length - 2, Math.floor(q)); return [p[0], p[1], lerp(s[a][2], s[a + 1][2], q - a)] }) })
/** Seconds that the hand takes, with the lifts between the strokes. */
const WHEN = [[0, 0.5], [0.5, 1.05], [1.3, 1.6]]
export const MARK_TIME = 1.6
export function mark(g: G, x: number, y: number, size: number, t = 9, ink = '#1d1822') {
  g.fillStyle = ink
  ways.forEach((w, k) => { const [a, b] = WHEN[k], u = clamp((t - a) / (b - a)), n = u * u * (3 - 2 * u) * (w.length - 1); if (t <= a) return
    for (let i = 0; i < n; i++) { const p = w[i], q = w[i + 1], f = Math.min(1, n - i), l = Math.ceil((Math.hypot(q[0] - p[0], q[1] - p[1]) * size) / 0.4) || 1; for (let j = 0; j <= l; j++) { const v = (j / l) * f; g.beginPath(); g.arc(x + lerp(p[0], q[0], v) * size, y + lerp(p[1], q[1], v) * size, Math.max(0.5, (lerp(p[2], q[2], v) * size) / 2), 0, 6.3); g.fill() } } })
}
