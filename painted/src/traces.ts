/** What a moving body leaves behind for a moment: scraped earth, dust, drops, rings. Only pictures: the world does not know them. Strokes follow the way that made them. */
import { TAU, clamp, fade, inPiece, ribbon, type G } from './lib'
import { ripple } from './water'
type Box = [number, number, number, number]
interface Track { p: [number, number][]; t: number; w: number; col: string; /** so far it reaches */ box: Box }
interface Wisp { x: number; y: number; vx: number; vy: number; z: number; vz: number; t: number; life: number; size: number; col: string; drop: boolean }
export function makeTraces(rnd: () => number) {
  const tracks: Track[] = [], wisps: Wisp[] = [], rings: { x: number; y: number; t: number; k: number }[] = []; let open: Track | null = null
  const round = (r: { x: number; y: number; t: number; k: number }): Box => { const k = r.k * (0.08 + 0.2 * r.t); return [r.x - 104 * k - 2, r.y - 46 * k - 2, r.x + 104 * k + 2, r.y + 46 * k + 2] }
  const EARTH: Record<string, string> = { path: '#8a6a4a', grass: '#3f7a44', tall: '#3f7a44', gravel: '#9a8870', wet: '#dff4f0' }
  return {
    /** The heels scrape: one line for as long as it lasts. */
    scrape(x: number, y: number, on: string) { if (!open) { open = { p: [], t: 0, w: 1.7, col: EARTH[on] ?? '#dff4f0', box: [1e9, 1e9, -1e9, -1e9] }; tracks.push(open); if (tracks.length > 10) tracks.shift() } const l = open.p[open.p.length - 1]; if (!l || Math.hypot(l[0] - x, l[1] - y) > 1.6) { open.p.push([x, y]); const b = open.box; b[0] = Math.min(b[0], x - 4); b[1] = Math.min(b[1], y - 5); b[2] = Math.max(b[2], x + 7); b[3] = Math.max(b[3], y + 5) } if (open.p.length > 60) open = null },
    lift() { open = null },
    clear() { tracks.length = wisps.length = rings.length = 0; open = null },
    /** Dust or blades that fly up behind the heels. (vx, vy): px/s on the picture. */
    dust(x: number, y: number, vx: number, vy: number, on: string, n = 2) { for (let i = 0; i < n && wisps.length < 40; i++) wisps.push({ x: x + (rnd() - 0.5) * 5, y: y + (rnd() - 0.5) * 2, vx: vx * (0.5 + rnd() * 0.6), vy: vy * (0.5 + rnd() * 0.6), z: 1, vz: 14 + rnd() * 22, t: 0, life: 0.35 + rnd() * 0.25, size: 1.2 + rnd() * 1.6, col: on === 'grass' || on === 'tall' ? '#cfe27a' : on === 'wet' ? '#eefcff' : '#ecd2a0', drop: false }) },
    /** Water that is thrown up; `v`: how fast somebody came in, px/s. */
    splash(x: number, y: number, vx: number, vy: number, v: number, ring = true) { const n = Math.min(9, 2 + (v / 18) | 0); for (let i = 0; i < n && wisps.length < 60; i++) { const a = rnd() * TAU; wisps.push({ x: x + Math.cos(a) * 5, y: y + Math.sin(a) * 2.6, vx: vx * 0.45 + Math.cos(a) * (12 + v * 0.22), vy: vy * 0.45 + Math.sin(a) * (6 + v * 0.1), z: 1, vz: 40 + rnd() * (30 + v * 0.5), t: 0, life: 1.4, size: 0.7 + rnd() * 0.7, col: '#f4fffb', drop: true }) } if (ring) rings.push({ x, y, t: 0, k: clamp(0.5 + v / 150, 0.5, 1.4) }) },
    ring(x: number, y: number, k = 0.6) { if (rings.length < 12) rings.push({ x, y, t: 0, k }) },
    step(dt: number) {
      for (let i = tracks.length - 1; i >= 0; i--) if ((tracks[i].t += dt) > 3) tracks.splice(i, 1)
      for (let i = wisps.length - 1; i >= 0; i--) { const w = wisps[i]; w.t += dt; w.x += w.vx * dt; w.y += w.vy * dt; if (w.drop) w.vz -= 324 * dt; else { const k = Math.exp(-dt * 4); w.vx *= k; w.vy *= k; w.vz *= k } w.z += w.vz * dt; if (w.t > w.life || w.z < 0) { if (w.drop && rings.length < 12) rings.push({ x: w.x, y: w.y, t: 0.25, k: 0.35 }); wisps.splice(i, 1) } }
      for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].t += dt * 1.15) >= 1) rings.splice(i, 1)
    },
    flying: () => wisps.length > 0,
    /** Where that is what lies on the ground now: it changes from picture to picture. */
    spots(): Box[] { return [...rings.map(round), ...tracks.filter((q) => q.p.length > 2).map((q) => q.box)] },
    /** Flat on the ground, before anybody stands on it. */
    under(g: G) { for (const r of rings) { if (!inPiece(...round(r))) continue; g.save(); g.translate(r.x, r.y); g.scale(r.k, r.k); ripple(g, 0, 0, r.t); g.restore() } for (const q of tracks) if (q.p.length > 2 && inPiece(...q.box)) for (const o of [-1.7, 1.5]) ribbon(g, q.p.map(([x, y], i) => [x + (o > 0 ? 3 : 0), y + o * 0.9 + 0.3 * Math.sin(i * 1.9 + o)]), (u) => q.w * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.03)) ** 0.6, fade(q.col, 0.62 * clamp(3 - q.t))) },
    over(g: G) { for (const w of wisps) { const a = w.drop ? 0.95 : 0.8 * (1 - w.t / w.life); { const d = w.drop ? 0.045 : 0.09; ribbon(g, [[w.x - w.vx * d, w.y - w.z - (w.vy - w.vz) * d], [w.x - w.vx * d * 0.4, w.y - w.z - (w.vy - w.vz) * d * 0.55], [w.x, w.y - w.z]], (u) => w.size * Math.sin(Math.PI * clamp(u * 0.9 + 0.05)), fade(w.col, a)) } } g.globalAlpha = 1 },
  }
}
