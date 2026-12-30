/**
 * The round close view: a small thing of the world, large, 80 percent of the screen wide. One at a time.
 *
 *   open(paint, onMove?, onTap?, { from?, rim?, shut? })   close()   isOpen()   grown()
 *
 * All in a space of its own: (0, 0) is the middle, y goes down, and the round reaches to 100 on every side (one unit is
 * about one of the world, 1.5 px of a phone). What is outside of the round is cut off.
 * paint(g, t, still)      once for each picture while it is open; t: seconds since it opened; still: nothing may move by itself.
 * onMove(x, y, how)       the finger in the round: how is 'down', then 'move' as often as it moves, then 'up' (also when it slipped out).
 *                         'over': a mouse passes over it and presses nothing.
 * onTap(x, y)             it was only a short touch, and stayed in its place. Comes after 'up'.
 * from: the place in the world that it grows out of. rim: another frame than stone. shut: is called once when it closes.
 * A touch outside of the round closes it, and does nothing else.
 */
import { G, Pic, TAU, clamp, curve, fade, glow, layer, lerp, poly, put, ribbon, rng, sm } from './lib'
export type Paint = (g: G, t: number, still: boolean) => void
export type OnMove = (x: number, y: number, how: 'down' | 'move' | 'up' | 'over') => void
export type OnTap = (x: number, y: number) => void
export interface More { from?: readonly [number, number]; rim?: Pic; shut?: () => void }
let now: { paint: Paint; onMove?: OnMove; onTap?: OnTap; o: More; t: number } | null = null, to = 0, on = 0, stone: Pic | null = null
/** Where it lay in the last picture: its middle in the world, and how large one unit is. */
let mx = 0, my = 0, ms = 1, down: { x: number; y: number; t: number; far: boolean } | null = null
export const open = (paint: Paint, onMove?: OnMove, onTap?: OnTap, o: More = {}) => { if (now && to) now.o.shut?.(); now = { paint, onMove, onTap, o, t: 0 }; to = 1; down = null }
export const close = () => { if (!to) return; to = 0; if (down) { now?.onMove?.(down.x, down.y, 'up'); down = null } now?.o.shut?.() }
export const isOpen = () => to > 0
/** How far it is open, 0 to 1; and how large it is painted of what it will be. */
export const amount = () => on, grown = () => 0.12 + 0.88 * sm(0, 1, on)

