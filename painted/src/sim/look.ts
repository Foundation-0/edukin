/**
 * How near the player wants to be. Two fingers, the wheel or the keys take the picture in hand (two.ts); from then on it lies as they have laid it, and the eye does nothing by itself.
 * Numbers only: near.ts asks it in every step, feel.ts tells it what the fingers do. Nothing in the world and nothing in the story is decided here.
 *
 * ITS RULE, and there is only this one: WHERE THE FINGERS LEAVE THE PICTURE, THERE IT STAYS. When the child walks on the picture goes with it, just as near as it was laid (`own` in near.ts); it takes nobody's nearness away.
 * Only something great that begins, another place, or the player ends that. Whoever has left it near the ordinary one (LOOK.low to LOOK.high of it), with the child on it, has only said what is ordinary: that is their TASTE, and it is kept.
 *
 *   look.grab(a, b)  look.pull(a, b)  look.free(t)     two points of the glass, css px (or one: then it is only moved)
 *   look.turn(x, y, k)                                 k times nearer about that point of the glass: wheel and keys
 *   look.home()                                        back to the ordinary distance, and the ordinary one is as it was at first
 *   look.on      somebody holds the picture, or looks at something
 *   look.held    fingers are on it
 *   look.taste   so many times nearer than NEAR says one would like to stand
 */
import { clamp } from '../lib'
import { PLACES, whereIs } from '../regions'
/** `near`, `far`: so near and so far it goes, against the wide glass; `whole`: and never so far that a place would lie on the glass much smaller than whole; `fills`: nor so far that more than the rest of the glass, above and below a cave, would be nothing but dark; `low`, `high`: what is still ordinary; `most`: and nearer than this nothing is, however near the eye itself has come just then; `walks`: px of the picture the child has to go before the picture goes with it; `lost`: so many when it is not on the glass at all; `tau`: s in which a push dies away; `wheel`: how fast wheel and keys are followed, 1/s; `rest`: s after the last turn of the wheel; `rim`: how much of a pull beyond the end still counts. */
export const LOOK = { near: 4, far: 0.5, whole: 0.88, fills: 0.7, low: 0.75, high: 1.4, most: 1.66, walks: 12, lost: 6, tau: 0.13, wheel: 13, rest: 0.3, rim: 0.28, edge: 14 }
export type Spot = [x: number, y: number]
export interface Look { on: boolean; held: boolean; taste: number; z: number; x: number; y: number; /** a new taste has been found: who keeps it asks for this once */ fresh: boolean
  /** The picture as it lies now: css px for a px of the world when z is 1, and how much of the world is on the glass then. */ fit(zoom: number, W: number, H: number): void
  begin(z: number, x: number, y: number): void; grab(a: Spot, b?: Spot): void; pull(t: number, a: Spot, b?: Spot): void; free(t: number): void; turn(x: number, y: number, k: number): void; home(): void; off(): void
  /** once in every step while it is on. `me`: the child; `walks`: it goes by its own wish, px in this step; `ordinary`: how near the eye would be by itself. False: it is over, the eye may come back. */
  step(dt: number, me: { x: number; y: number }, walks: number, ordinary: number): boolean }
