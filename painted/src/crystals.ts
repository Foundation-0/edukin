/**
 * The crystals in the cave, as one plays them: the finger, what is seen and heard of it, Fernip's help, what is remembered, and the opening of the arch.
 * The law itself is sing.ts. main.ts asks: down, move, up (the finger), step (time), behind, things, shine (the picture), hides (where nobody shall rest), leave (on the way out).
 */
import { G, TAU, clamp, curve, fade, glow, lerp, mix, poly, put, ribbon, rng, sm, type Pic } from './lib'
import { FLOOR, HANG, HUE, WIDE, drawGem, lipPic, paintGem, type Gem, type GemPic } from './gems'
import { ART, closeArt, handMark, lightArt } from './wallart'
import { ARCH, DONE, GONE, drawArch, inHole, lastStone } from './arch'
import { HAND, LONG, Q, makeSong, pitch } from './sing'
import * as sound from './sound'
import * as closeup from './closeup'
import { say } from './band'
import { keep, recall } from './memory'
/** What is used of those who live here. */
interface Who { x: number; y: number; here: number; path: unknown[]; hop: unknown; act: string; mood: string; look: any; mind: number; to: string; face: number }
export interface World { /** Fernip says something, if it is here. */ tell: (lines: string[]) => void; hero: Who; kin: Who[]; pip: Who; send: (b: any, x: number, y: number, speed: number) => boolean; can: (x: number, y: number) => boolean; lookAt: (x: number, y: number) => void; walkers: (g: G) => void; stair: (g: G) => void; /** The child has only just come in. */ fresh: () => boolean }
const PINK = 0, GOLD = 1, TEAL = 2, RIGHT = FLOOR[0].length - HANG[GOLD].length
/** Whose length is whose: the hanging pink one is as long as the teal one on the floor, the hanging teal one as the pink one. */
const TWIN = [1, -1, 2]
/** Where all look when something hums: up to the three. h: how high. */
const ABOVE = { x: 503, y: 386, h: 120 }
/** How far the free part leans at its widest. A short one leans more, but its tip goes less far. */
const wide = (free: number) => 0.05 + 2.7 / free
export const makeCrystals = (w: World) => {
  const song = makeSong(FLOOR.map((m) => m.length), HANG.map((m) => m.length)), S = song.voices, H = song.answers, die = rng(31)
  let pics: GemPic[] | null = null, lip: Pic | null = null, T = 0, finger = -1, handX = 0, tries = 0, helped = 0, bright = 0, place = 0, open = recall().arch ? 99 : 0, touched = false, stir = 0, soon = 0, violet = 0, pulse = 0
  /** How far a hanging one swings after a tap, for the eye. */
  const nudge = HANG.map(() => 0)
  /** The arch is waking: nothing small is opened before it, and nobody has to look for it. */
  const scene = () => soon > 0 || (open > 0 && open < DONE)
  const rise = HANG.map(() => 0), chime = HANG.map(() => 0), echo = FLOOR.map(() => 0), struck = FLOOR.map(() => 9), grains: { x: number; y: number; v: number; t: number; r: number; end: number }[] = [], stone = { x: ARCH[0] + 6, y: ARCH[1] + 22, turn: 0, x0: 0, y0: 0 }
  /** Fernip's help, one small deed at a time. */
  let deed: { kind: 'pat' | 'reach' | 'high'; i: number; t: number; at: boolean; on: boolean } | null = null
  // What sang once goes on singing. If the page was closed in the very moment before the arch opened, it opens now.
  H.forEach((a, i) => { a.lit = recall().arch || recall().lit.includes(i); rise[i] = a.lit ? 1 : 0 }); touched = H.some((a) => a.lit); if (!open && H.every((a) => a.lit)) soon = 1.5
  const dust = (n: number) => { for (let i = 0; i < n && grains.length < 46; i++) { const roof = i % 3 !== 0, x = roof ? 462 + die() * 82 : 455 + die() * 90; grains.push(roof ? { x, y: 214 + die() * 5, v: 0, t: -die() * 0.35, r: 0.5 + die() * 0.7, end: 386 + die() * 34 } : { x, y: 300 + die() * 60, v: 0, t: -die() * 0.3, r: 0.4 + die() * 0.5, end: 388 + die() * 20 }) } }
  /** Whether somebody who stands here hides a crystal. */
  const before = (m: Gem, x: number, y: number) => Math.abs(x - m.x) < 21 && y > m.y - 6 && y < m.y + 42
  const hides = (x: number, y: number) => FLOOR.some((m) => before(m, x, y))
  /** Whoever stands too near goes aside, and looks up. */
  const aside = (m: Gem) => { for (const b of [w.hero, ...w.kin]) {
    if (b.here !== 1 || b.hop || (deed && b === w.pip)) continue; const near = (x: number, y: number) => Math.hypot(x - m.x, (y - m.y) * 1.15) < 30 || before(m, x, y), end = (b.path[b.path.length - 1] as { x: number; y: number }) ?? b
    if (b !== w.hero) { b.mind = Math.max(b.mind, 1.8); b.look = ABOVE; b.to = '' }
    if (!near(end.x, end.y)) { if (!b.path.length) { if (b === w.hero) w.lookAt(ABOVE.x, ABOVE.y - 60); else { b.act = 'listen'; b.mood = 'wonder' } } continue }
    let best: number[] | null = null, c0 = 1e9; for (const s of [-1, 1]) for (const q of [32, 38, 46, 56, 70]) for (const dy of [-10, 0, 8, 18, 30]) { const x = m.x + s * q, y = m.y + dy; if (!w.can(x, y) || near(x, y)) continue; let c = Math.hypot(x - b.x, y - b.y) + (hides(x, y) ? 60 : 0); for (const o of [w.hero, ...w.kin]) { const e = (o.path[o.path.length - 1] as { x: number; y: number }) ?? o; if (o !== b && o.here === 1 && Math.hypot(e.x - x, (e.y - y) * 1.3) < 26) c += 50 } if (c < c0) { c0 = c; best = [x, y] } }
    if (best) w.send(b, best[0], best[1], 84) } }
  /** Where the hand glows on violet, a hand near it is a hand on it: 14 px of a phone on both sides. */
  const heightOf = (i: number, y: number) => { const h = clamp(FLOOR[i].y - y, 0, FLOOR[i].length - 4); return i === 0 && place > 0 && !H[GOLD].lit && Math.abs(h - RIGHT) < 9 ? RIGHT : h }
  const strike = (i: number, hand: number) => { song.touch(i, hand); struck[i] = 0; dust(9); stir = Math.max(stir, open > 0 ? 0 : 0.35) }
  const stopDeed = () => { if (deed) { if (deed.on) song.lift(deed.i); deed = null; w.pip.act = 'stand' } }

  // ---------- the finger
  const down = (x: number, y: number, zoom: number): boolean => {
    const half = 24 / zoom; let best = -1, bd = half; 
    FLOOR.forEach((m, i) => { const d = Math.abs(x - m.x); if (d < bd && y < m.y + 9 && y > m.y - m.length - 13) { bd = d; best = i } })
    if (best >= 0) { stopDeed(); finger = best; handX = x; touched = true; strike(best, heightOf(best, y)); aside(FLOOR[best]); if (!best && !H[GOLD].lit && ++violet >= 3 && !place) place = 0.01; return true }
    bd = half; HANG.forEach((m, i) => { const d = Math.abs(x - m.x); if (d < bd && y > m.y - 12 && y < m.y + m.length + 14) { bd = d; best = i } })
    // One that hangs gives a small swing and its own note; and the one of the same length on the floor stirs. For gold there is none.
    if (best >= 0) { stopDeed(); song.pluck(best); nudge[best] = 1; chime[best] = Math.max(chime[best], 0.7); if (TWIN[best] >= 0) echo[TWIN[best]] = 1; dust(5); tries++; touched = true; return true }
    if ((x > ART[0] - 20 && x < 620 && y > ART[1] - 62 && y < ART[1] + 12) || (x > 516 && x < 620 && y >= ART[1] + 12 && y < 346)) { if (scene()) { w.lookAt(ARCH[0], ARCH[1] - 20); return true } const c = closeArt(w.walkers); closeup.open(c.paint, c.onMove, undefined, { from: [ART[0] + 12, ART[1] - 24] }); return true }
    if (inHole(x, y)) { if (open > 0) { if (open < GONE || w.fresh()) { w.lookAt(ARCH[0], ARCH[1] - 20); return true } w.send(w.hero, ARCH[0], ARCH[1] + 9, 52); return true } stir = 1.6; dust(6); sound.knock(0.5, 84); w.lookAt(ARCH[0], ARCH[1] - 20); return true }
    return false
  }
  const move = (x: number, y: number) => { if (finger >= 0) { handX = x; song.slide(finger, heightOf(finger, y)) } }
  const up = () => { if (finger < 0) return; song.lift(finger); if (!finger && place > 0 && !H[GOLD].lit) pulse = 1; finger = -1; tries++ }

  // ---------- help comes after tries, never by the clock
  const help = () => {
    tries = 0; const easy = [TEAL, PINK].find((j) => !H[j].lit)
    if (easy !== undefined) { deed = { kind: 'pat', i: TWIN[easy], t: 0, at: false, on: false }; return }
    const n = helped++; if (n === 0) deed = { kind: 'reach', i: 1, t: 0, at: false, on: false }; else if (n === 1) bright = 0.01; else { deed = { kind: 'high', i: 0, t: 0, at: false, on: false }; if (n > 2) place = Math.max(place, 0.01) }
  }
  const doDeed = (dt: number) => {
    const d = deed!, m = FLOOR[d.i], p = w.pip, here = p.here === 1; d.t += dt; if (here) { p.mind = Math.max(p.mind, 2); p.to = '' }
    if (!d.at) { // First it goes there. If there is no Fernip here, a small light does it.
      if (here && d.t - dt === 0) { const s = [-1, 1].map((q) => [m.x + q * 15, m.y + 2]).filter(([x, y]) => w.can(x, y)).sort((a, b) => Math.abs(a[0] - p.x) - Math.abs(b[0] - p.x))[0]; if (s) w.send(p, s[0], s[1], 78) }
      if (!here || (!p.path.length && !p.hop && d.t > 0.1) || d.t > 6) { d.at = true; d.t = 0; if (here) { p.act = d.kind === 'pat' ? 'ask' : 'stretch'; p.look = { x: m.x, y: m.y, h: d.kind === 'pat' ? 14 : 34 }; p.face = m.x > p.x ? 0.15 : Math.PI - 0.15 } aside(m) } return
    }
    const from = d.kind === 'pat' ? 0.5 : here ? 1.9 : 0.4, to = from + (d.kind === 'pat' ? 0.15 : d.kind === 'reach' ? 1.5 : 2.6)
    if (!d.on && d.t >= from && d.t < to) { d.on = true; strike(d.i, d.kind === 'pat' ? 12 : d.kind === 'reach' ? 26 : 27) }
    if (d.on && d.t >= to) { d.on = false; song.lift(d.i); d.t = Math.max(d.t, to); if (here) { p.act = d.kind === 'high' ? 'ask' : 'stand'; p.look = w.hero; p.mind = 2.4 } }
    if (d.t > to + 1.2) deed = null
  }

  // ---------- time
  const cues: [number, number, number][] = [[1.6, 0.4, 120], [2.0, 0.5, 100], ...[0, 1, 2, 3, 4].map((i): [number, number, number] => [2.5 + i * 0.3, 0.6, 74 + i * 14]), [5.1, 0.9, 70], [5.35, 0.8, 92], [5.55, 0.9, 64], [5.9, 0.5, 110], [7.5, 0.4, 80], [7.95, 0.35, 74], [8.4, 0.25, 68]]
  /** `hold`: the child looks into the drawing; what is great out here waits for it. */
  const step = (dt: number, inside: boolean, hold = false) => {
    if (!inside) { if (finger >= 0) up(); stopDeed() } T += dt; const woken = song.step(dt)
    if (finger >= 0) aside(FLOOR[finger])
    for (const j of woken) { chime[j] = 1; tries = 0; dust(8); if (j === GOLD) { bright = place = 0 } if (H.every((a) => a.lit)) soon = 1.1; keep({ lit: [j] }); if (!recall().same && H[PINK].lit && H[TEAL].lit) { keep({ same: true }); if (w.pip.here === 1) { w.pip.act = 'glad'; w.pip.mind = 2 } say('Same length, same song. The colour doesn\u2019t matter.', 'pip') } } pulse *= Math.exp(-dt * 1.5); nudge.forEach((v, j) => { nudge[j] = v * Math.exp(-dt * 1.5) })
    HANG.forEach((_, j) => { const a = H[j], to = a.lit ? 1 : 0.94 * clamp(a.kept / LONG); rise[j] += (to - rise[j]) * Math.min(1, dt * (to > rise[j] ? 14 : 3)); chime[j] *= Math.exp(-dt / 1.6) })
    FLOOR.forEach((_, i) => { echo[i] *= Math.exp(-dt / 0.8); struck[i] += dt }); stir = Math.max(0, stir - dt * 1.4)
    if (inside) { S.forEach((s, i) => sound.voice(i, pitch(s.free), Math.max(s.push * (song.held(i) ? 0.72 : 1), echo[i] > 0.05 ? echo[i] * 0.16 : 0))); H.forEach((a, j) => sound.voice(3 + j, pitch(HANG[j].length), Math.min(0.8, Math.max(chime[j] * 0.7, a.swing > 0.2 && a.kept < 6 ? a.swing * 0.42 : 0)))) } else for (let i = 0; i < 6; i++) sound.voice(i, 200, 0)
    if (hold) return
    if (bright > 0) bright = Math.min(1, bright + dt * 0.7); if (place > 0) place = Math.min(1, place + dt * 0.8)
    if (deed) doDeed(dt); else if (inside && finger < 0 && tries >= 6 && !H.every((a) => a.lit)) help()
    if (soon > 0) { soon -= dt; if (soon <= 0) { open = 0.001; keep({ arch: true, cobblet: 1 }); stone.x0 = ARCH[0] + 4; stone.y0 = ARCH[1] - 2 } }
    if (open > 0 && open < DONE) { const t0 = open; open += dt; if (inside) for (const [t, l, p] of cues) if (t0 < t && open >= t) { sound.knock(l, p); if (t > 5) dust(4) }
      if (open < GONE) for (const b of w.kin) if (b.here === 1 && !b.path.length) { b.look = { x: ARCH[0], y: ARCH[1], h: 14 }; b.mind = Math.max(b.mind, 1.8); b.act = 'listen' } if (open < GONE && !w.hero.path.length) w.lookAt(ARCH[0], ARCH[1])
      // One last stone rolls to the feet of the child.
      const u = clamp((open - GONE) / 1.5); if (t0 < GONE && open >= GONE) { const h = w.hero, spot = [[15, 3], [-15, 3], [17, -3], [-17, -3], [0, 9]].map(([a, b]) => [h.x + a, h.y + b]).find(([a, b]) => h.here === 1 && w.can(a, b) && !FLOOR.some((m) => Math.hypot(m.x - a, (m.y - b) * 1.5) < 18)); [stone.x, stone.y] = spot ?? [ARCH[0] + 8, ARCH[1] + 26] } stone.turn = (1 - (1 - u) ** 2) * (Math.abs(stone.x - stone.x0) / 3.8 + 3); if (open >= DONE) open = 99 }
    for (let i = grains.length - 1; i >= 0; i--) { const q = grains[i]; q.t += dt; if (q.t < 0) continue; if (q.v >= 0) { q.v += 260 * dt; q.y += q.v * dt; if (q.y > q.end) { q.y = q.end; q.v = -1; q.t = 0 } } else if (q.t > 0.8) grains.splice(i, 1) }
  }

  // ---------- the picture
  const ready = () => { pics ??= [...FLOOR, ...HANG].map(paintGem); lip ??= lipPic(); return pics }
  const lean = (i: number, still: boolean) => { const s = S[i], e = echo[i] * 0.4; return still ? 0 : (s.push * Math.sin(s.turn) + e * Math.sin((TAU * pitch(FLOOR[i].length) * T) / 130)) * wide(s.free) }
  /** The same strokes as in the drawing: on both sides of what shakes, and only there. And a pale fan, as wide as the swing. */
  const shakes = (g: G, m: Gem, cut: number, free: number, much: number, still: boolean) => {
    if (much < 0.05) return; const d = m.down ? 1 : -1, y0 = m.y + d * cut, A = wide(free) * Math.min(1, much) * (m.down ? 1.2 : 1), tip = Math.sin(A) * free, col = mix(HUE[m.kind], '#ffffff', 0.55), a = Math.min(1, much * 1.3)
    poly(g, [[m.x - WIDE / 2, y0], [m.x - WIDE / 2 - tip, y0 + d * (free - 8)], [m.x - tip, y0 + d * free], [m.x + tip, y0 + d * free], [m.x + WIDE / 2 + tip, y0 + d * (free - 8)], [m.x + WIDE / 2, y0]], fade(col, (still ? 0.4 : 0.13) * a))
    for (const s of [-1, 1]) for (const [k, u, l] of [[4.4, 0.66, 0.46], [8.6, 0.7, 0.28]]) { const x = m.x + s * (WIDE / 2 + tip + k), y = y0 + d * free * u, h = Math.min(30, free * l); ribbon(g, curve([[x - s * 1.4, y - h / 2], [x + s * 0.5, y], [x - s * 1.1, y + h / 2]], false, 5), k < 6 ? 1.7 : 1.2, fade(col, 0.9 * a)) }
  }
  const idle = (i: number, still: boolean) => (touched ? 0 : (still ? 0.12 : 0.34 * Math.max(0, Math.sin(T * 0.9 - i * 0.8)) ** 4))
  const behind = (g: G, near: number, still: boolean) => {
    const p = ready(); lightArt(g, near, T, still, bright)
    // All three hum: the rock carries it down to the rubble, in lines that run.
    if (open > 0 && open < 5) { g.globalCompositeOperation = 'screen'; HANG.forEach((m, j) => { const a = sm(0, 0.4, open) * (1 - sm(3.6, 5, open)), P = curve([[m.x + 9, 218], [m.x + 13 - j * 9, 262], [lerp(m.x, 498, 0.6) + 8 - j * 7, 304], [493 + j * 5, 337]], false, 12).map(([x, y], i) => [x + 2.6 * Math.sin(i * 0.5 + j * 2.1 - (still ? 0 : T * 5)) * Math.sin((i / 36) * Math.PI), y]), n = P.length - 1, e = still ? n : Math.min(n, Math.ceil(n * clamp((open - j * 0.12) / 1.3))), q = P.slice(0, e + 1); if (q.length < 3) return; ribbon(g, q, (u) => 5.6 * Math.sin(Math.PI * (0.12 + 0.88 * u)), fade(HUE[m.kind], 0.24 * a)); ribbon(g, q, (u) => 1.9 * Math.sin(Math.PI * (0.1 + 0.84 * u)), fade(mix(HUE[m.kind], '#ffffff', 0.6), 0.92 * a)) }); g.globalCompositeOperation = 'source-over' }
    // The sound goes out through the floor: long waves from a low note, short ones from a high.
    S.forEach((s, i) => { if (s.push < 0.05) return; const m = FLOOR[i], gap = 58 * (196 / pitch(s.free)) ** 0.62, R = 74; g.lineCap = 'round'; for (let k = 0; k < 7; k++) { const r = 9 + (still ? k + 0.6 : k + s.turn / TAU) * gap; if (r > R) break; const a = s.push * (1 - r / R) * 0.62; g.strokeStyle = fade(mix(HUE[m.kind], '#ffffff', 0.35), a); g.lineWidth = 0.6 + 1.1 * (1 - r / R); for (const [b, c] of [[0.1, 0.42], [0.56, 0.93], [1.06, 1.3], [1.7, 1.93]]) { g.beginPath(); g.ellipse(m.x, m.y + 2, r, r * 0.42, 0, b * Math.PI, c * Math.PI); g.stroke() } } })
    HANG.forEach((m, j) => { const a = H[j], sw = clamp(a.swing), hum = a.lit && !still ? 0.011 * Math.sin((TAU * pitch(m.length) * T) / 130 / 2) : 0; shakes(g, m, 0, m.length, sw > 0.16 ? sw : 0, still); drawGem(g, m, p[3 + j], still ? 0 : clamp(a.x / Q, -1.1, 1.1) * wide(m.length) * 1.2 + hum + (still ? 0 : 0.085 * nudge[j] * Math.sin(T * 10 - j)), 0, a.lit ? 0.9 + 0.08 * Math.sin(T * 1.1 + j) : Math.max(rise[j] > 0.03 ? 0.85 : 0, idle(3 + j, still)), a.lit || rise[j] > 0.03 ? rise[j] : 1) })
    put(g, lip!); if (open > GONE) { const u = 1 - (1 - clamp((open - GONE) / 1.5)) ** 2; lastStone(g, lerp(stone.x0, stone.x, u), lerp(stone.y0, stone.y, u) - (still ? 0 : 5 * Math.abs(Math.sin(u * 8)) * (1 - u)), stone.turn) }
    for (const q of grains) { if (q.t < 0) continue; const fall = q.v >= 0; g.globalAlpha = fall ? 0.85 : 0.6 * (1 - q.t / 0.8); g.fillStyle = '#d9e6d4'; g.beginPath(); if (fall) g.ellipse(q.x, q.y, q.r, q.r * (1 + Math.min(3, q.v / 60)), 0, 0, TAU); else g.ellipse(q.x, q.y, q.r + q.t * 5, q.r * 0.5 + q.t * 1.6, 0, 0, TAU); g.fill() } g.globalAlpha = 1
  }
  const drawFloor = (g: G, i: number, still: boolean) => {
    const p = ready(), m = FLOOR[i], s = S[i], cut = song.held(i) ? m.length - s.free : 0, light = Math.max(s.push, idle(i, still), echo[i] * 0.45)
    shakes(g, m, cut, s.free, s.push, still); drawGem(g, m, p[i], lean(i, still), cut, light, s.state === 'touched' || s.state === 'rings' ? clamp(struck[i] / 0.14) : 1); put(g, p[i].foot, m.x, m.y)
    // Dust hops on the floor as long as it sounds.
    if (s.push > 0.06) for (let k = 0; k < 9; k++) { const x = m.x + Math.cos(k * 2.4) * (13 + k * 3.4), y = m.y + 5 + Math.sin(k * 2.4) * (4 + k * 1.3), z = still ? 2 : s.push * 6.5 * Math.abs(Math.sin(s.turn + k)); g.fillStyle = fade('#dfeadb', 0.8 * Math.min(1, s.push * 2)); g.beginPath(); g.arc(x, y - z, 0.55 + (k % 3) * 0.2, 0, TAU); g.fill() }
  }
  const shine = (g: G, still: boolean, eve: number) => {
    const p = ready(); g.globalCompositeOperation = 'screen'
    FLOOR.forEach((m, i) => { const s = S[i], cut = song.held(i) ? m.length - s.free : 0, a = clamp(0.1 + 0.16 * eve + 0.72 * s.push + echo[i] * 0.3 + idle(i, still) * 0.6), h = p[i].halo; g.globalAlpha = a; if (cut > 0) { const f = s.free / m.length; g.drawImage(h.c, m.x + h.x, m.y - cut + h.y * f, h.w, h.h * f) } else put(g, h, m.x, m.y) })
    HANG.forEach((m, j) => { const a = H[j]; g.globalAlpha = clamp(a.lit ? (0.62 + chime[j] * 0.36 + (still ? 0 : 0.05 * Math.sin(T * 1.1 + j))) * rise[j] : 0.08 + 0.14 * eve + 0.5 * a.swing + 0.3 * rise[j] + idle(3 + j, still) * 0.6); put(g, p[3 + j].halo, m.x, m.y) })
    // Help of last resort: the hand from the drawing glimmers on violet itself.
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if (place > 0 && !H[GOLD].lit) handMark(g, FLOOR[0].x + (still || finger === 0 ? 0 : lean(0, still) * -RIGHT * 0.5), FLOOR[0].y - RIGHT, place * clamp((finger === 0 ? 0.55 : 0.78) + (still ? 0 : 0.12 * Math.sin(T * 1.6)) + 0.3 * pulse), 1 + 0.32 * pulse); g.globalCompositeOperation = 'source-over'
    // The hand: a bright line across, wider than the finger, so that it can be seen.
    S.forEach((s, i) => { if (!song.held(i)) return; const m = FLOOR[i], y = m.y - (m.length - s.free), a = clamp((s.t - HAND) / 0.12), l = i === finger ? 27 : 14, x = i === finger ? lerp(m.x, clamp(handX, m.x - 9, m.x + 9), 0.6) : m.x, c = [[x - l * a, y + 0.7], [x - l * 0.4 * a, y - 0.2], [x + l * 0.4 * a, y + 0.2], [x + l * a, y - 0.5]]; ribbon(g, curve(c, false, 5), (t) => 5.4 * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.6, fade('#ff7a4a', 0.5 * a)); ribbon(g, curve(c, false, 5), (t) => 2.3 * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.6, fade('#fff1cf', a)) })
    if (deed && deed.at && w.pip.here !== 1) { const m = FLOOR[deed.i], y = m.y - (deed.kind === 'pat' ? 12 : 27) - (deed.on ? 0 : 6 * (1 - clamp(deed.t * 3))); glow(g, m.x, y, 9, 9, '#ffe9a0', 0.8, 'screen'); glow(g, m.x, y, 3, 3, '#ffffff', 0.9, 'screen') }
  }
  return {
    down, move, up, step, behind, shine, hides, song,
    /** Where the great moment is, and how much nearer the eye goes for it. */
    focus: (): [number, number, number] | null => (w.hero.here === 1 && open > 1.6 && open < 9.6 ? [ARCH[0], ARCH[1] - 44 + 22 * sm(2.4, 4, open), 1.5] : null),
    /** What stands on the floor, sorted in among those who walk: how far down, and how it is painted. */
    things: [...FLOOR.map((m, i) => ({ y: m.y, draw: (g: G, still: boolean) => drawFloor(g, i, still) })), { y: ARCH[1] + 3, draw: (g: G, still: boolean) => { drawArch(g, open, T, stir, still); w.stair(g) } }],
    /** The great moment runs. */ scene,
    /** Whether the arch is free, and whether the child stands in it: then the room below begins. */
    isOpen: () => open >= GONE, inArch: () => open >= DONE && w.hero.here === 1 && Math.hypot(w.hero.x - ARCH[0], w.hero.y - ARCH[1] - 9) < 6,
    /** On the way out, once, when the child has touched them. */
    leave: () => { if (touched && !recall().real) { keep({ real: true }); w.tell(['In real caves: touch nothing.', 'Stay out of the water.', 'Here, the crystals like it.']) } },
    /** For tests: where it is in the opening, and how often help has come. */
    state: () => ({ open, tries, helped, bright, place, deed: deed?.kind ?? '', lit: H.map((a) => a.lit), swing: H.map((a) => +a.swing.toFixed(2)), finger }), start: (t: number) => { H.forEach((a, j) => { a.lit = true; rise[j] = 1 }); open = t; stone.x0 = ARCH[0] + 4; stone.y0 = ARCH[1] - 2 }, tryHard: (n: number) => { tries = n },
  }
}