// ---------- for the page
/** Where a place of the round lies in the world. */
export const at = (x: number, y: number): [number, number] => [mx + x * ms, my + y * ms]
export const step = (dt: number, still: boolean) => { if (!now) return; now.t += dt; on = clamp(on + (to ? dt / (still ? 0.25 : 0.55) : -dt / 0.35)); if (!to && on <= 0) now = null }
/** The finger, in places of the world. True: it belongs to the close view, and nobody else shall ask about it. */
export const finger = (how: 'down' | 'move' | 'up' | 'over', wx: number, wy: number): boolean => {
  if (how === 'down') {
    if (!to || !now) return false
    const x = (wx - mx) / ms, y = (wy - my) / ms; if (on > 0.3 && Math.hypot(x, y) > 106) { close(); return true }
    if (on > 0.6) { down = { x, y, t: now.t, far: false }; now.onMove?.(x, y, 'down') } return true
  }
  if (how === 'over' && now && to) { const x = (wx - mx) / ms, y = (wy - my) / ms; if (Math.hypot(x, y) < 100) now.onMove?.(x, y, 'over'); return true }
  if (!down || !now) return false
  const x = (wx - mx) / ms, y = (wy - my) / ms, d = down, l = Math.hypot(x, y), k = l > 100 ? 100 / l : 1
  if (how === 'move') { if (Math.hypot(x - d.x, y - d.y) > 8) d.far = true; now.onMove?.(x * k, y * k, 'move'); return true }
  down = null; now.onMove?.(x * k, y * k, 'up'); if (!d.far && now.t - d.t < 0.6) now.onTap?.(d.x, d.y); return true
}
/** (ox, oy, w, h): the part of the world that the screen shows. */
export const draw = (g: G, ox: number, oy: number, w: number, h: number, still: boolean) => {
  if (!now || on < 0.004) return
  const k = sm(0, 1, on), [fx, fy] = now.o.from ?? [ox + w / 2, oy + h / 2]
  mx = lerp(fx, ox + w / 2, k); my = lerp(fy, oy + h / 2, k); ms = Math.min(w, h) * (w > h ? 0.0036 : 0.004) * grown()
  g.save(); const m = g.getTransform(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.56 * k; g.fillStyle = '#080e2a'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.setTransform(m)
  g.globalAlpha = Math.min(1, k * 3); g.translate(mx, my); g.scale(ms, ms)
  g.save(); g.beginPath(); g.arc(0, 0, 101, 0, TAU); g.clip(); now.paint(g, now.t, still); g.restore(); g.globalAlpha = Math.min(1, k * 3)
  put(g, now.o.rim ?? (stone ??= stoneRim())); g.restore()
}
/** A round window broken through stone: cut pieces, their inner edge in the light. */
const stoneRim = () => layer(-128, -128, 256, 256, (g) => {
  const r = rng(41), n = 19, C = ['#2b4274', '#3a598a', '#4c78a0', '#24386a', '#5c8dac'], at = (a: number, k: number) => [Math.cos(a) * k, Math.sin(a) * k], cut: number[] = []
  for (let i = 0; i < n; i++) cut.push(((i + (r() - 0.5) * 0.62) / n) * TAU); cut.push(cut[0] + TAU)
  // Its shadow on the world behind it, and the dark seams between the pieces.
  g.beginPath(); g.arc(0, 0, 113, 0, TAU); g.arc(0, 0, 100, 0, TAU, true); g.fillStyle = '#1b2a5c'; g.fill()
  for (let i = 0; i < n; i++) {
    const a = cut[i] + 0.006, b = cut[i + 1] - 0.006, i0 = 97 + r() * 3, i1 = 97 + r() * 3, o0 = 112 + r() * 9, o1 = 112 + r() * 9, m = lerp(a, b, 0.35 + r() * 0.3), om = 115 + r() * 9, c = C[(r() * C.length) | 0], up = -Math.sin(m) * 0.62 - Math.cos(m) * 0.5
    const P = [at(a, i0), at(m, 97.4), at(b, i1), at(b, o1), at(m, om), at(a, o0)]; poly(g, P, c)
    // Three faces: the side that looks inward takes the light of the picture, the outer one the light from the upper left.
    poly(g, [at(a, i0), at(m, 97.4), at(b, i1), at(b, i1 + 4.6), at(m, 102.4 + r() * 2), at(a, i0 + 3.4)], fade('#a9d4d0', 0.5)); poly(g, [at(a, i0), at(m, 97.4), at(b, i1), at(b, i1 + 1.3), at(m, 98.9), at(a, i0 + 1.1)], fade('#eefbe8', 0.75))
    if (up > 0) poly(g, [at(a, o0), at(m, om), at(b, o1), at(b, o1 - 4), at(m, om - 5.5), at(a, o0 - 3)], fade('#bfe0d6', 0.2 + 0.42 * up)); else poly(g, [at(a, o0), at(m, om), at(b, o1), at(b, o1 - 6), at(m, om - 6), at(a, o0 - 5)], fade('#0c1540', 0.4))
    for (let j = 0; j < 3; j++) { const q = 104 + r() * 7, s = a + 0.03 + r() * (b - a) * 0.5; ribbon(g, curve([at(s, q), at(s + 0.05, q + 0.6), at(s + 0.1 + r() * 0.06, q)], false, 4), 0.9 + r(), fade(r() < 0.5 ? '#7fb3bd' : '#16225a', 0.4)) }
  }
  glow(g, -70, -70, 26, 18, '#dff5e6', 0.12)
})