/** The corner of a window of this size that lies on the place, as near as can be to (x, y). A place that is smaller than the window lies in its middle. */
export const within = (place: number, x: number, y: number, VW: number, VH: number): Spot => { const { x: x0, w: W, h: H, top: T } = PLACES[place]; return [VW > W - 1.5 ? x0 + (W - VW) / 2 : clamp(x, x0, x0 + W - VW - 1.5), VH > H - T - 1.5 ? (T + H - VH) / 2 : clamp(y, T, H - VH - 1.5)] }
/** So far away one may go from this place when so much of the world is on the glass at the ordinary distance. */
export const farthest = (place: number, W: number, H: number) => { const p = PLACES[place]; const a = W / p.w, b = H / (p.h - p.top); return clamp(Math.max(LOOK.whole * Math.min(a, b), place ? LOOK.fills * b : 0), LOOK.far, 1) }
export function makeLook(): Look {
  let zoom = 1.5, W = 256, H = 549, two = false, d0 = 1, lz0 = 0, /** the place of the world that is held, and where on the glass it is held */ gx = 0, gy = 0, sx = 0, sy = 0, vz = 0, vx = 0, vy = 0, lz = 0, to = 0, wheel = false, still = 0, gone = 0, told = false, trail: [number, number, number, number][] = []
  let L0 = Math.log(LOOK.far); const L1 = Math.log(LOOK.near), soft = (v: number) => (v < L0 ? L0 + (v - L0) * LOOK.rim : v > L1 ? L1 + (v - L1) * LOOK.rim : v)
  /** The held place comes to lie under the holding point. */
  const lay = () => { q.z = Math.exp(lz); const k = zoom * q.z; [q.x, q.y] = within(at, gx - sx / k, gy - sy / k, W / q.z, H / q.z) }
  const hold = (x: number, y: number) => { const k = zoom * q.z; sx = x; sy = y; gx = q.x + x / k; gy = q.y + y / k }
  const middle = (a: Spot, b?: Spot): Spot => (b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a), apart = (a: Spot, b: Spot) => Math.max(24, Math.hypot(a[0] - b[0], a[1] - b[1]))
  const starts = () => { vz = vx = vy = 0; still = gone = 0; told = false; wheel = false }
  /** Is this still the ordinary distance, only a little to the taste of whoever plays? Asked once, when the picture has come to rest or the child goes on. */
  const judge = (me: { x: number; y: number }, ordinary: number): boolean => { if (told) return false; told = true; const t = (q.taste * q.z) / ordinary, m = LOOK.edge + 8; if (t < LOOK.low * 0.98 || t > LOOK.high * 1.02 || (q.z > LOOK.most * q.taste && t > q.taste * 1.04) || !(me.x > q.x + m && me.x < q.x + W / q.z - m && me.y - 20 > q.y + m && me.y < q.y + H / q.z - m)) return false; const v = clamp(Math.abs(t - 1) < 0.04 ? 1 : t, LOOK.low, LOOK.high); if (v !== q.taste) { q.taste = v; q.fresh = true } return true }
  let at = 0
  const q: Look = { on: false, held: false, taste: 1, z: 1, x: 0, y: 0, fresh: false, fit(z, w, h) { zoom = z; W = w; H = h },
    begin(z, x, y) { if (!q.on) { q.on = true; q.z = z; q.x = x; q.y = y; lz = to = Math.log(z); at = whereIs(x + W / z / 2); L0 = Math.log(farthest(at, W, H)); hold((W * zoom) / 2, (H * zoom) / 2); starts() } },
    grab(a, b) { starts(); q.held = true; two = !!b; if (b) { d0 = apart(a, b); lz0 = lz } trail = []; hold(...middle(a, b)) },
    pull(t, a, b) { if (!q.held) return; if (b && two) lz = soft(lz0 + Math.log(apart(a, b) / d0)); [sx, sy] = middle(a, b); lay(); trail.push([t, lz, sx, sy]); if (trail.length > 12) trail.shift() },
    free(t) { if (!q.held) return; q.held = false; to = lz; const a = trail.find((e) => e[0] > t - 0.09), b = trail[trail.length - 1]; if (a && b && b[0] > a[0] && t - b[0] < 0.05) { const d = b[0] - a[0]; vz = clamp((b[1] - a[1]) / d, -5, 5); vx = clamp((b[2] - a[2]) / d, -1600, 1600); vy = clamp((b[3] - a[3]) / d, -1600, 1600) } },
    turn(x, y, k) { if (q.held) return; if (!wheel) { vz = vx = vy = 0; to = lz } hold(x, y); wheel = true; still = gone = 0; told = false; to = clamp(to + Math.log(k), L0, L1) },
    home() { q.on = false; q.held = false; if (q.taste !== 1) { q.taste = 1; q.fresh = true } }, off() { q.on = q.held = false },
    step(dt, me, walks, ordinary) { gone = q.held ? 0 : gone + walks
      if (!q.held) { if (wheel) { lz += (to - lz) * (1 - Math.exp(-dt * LOOK.wheel)); if (Math.abs(to - lz) < 0.002) lz = to; lay() } else {
          // What the fingers gave it dies away, and it never swings. A pull beyond the end comes back as softly.
          const e = Math.exp(-dt / LOOK.tau); lz += vz * dt; vz *= e; sx += vx * dt; sy += vy * dt; vx *= e; vy *= e; const end = clamp(lz, L0, L1); if (lz !== end) { lz += (end - lz) * (1 - Math.exp(-dt * 11)); vz *= Math.exp(-dt * 20); if (Math.abs(lz - end) < 0.0015) lz = end } lay(); hold(sx, sy) }
        still = wheel ? still + dt : Math.abs(vz) < 0.05 && Math.hypot(vx, vy) < 8 && lz >= L0 && lz <= L1 ? still + dt : 0
        if (still > (wheel ? LOOK.rest : 0.02) && judge(me, ordinary)) { q.on = false; return false } }
      const m = LOOK.edge, on = me.x > q.x + m && me.x < q.x + W / q.z - m && me.y > q.y + m && me.y - 14 < q.y + H / q.z - m
      if (!q.held && gone > (on ? LOOK.walks : LOOK.lost)) { judge(me, ordinary); q.on = false; return false } return true } }
  return q }
