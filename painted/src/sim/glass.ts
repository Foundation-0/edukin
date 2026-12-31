/**
 * The glass: which piece of the world one sees. Numbers only, so that the keeper of the wish (wish.ts) knows it as well as the picture does,
 * and a test without a picture too. In px of the picture, not of the ground.
 *
 *   const eye = makeEye(); eye.fit(vw, vh)      so much of the world the glass shows
 *   eye.step(dt, x, y, vx, vy, calm)            once in every step; (x, y) the child, (vx, vy) its speed on the picture
 *   eye.x, eye.y                                the corner at the upper left
 */
import { PLACES, whereIs } from '../regions'
import { clamp, lerp, sm } from '../lib'
/** Where the eye would rest if the child stood there. */
export const rests = (x: number, y: number, VW: number, VH: number): [number, number] => { const { x: x0, w: W, h: H, top: TOP } = PLACES[whereIs(x)]; return [VW > W ? x0 + (W - VW) / 2 : clamp(x - VW / 2, x0, x0 + W - VW - 1.5), /* Where the whole place is lower than the glass it lies in the middle. */ x0 && VH > H - TOP ? (TOP + H - VH) / 2 : clamp(y - 12 - VH * (0.5 + lerp(VW > VH ? 0.24 : 0.19, x0 ? 0.19 : 0.1, sm(560, 740, y))), TOP, Math.max(x0 ? TOP : 0, H - VH - 1.5))] }
export interface Eye { /** What it should not lose, in px of the picture: it goes a little to that side, as long as the child stays well on it. */ want: [number, number] | null; x: number; y: number; VW: number; VH: number; fit(vw: number, vh: number): void; snap(): void; step(dt: number, x: number, y: number, vx: number, vy: number, calm?: boolean): void; /** Is this place on the glass, with so much to spare? */ sees(x: number, y: number, spare?: number): boolean; /** And would it be if the child stood still where it is? */ keeps(x: number, y: number, spare?: number): boolean }
export function makeEye(): Eye {
  let snap = true, was = 0; const v = { x: 0, y: 0, vx: 0, vy: 0, wx: 0, wy: 0, tx: 0, ty: 0, dx: 0, dy: 0 }; let calm0: [number, number] = [0, 0]
  const holds = ([tx, ty]: [number, number], x: number, y: number): [number, number] => { const q = e.want; if (!q || Math.hypot(q[0] - x, q[1] - y) > 260) return [tx, ty]; const { x: x0, w: W, h: H, top: TOP } = PLACES[whereIs(x)], X = clamp(clamp(tx, q[0] + 22 - e.VW, q[0] - 22), x + 34 - e.VW, x - 34), Y = clamp(clamp(ty, q[1] + 26 - e.VH, q[1] - 26), y + 40 - e.VH, y - 64); return [e.VW > W ? tx : clamp(X, x0, x0 + W - e.VW - 1.5), clamp(Y, TOP, Math.max(TOP, H - e.VH - 1.5))] }
  const e: Eye = { want: null, x: 0, y: 0, VW: 256, VH: 549,
    fit(vw, vh) { if (vw === e.VW && vh === e.VH) return; e.VW = vw; e.VH = vh; snap = true }, snap() { snap = true },
    step(dt, x, y, vx, vy, calm = false) {
      if (snap) v.wx = v.wy = 0; const k = 1 - Math.exp(-dt * 2.4); v.wx += (vx - v.wx) * k; v.wy += (vy - v.wy) * k; calm0 = holds(rests(x, y, e.VW, e.VH), x, y)
      const at = whereIs(x), { x: x0, w: W, h: H, top: TOP } = PLACES[at]; if (at !== was) { was = at; snap = true; v.wx = v.wy = 0 }
      const [tx, ty] = holds(rests(x + (calm ? 0 : v.wx * 0.35), y + (calm ? 0 : v.wy * 0.35), e.VW, e.VH), x, y)
      if (snap) { v.x = v.tx = tx; v.y = v.ty = ty; v.vx = v.vy = v.dx = v.dy = 0; snap = false } else {
        // It goes with the child, not after it: the speed of the aim counts too. So the child stays where the finger thinks it is.
        const q = 1 - Math.exp(-dt * 7); v.dx += ((tx - v.tx) / dt - v.dx) * q; v.dy += ((ty - v.ty) / dt - v.dy) * q; v.tx = tx; v.ty = ty
        const K = 4.6; v.vx += ((tx - v.x) * K * K + 2 * K * (v.dx - v.vx)) * dt; v.vy += ((ty - v.y) * K * K + 2 * K * (v.dy - v.vy)) * dt; v.x += v.vx * dt; v.y += v.vy * dt }
      e.x = e.VW > W ? v.x : clamp(v.x, x0, x0 + W - e.VW - 1.5); e.y = x0 && e.VH > H - TOP ? ty : clamp(v.y, TOP, Math.max(x0 ? TOP : 0, H - e.VH - 1.5)) },
    sees: (x, y, s = 0) => x > e.x + s && x < e.x + e.VW - s && y > e.y + s && y < e.y + e.VH - s,
    keeps: (x, y, s = 0) => x > calm0[0] + s && x < calm0[0] + e.VW - s && y > calm0[1] + s && y < calm0[1] + e.VH - s }
  return e
}
