/**
 * How the hat looks when it is not on his head: it flies, lies, hangs in a hand, or walks on four orange feet.
 * The felt is the same as on his head (man.ts), turned a little each way and kept, so that a picture of it costs nothing.
 * All places are of the picture, px.
 */
import { TAU, brushes, clamp, curve, glow, layer, poly, put, ribbon, type G, type Pic } from './lib'
import { paintHat } from './helper'
const YAWS = 12, TIP = 0.22
export function makeHatPaint() {
  const edges = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>(), blues: typeof edges = new WeakMap(), all = new Map<string, { c: HTMLCanvasElement; x: number; y: number; w: number; h: number }>(), near: typeof all = new Map(); const rests = new Map<string, [number, number]>(); let turns = 0
  const felt = (yaw: number, tip: number, roll: number) => { const a = ((Math.round((yaw / TAU) * YAWS) % YAWS) + YAWS) % YAWS, b = clamp(Math.round(tip / TIP), -4, 4), d = clamp(Math.round(roll / TIP), -4, 4), side = `${a} ${b} ${d}`; const r = rests.get(side), same = r && turns - r[1] < 5 ? r[0] + 1 : 0; if (rests.size > 60) rests.clear(); rests.set(side, [same, turns++]); /* Whoever looks closely at a hat that lies still sees it as fine as the glass. */ const art = brushes.at > 4 ? (same > 20 ? 13 : 7) : brushes.at ? (same > 20 ? 9 : 5) : 0, key = `${side} ${art}`, kept = art > 8 ? near : all; let p = kept.get(key)
    if (!p) { const s = paintHat((a / YAWS) * TAU, b * TIP, d * TIP, art), c = document.createElement('canvas'); c.width = s.w; c.height = s.h; c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(s.px), s.w, s.h), 0, 0); p = { c, x: -s.ox / s.a, y: -s.oy / s.a, w: s.w / s.a, h: s.h / s.a }; if (kept.size > (art > 8 ? 4 : 160)) kept.clear(); kept.set(key, p) } return p }
  /** A new side of it costs a millisecond or two. So those that will be wanted are painted while the title stands there, one after the other: `soon` paints the next, and says whether there are more. */
  const todo: [number, number, number][] = []; for (const a of [-0.2, 0, 0.2]) for (let i = 0; i < YAWS; i++) todo.push([(i / YAWS) * TAU, 0, a]); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (i * i + j * j < 14) todo.push([1.2, i * TIP, j * TIP])
  const soon = () => { const q = todo.pop(); if (q) felt(...q); return todo.length > 0 }
  /** One leg and its paw. Four of them are all that one sees of whoever sits under it. */
  const leg = (g: G, x: number, y: number, fx: number, fy: number, way: number, near: boolean) => {
    const c = near ? ['#a8472c', '#d06d36', '#ee9850', '#fff0d2'] : ['#7a3029', '#a8472c', '#c8652f', '#deb184']
    ribbon(g, curve([[x, y], [x + (fx - x) * 0.4 + way * 0.8, y + (fy - y) * 0.55], [fx - way * 0.4, fy - 1.2]], false, 4), () => 3.3, c[1]); ribbon(g, curve([[x - 0.6, y], [x - 0.6 + (fx - x) * 0.4 + way * 0.8, y + (fy - y) * 0.55], [fx - 0.8 - way * 0.4, fy - 1.5]], false, 4), () => 1.3, c[2])
    g.fillStyle = c[0]; g.beginPath(); g.ellipse(fx + way * 1.1, fy + 0.2, 3.5, 2, 0, 0, TAU); g.fill(); g.fillStyle = c[2]; g.beginPath(); g.ellipse(fx + way * 1, fy - 0.4, 3.1, 1.7, 0, 0, TAU); g.fill(); g.fillStyle = c[3]; g.beginPath(); g.ellipse(fx + way * 2.7, fy, 1.2, 0.9, 0, 0, TAU); g.fill() }
  return {
    soon, made: () => all.size,
    /** The hat with its middle at (x, y), where the brim lies. `k`: larger or smaller. */
    felt(g: G, x: number, y: number, yaw: number, tip = 0, roll = 0, k = 1, flat = 1) { const p = felt(yaw, tip, roll); g.drawImage(p.c, x + p.x * k, y + p.y * k * flat, p.w * k, p.h * k * flat) },
    /**
     * The hat where it lies, flies, swims or hangs by itself out in the valley. It is as grey as the stones about it; so the sun falls on it as on them, and it has a bright edge on that side (`sun` 0 to 1: how much of the day there is).
     * It is the same whether somebody wants it or not, and it never changes: it says "a hat", and nothing else.
     */
    alone(g: G, x: number, y: number, yaw: number, tip = 0, roll = 0, sun = 1, warm = 0, /** how much the sun lies on the felt itself. On the water it is as blue as on his head: grey it would be a stone there */ soft = 0.55) { const p = felt(yaw, tip, roll); let e = edges.get(p.c); if (!e) { e = document.createElement('canvas'); e.width = p.c.width; e.height = p.c.height; const q = e.getContext('2d')!; q.drawImage(p.c, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#ffeebc'; q.fillRect(0, 0, e.width, e.height); edges.set(p.c, e) }
      g.save(); g.globalAlpha *= 0.5 + 0.45 * sun; const n = p.c.width / p.w > 8 ? 0.55 : 1; g.drawImage(e, x + p.x - 0.85 * n, y + p.y - 0.95 * n, p.w, p.h); g.drawImage(e, x + p.x + 0.15 * n, y + p.y - 1.15 * n, p.w, p.h); g.restore(); g.drawImage(p.c, x + p.x, y + p.y, p.w, p.h); if (g.globalCompositeOperation === 'destination-out') return; if (soft < 0.3) { let b = blues.get(p.c); if (!b) { b = document.createElement('canvas'); b.width = p.c.width; b.height = p.c.height; const q = b.getContext('2d')!; q.drawImage(p.c, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#2f4fe0'; q.fillRect(0, 0, b.width, b.height); blues.set(p.c, b) } g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha *= 0.6; g.drawImage(b, x + p.x, y + p.y, p.w, p.h); g.restore() } g.save(); g.globalCompositeOperation = 'soft-light'; const a = g.globalAlpha; g.globalAlpha = a * soft * sun; g.drawImage(e, x + p.x, y + p.y, p.w, p.h); if (warm) { /* The sun falls straight on it. */ g.globalCompositeOperation = 'source-over'; g.globalAlpha = a * warm * (0.3 + 0.7 * sun) * 0.6; g.drawImage(e, x + p.x, y + p.y, p.w, p.h) } g.restore() },
    /**
     * It walks. (x, y): the ground under it; `up`: how high the brim is; (dx, dy) the way it goes, one long; `step` the gait, 1 is two steps; `goes` 0 to 1.
     */
    feet(g: G, x: number, y: number, up: number, dx: number, dy: number, step: number, goes: number, tip: number, roll: number) {
      const L: [number, number, number, number, number, boolean][] = []; for (let i = 0; i < 4; i++) { const f = i < 2 ? 1 : -1, s = i & 1 ? 1 : -1, ph = step * TAU + (i === 0 || i === 3 ? 0 : Math.PI), sw = Math.sin(ph) * 3.8 * goes, lift = Math.max(0, Math.cos(ph)) * 2.6 * goes, a = f * 4.1, bx = dx * a - dy * s * 4.4, by = (dy * a + dx * s * 4.4) * 0.6; L.push([x + bx * 0.72, y + by * 0.72 - up, x + bx + dx * sw, y + by + dy * sw * 0.6 - lift, Math.abs(dx) > 0.3 ? Math.sign(dx) * 0.9 : 0, by > 0]) }
      L.sort((a, b) => a[3] - b[3]); if (up > 1.5) for (const [a, b, c, d, w, near] of L) leg(g, a, b, c, d, w, near); const bob = goes * Math.abs(Math.sin(step * TAU)) * 1.1; this.felt(g, x, y - up - bob, Math.atan2(dy, dx), tip, roll) },
  }
}
void poly
