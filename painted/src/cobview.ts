/**
 * The round close view of Cobblet's story: its back, the three beds of the wall with the half stone, and the shell that waits
 * for its other half. It is painted in the round of closeup.ts, in its measure.
 *
 *   const v = makeCobView()
 *   v.step(dt, story, cob)            each step; `cob` is the living body, it is seen here large
 *   v.draw(g, t, still)               what is seen in the round; `rimPic()` goes round it
 *   v.down(x, y) v.move(x, y) v.up()  in the measure of the round; up and step give back a Fact or null
 */
import { A, G, Pic, TAU, clamp, curve, fade, glow, layer, leafy, lin, mix, poly, put, ribbon, rng, sm, trace } from './lib'
import { STONE, piece, rock, shellet, type Rock } from './strata'
import { SIZE, SNAIL, cobLarge, snailAt, type Cobblet } from './cobblet'
import type { Bed, Fact, Story } from './story'
import { grown } from './closeup'
/** Where one bed ends and the next begins, in the middle; all of them dip a little to the right. */
const EDGE = [-41, 3, 60], dip = (x: number, i: number) => x * 0.055 + 2.2 * Math.sin(x / 23 + i * 2) + 1.1 * Math.sin(x / 9 + i)
const bedAt = (x: number, y: number): Bed | null => (y < EDGE[0] + dip(x, 0) ? 'red' : y < EDGE[1] + dip(x, 1) ? 'grey' : y < EDGE[2] + dip(x, 2) + 6 ? 'pale' : null)
const R = 17
/** Honey light from the upper left and a violet shade away from it: laid over all that is in the view, so that colours stay true to each other. */
let warm: Pic | null = null, cool: Pic | null = null
const warmPic = () => (warm ??= layer(-104, -104, 208, 208, (g) => glow(g, -44, -50, 130, 120, '#ffe0a0', 0.62), 0.5)), coolPic = () => (cool ??= layer(-104, -104, 208, 208, (g) => { g.fillStyle = lin(g, -60, -60, 96, 96, [[0, '#ffffff'], [0.45, '#fff6ea'], [1, '#c3a7b2']]); g.fillRect(-104, -104, 208, 208) }, 0.5))
let wall: Pic | null = null, room: Pic | null = null, rim: Pic | null = null
const wallPic = () => (wall ??= layer(-104, -104, 208, 208, (g) => {
  const r = rng(5), kinds: Rock[] = ['red', 'grey', 'pale'], from = [-106, EDGE[0], EDGE[1], EDGE[2]]
  g.fillStyle = '#8c6a48'; g.fillRect(-104, -104, 208, 208)
  // From the lowest up: each bed stands out a little over the one that lies under it.
  for (let i = 2; i >= 0; i--) { const C = STONE[kinds[i]], a = from[i] - 8, b = from[i + 1], L: number[][] = []; for (let x = -106; x <= 106; x += 4) L.push([x, b + dip(x, i) + (r() - 0.5) * 1.5])
    const shape = [[-106, a], ...L, [106, a]]; if (i < 2) { g.save(); g.translate(0.6, 3.4); poly(g, shape, fade(STONE[kinds[i + 1]][0], 0.62)); g.restore() } poly(g, shape, C[2])
    g.save(); trace(g, shape); g.clip(); g.translate(-104, a); g.transform(1, 0.05, 0, 1, 0, -4); rock(g, kinds[i], 208, b - a + 14, 1, 21 + i * 7); g.restore()
    ribbon(g, L.map(([x, y]) => [x, y - 0.9]), (t) => 1.5 + 0.8 * Math.sin(t * 40), fade(C[1], 0.85)); ribbon(g, L.map(([x, y]) => [x, y - 2.6]), (t) => 1.2 + Math.sin(t * 31 + i), fade(C[5], 0.55))
    // It has broken in upright cracks, each bed at its own places.
    for (let x = -96 + r() * 20; x < 100; x += 30 + r() * 34) { const h = b - a; ribbon(g, curve([[x, b + dip(x, i) - 1], [x + (r() - 0.5) * 7, b - h * 0.4], [x + (r() - 0.5) * 9, b - h * (0.62 + r() * 0.3)]], false, 5), (t) => 1.5 * (1 - t * 0.8), fade(C[0], 0.5)); ribbon(g, curve([[x + 1.2, b + dip(x, i) - 1], [x + 2, b - h * 0.36]], false, 4), 0.8, fade(C[5], 0.5)) } }
  // The sand at its foot.
  const F: number[][] = []; for (let x = -106; x <= 106; x += 5) F.push([x, EDGE[2] + 8 + dip(x, 2) + Math.sin(x / 13) * 1.6]); poly(g, [...F, [106, 106], [-106, 106]], lin(g, 0, 62, 0, 104, [[0, '#f3dfae'], [0.4, '#dfbf86'], [1, '#a77d52']])); ribbon(g, F.map(([x, y]) => [x, y - 0.6]), 2.2, fade('#6b4b3a', 0.4)); for (let i = 0; i < 40; i++) { const x = r() * 208 - 104, y = 74 + r() * 30; ribbon(g, curve([[x, y], [x + 9, y - 1], [x + 20, y + 0.6]], false, 4), 0.6 + r(), fade(r() < 0.5 ? '#fff0c8' : '#b88d5c', 0.45)) }
}))
const roomPic = () => (room ??= layer(-104, -104, 208, 208, (g) => {
  const r = rng(9); g.fillStyle = lin(g, 0, -104, 0, 104, [[0, '#6b4746'], [0.4, '#a8744e'], [0.66, '#d6a566'], [0.67, '#c4965e'], [1, '#7d5744']]); g.fillRect(-104, -104, 208, 208)
  // Folds of honey stone, like curtains, far behind and soft.
  for (let i = 0; i < 17; i++) { const x = -104 + i * 13 + r() * 6, h = 30 + r() * 22; ribbon(g, curve([[x + 6, -106], [x + 2 * Math.sin(i), -50], [x + 4, h]], false, 7), (t) => 5 + 9 * t * (1 - t) * 3 + (1 - t) * 6, fade(['#c08a55', '#8a5a4a', '#e3b574', '#75504a'][i % 4], 0.5)) }
  glow(g, -30, -40, 90, 80, '#ffe2a0', 0.5); glow(g, 0, 70, 110, 34, '#f6d592', 0.4); for (let i = 0; i < 26; i++) { const x = r() * 208 - 104, y = 48 + r() * 54; ribbon(g, [[x, y], [x + 12, y - 0.8], [x + 24, y + 0.4]], 0.8 + r() * 1.6, fade(r() < 0.5 ? '#f5dba4' : '#8d6248', 0.32)) }
}))
/** The rim: worn honey stone, with a little moss that has found the light. */
export const rimPic = () => (rim ??= layer(-124, -124, 248, 248, (g) => {
  const r = rng(12), O: number[][] = [], I: number[][] = [], M: number[][] = [], n = 34; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (r() - 0.5) * 0.08, k = 93 + 2.4 * Math.sin(a * 3 + 1) + (r() - 0.5) * 3; O.push([Math.cos(a) * (113 + (r() - 0.5) * 7), Math.sin(a) * (113 + (r() - 0.5) * 7)]); I.push([Math.cos(a) * k, Math.sin(a) * k]); M.push([Math.cos(a) * (k + 6 + r() * 4), Math.sin(a) * (k + 6 + r() * 4)]) }
  const ring = (a: number[][], b: number[][], c: string) => { g.beginPath(); for (const L of [a, b.slice().reverse()]) { L.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath() } g.fillStyle = c; g.fill('evenodd') }
  ring(O.map(([x, y]) => [x + 1.5, y + 2]), I, '#3b2a34'); ring(O, I, '#a27b5a')
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = (i / n) * TAU, v = -Math.cos(a) * 0.6 - Math.sin(a) * 0.8; poly(g, [O[i], O[j], M[j], M[i]], mix('#7d5a4c', '#f3d9a0', clamp(0.45 + 0.42 * v + (r() - 0.5) * 0.24))); poly(g, [M[i], M[j], I[j], I[i]], mix('#4a3340', '#b98b62', clamp(0.3 - 0.4 * v + (r() - 0.5) * 0.2))); if (v > 0.2) ribbon(g, [M[i], M[j]], 1.4, fade('#fff3cc', 0.6)) }
  for (const [a, w] of [[2.05, 20], [2.8, 14], [0.8, 16], [5.4, 13]]) { const x = Math.cos(a) * 111, y = Math.sin(a) * 111; for (const [c, k, d] of [['#2c5b45', 1, 0], ['#4f8a4c', 0.76, -2.4], ['#93bf5a', 0.42, -4.8]] as const) leafy(g, x + d * 0.6, y + d, w * k, w * 0.42 * k, 5, c, r, { flat: 0.2 }) }
}))
const S_BEDS = 2.05, S_BACK = 4.75
/** Cobblet itself, in the view of the beds. */
const onCob = (x: number, y: number) => Math.hypot((x - 50) / 34, (y - 41) / 37) < 1
export function makeCobView() {
  const stone = { x: -14, y: -60, held: false, moved: 0, drag: 0, gx: 0, gy: 0, to: null as [number, number] | null, tap: false, then: null as Fact | null }, grit: { x: number; y: number; vx: number; vy: number; s: number; c: string; t: number }[] = []
  let kind: Story['view'] = null, set = 0, seen: Story | null = null, body: Cobblet | null = null, dice = rng(3), lit = 0, clickT = -9, T = 0, ask = 0, chose: 'colour' | 'shells' | null = null, was = 0, poked = 9
  const root = () => (kind === 'beds' ? [50, 69] : [6, 56]), sc = () => (kind === 'beds' ? S_BEDS : S_BACK) * SIZE / 0.86
  const socket = (): [number, number] => { const [x, y] = snailAt(body!), k = sc(), [a, b] = root(); return [a + x * k, b + y * k] }
  const size = () => (kind === 'shell' || kind === 'back' ? SNAIL * sc() : R)
  const rest = (): [number, number] => (kind === 'shell' || kind === 'back' ? [-46, 56] : [-14, -60])
  const has = () => seen?.stone === 'hand', free = () => has() && ((kind === 'beds' && !seen!.found && (seen!.phase === 'shut' || seen!.phase === 'work')) || (kind === 'shell' && seen!.phase === 'press') || (kind === 'back' && seen!.phase === 'part'))
  const near = (x: number, y: number) => Math.hypot(x - (stone.x - size() * 0.7), y - stone.y) < size() * 2.1
  /** Let go: what was asked by it? */
  const drop = (fx: number, fy: number): Fact | null => { if (kind === 'beds') { if (onCob(fx, fy) || onCob(stone.x - R * 0.4, stone.y)) return { k: 'nudge' }; const x = stone.x - R * 0.7, b = bedAt(x, stone.y); if (!b) { stone.to = rest(); return null } if (b === 'pale') stone.to = [clamp(stone.x, -42, -32), clamp(stone.y, 32, 36) + dip(x, 1) * 0.5]; return { k: 'try', bed: b } } const s = socket(), d = Math.hypot(stone.x - s[0], stone.y - s[1]); if (kind === 'back') { stone.to = rest(); return d < 40 ? { k: 'offer' } : null } if (d < 30) { stone.to = s; return { k: 'press', fits: true } } stone.to = rest(); return { k: 'press', fits: false } }
  return {
    get kind() { return kind }, stone, socket, get asks() { return ask > 0.5 && !chose },
    /** Once in each step. It gives back what a stone that glided by itself has come to. */
    step(dt: number, s: Story, c: Cobblet): Fact | null {
      seen = s; body = c; T += dt; poked += dt; let out: Fact | null = null
      if (s.view && s.view !== kind) { kind = s.view; stone.held = false; stone.to = null; stone.then = null; [stone.x, stone.y] = rest(); if (kind === 'beds' && s.found) { stone.x = -36; stone.y = 34 } }
      if (s.view === 'beds' && s.found) { if (!stone.to && Math.abs(stone.y - 34) > 6) stone.to = [-36, 34] }
      if (s.view === 'beds' && s.found && !stone.to) set += (1 - set) * Math.min(1, dt * 6); else if (!s.found) set = 0
      if (stone.held) { stone.x += (stone.gx - stone.x) * Math.min(1, dt * 26); stone.y += (stone.gy - stone.y) * Math.min(1, dt * 26) }
      else if (stone.to) { stone.x += (stone.to[0] - stone.x) * Math.min(1, dt * 9); stone.y += (stone.to[1] - stone.y) * Math.min(1, dt * 9); if (Math.hypot(stone.to[0] - stone.x, stone.to[1] - stone.y) < 0.8) { [stone.x, stone.y] = stone.to; stone.to = null; if (stone.then) { out = stone.then; stone.then = null } } }
      const q = s.phase === 'asked' && s.at > 2.8 && s.at < 100 ? 1 : 0; ask += (q - ask) * Math.min(1, dt * 3); if (s.phase !== 'asked') chose = null
      lit += ((s.phase === 'click' || (s.phase === 'press' && s.shine) ? 1 : 0) - lit) * Math.min(1, dt * 2); if (s.phase === 'click' && was !== 1) { was = 1; clickT = T } if (s.phase !== 'click') was = 0
      for (let i = grit.length - 1; i >= 0; i--) { const m = grit[i]; m.vy += 150 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.t -= dt; if (m.y > 84 + m.s * 3) { m.vy *= -0.25; m.vx *= 0.5; m.y = 84 + m.s * 3 } if (m.t < 0) grit.splice(i, 1) }
      return out },
    /** Grit falls from a bed that is not the right one, and the stone slides back into the hand. */
    crumble(bed: Bed) { const C = STONE[bed]; for (let i = 0; i < 22; i++) grit.push({ x: stone.x - R * 0.7 + (dice() - 0.5) * 34, y: stone.y + 12 + dice() * 14, vx: (dice() - 0.5) * 22, vy: dice() * 20 - 14, s: 0.6 + dice() * 1.7, c: C[2 + ((dice() * 3) | 0)], t: 1.1 + dice() * 0.6 }); stone.to = rest() },
    /** Pushed away by a nose. */
    back() { stone.to = rest() },
    /** A finger in the hole of its back: it shivers, a little sand trickles out, and something glints on the sand behind it. */
    poke() { poked = 0; const [a, b] = socket(); for (let i = 0; i < 26; i++) grit.push({ x: a + (dice() - 0.5) * 12, y: b + dice() * 8, vx: (dice() - 0.5) * 12, vy: dice() * 10, s: 0.6 + dice() * 1.2, c: ['#f3dfae', '#d9b67e', '#fff3d2'][i % 3], t: 1.2 + dice() * 1.1 }) },
    down(x: number, y: number) { stone.tap = false; if (free() && !stone.to && near(x, y)) { stone.held = true; stone.moved = 0; stone.drag = Math.hypot(x, y); stone.gx = stone.x; stone.gy = stone.y; this.ox = stone.x - x; this.oy = stone.y - y; this.sx = x; this.sy = y } else stone.tap = true; this.sx = x; this.sy = y },
    ox: 0, oy: 0, sx: 0, sy: 0,
    move(x: number, y: number) { if (!stone.held) return; stone.moved = Math.max(stone.moved, Math.hypot(x - this.sx, y - this.sy)); stone.gx = clamp(x + this.ox, -84, 88); stone.gy = clamp(y + this.oy, -86, 86) },
    up(x: number, y: number): Fact | null {
      if (stone.held) { stone.held = false; stone.x = stone.gx; stone.y = stone.gy; if (stone.moved < 7) { stone.to = null; return null } return drop(x, y) }
      // A tap instead of a pull does as well: the stone goes there by itself.
      if (ask > 0.4 && !chose && seen?.phase === 'asked') { const a = Math.hypot(x + 16, y - 31), b = Math.hypot(x + 84, y - 31); chose = a < b ? 'shells' : 'colour'; return { k: 'match', by: chose } }
      if (kind === 'back' && seen?.phase === 'part') { const s = socket(); if (Math.hypot(x - s[0], y - s[1]) < 34 && !stone.to) { if (!has()) return { k: 'poke' }; stone.to = [s[0] + 6, s[1]]; stone.then = { k: 'offer' } } return null }
      if (free() && !stone.to) { if (kind === 'shell') { const s = socket(); if (Math.hypot(x - s[0], y - s[1]) < 30) { stone.to = s; stone.then = { k: 'press', fits: true } } } else { const b = bedAt(x, y); if (b && x < 60 && !onCob(x, y)) { stone.to = [clamp(x, -60, 40) + R * 0.7, b === 'pale' ? 34 : y]; stone.then = { k: 'try', bed: b } } } }
      return null },
    draw(g: G, t: number, still: boolean) {
      if (!kind || !body || !seen) return
      const px = g.getTransform().a / grown(); put(g, kind === 'beds' ? wallPic() : roomPic())
      const c = body, K = sc(), [rx, ry] = root(), held = has() || (kind === 'beds' && seen.found && seen.stone !== 'shell'), breathe = still ? 0.8 : 0.78 + 0.22 * Math.sin(t * 2.2)
      if (kind === 'beds' && held && set > 0.02) { // It lies in its bed as if it had never been away.
        drawStone(g, set)
        if (ask > 0.02 || chose) { const a = (chose === 'colour' ? 1 : chose ? 0 : ask) * breathe, b = (chose === 'shells' ? 1 : chose ? 0 : ask) * (still ? 0.8 : 0.78 - 0.22 * Math.sin(t * 2.2)); hintColour(g, a, t, still); hintShells(g, b) } }
      // Behind it, on the sand: the other half. One sees it when one has looked into the hole.
      if (kind === 'back' && !has() && seen.stone === 'sand') { const a = sm(0.5, 1.1, poked), X = -64, Y = 61; put(g, stonePic('lies', 8), X, Y - 3); g.fillStyle = '#c4965e'; g.beginPath(); g.ellipse(X - 6, Y + 6, 17, 4.2, 0, 0, TAU); g.fill(); g.fillStyle = '#e2bd84'; g.beginPath(); g.ellipse(X - 8, Y + 4.8, 12, 2.2, 0, 0, TAU); g.fill(); if (a > 0) { const k = (still ? 9 : 8 + 4 * Math.sin(t * 5)) * a; g.globalCompositeOperation = 'lighter'; glow(g, X, Y - 4, 26, 20, '#ffd98a', 0.55 * a); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fffdf0'; for (const [p, q] of [[k, 1], [1, k]]) { g.beginPath(); g.moveTo(X - p, Y - 6); g.quadraticCurveTo(X, Y - 6, X, Y - 6 - q); g.quadraticCurveTo(X, Y - 6, X + p, Y - 6); g.quadraticCurveTo(X, Y - 6, X, Y - 6 + q); g.quadraticCurveTo(X, Y - 6, X - p, Y - 6); g.fill() } } }
      const shiver = poked < 0.7 && !still ? 1.6 * Math.sin(poked * 46) * (1 - poked / 0.7) : 0
      g.save(); g.translate(rx + shiver, ry); g.scale(K, K); cobLarge(g, c, Math.round(px * K * 4) / 4); g.restore()
      if (kind === 'shell') { const [a, b] = socket(); if (lit > 0.02 && seen.phase === 'press') { g.globalCompositeOperation = 'lighter'; glow(g, a - 9, b, 26, 22, '#ffd98a', 0.4 * lit * breathe); g.globalCompositeOperation = 'source-over' }
        // The click: light goes out from the snail in its own curve, once.
        const e = T - clickT; if (e < 2.6 && seen.phase === 'click') { const u = still ? 0.55 : clamp(e / 1.7), n = still ? 0.8 : 1 - sm(1.1, 2.6, e), P: number[][] = [], S0 = SNAIL * K; for (let i = 0; i <= 60; i++) { const q = -0.55 - (i / 60) * TAU * 1.35 * u, z = S0 * 1.1 * Math.exp((i / 60) * 1.35 * u); P.push([a + Math.cos(q) * z, b + Math.sin(q) * z * 0.95]) } g.globalCompositeOperation = 'lighter'; glow(g, a, b, S0 * 2.4, S0 * 2.2, '#ffdf9a', 0.45 * n); if (P.length > 3 && u > 0.05) { ribbon(g, P, (v) => 6 * Math.sin(Math.PI * clamp(v * 0.94 + 0.03)), fade('#ffb65a', 0.35 * n)); ribbon(g, P, (v) => 2.2 * Math.sin(Math.PI * clamp(v * 0.94 + 0.03)), fade('#fff0c0', 0.9 * n)) } g.globalCompositeOperation = 'source-over' } }
      if (held && (kind === 'shell' || kind === 'back') && seen.stone === 'hand') drawStone(g, 0); if (held && kind === 'beds' && set <= 0.02) drawStone(g, 0)
      for (const q of grit) { g.fillStyle = fade(q.c, clamp(q.t * 2)); g.beginPath(); g.ellipse(q.x, q.y, q.s, q.s * 0.8, 0, 0, TAU); g.fill() }
      g.globalCompositeOperation = 'soft-light'; put(g, warmPic()); g.globalCompositeOperation = 'multiply'; put(g, coolPic()); g.globalCompositeOperation = 'source-over'
    },
  }
  function drawStone(g: G, flush: number) { const up = stone.held ? 2.4 : 0, n = size(); if (flush <= 0.5) { g.save(); g.translate(stone.x - n * 0.5 + 2.5, stone.y + (stone.held ? 6 : 3.4)); g.scale(1, 0.96); glow(g, 0, 0, n * 1.16, n * 1.2, '#2a1626', stone.held ? 0.42 : 0.6); g.restore() } put(g, stonePic(kind === 'shell' || kind === 'back' ? 'shell' : flush > 0.5 ? 'flush' : 'hand', size()), stone.x, stone.y - up) }
  function hintColour(g: G, a: number, t: number, still: boolean) { if (a < 0.02) return; g.globalCompositeOperation = 'lighter'; glow(g, -74, 34, 20, 24, '#ffdf9c', 0.42 * a); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 4; i++) { const y = 18 + i * 10.5, w = still ? 0 : Math.sin(t * 1.4 + i) * 2, P = curve([[-98, y - 5 + w * 0.3], [-76, y - 3 + w], [-56, y - 1.6], [-38, y - 0.4]], false, 7); ribbon(g, P, (v) => 2.6 * Math.sin(Math.PI * clamp(v * 0.96 + 0.02)), fade('#ffca70', 0.4 * a)); ribbon(g, P, (v) => 1 * Math.sin(Math.PI * clamp(v * 0.96 + 0.02)), fade('#fffbe4', 0.95 * a)) } }
  function hintShells(g: G, a: number) { if (a < 0.02) return; g.globalAlpha = a; put(g, shellGlow()); g.globalAlpha = 1 }
}
const made = new Map<string, Pic>()
const stonePic = (how: string, r: number) => { const id = how + r.toFixed(1); let p = made.get(id); if (!p) made.set(id, (p = layer(-r * 2, -r * 2, r * 3, r * 4.2, (g) => piece(g, 0, 0, r, { flush: how === 'flush' ? 0.86 : 0, f: 1 }), A * 1.25))); return p }
/** Bright rings round some of the tiny shells beside the stone. */
let glowP: Pic | null = null
const shellGlow = () => (glowP ??= layer(-44, 0, 88, 72, (g) => { const r = rng(2); g.globalCompositeOperation = 'lighter'; glow(g, -17, 31, 20, 24, '#ffcf78', 0.45); g.globalCompositeOperation = 'source-over'
  for (const q of [[-23, 21, 4.2], [-13, 32, 5.2], [-24, 44, 4.2], [-9, 17, 4.4], [-24, 32.5, 3]]) { g.fillStyle = fade('#a5784e', 0.55); g.beginPath(); g.ellipse(q[0] + 0.5, q[1] + 0.9, q[2] * 0.95, q[2] * 0.9, 0, 0, TAU); g.fill(); shellet(g, { x: q[0], y: q[1], s: q[2] * 0.8, k: (r() * 3) | 0, a: r() - 0.5 }, 1)
    const C = Array.from({ length: 24 }, (_, i) => { const a = -0.6 + (i / 23) * 5.4; return [q[0] + Math.cos(a) * q[2] * 1.4, q[1] + Math.sin(a) * q[2] * 1.32] }); ribbon(g, C, (v) => 1.9 * Math.sin(Math.PI * clamp(v * 0.96 + 0.02)), fade('#ffb95e', 0.5)); ribbon(g, C, (v) => 0.85 * Math.sin(Math.PI * clamp(v * 0.96 + 0.02)), '#fff8dc') } }))

// ---- the same things, small, in the room -----------------------------------------------------------------------------
/** The half stone, half in the sand: (x, y) its foot. It is 12 units wide, and one sees the curl in it. */
export const sandStone = (g: G, x: number, y: number) => put(g, (inSand ??= layer(-15, -16, 30, 24, (g) => {
  g.save(); g.translate(2, -4.4); g.rotate(-0.5); piece(g, 0, 0, 4.9, { f: 0.3, shade: 0.5 }); g.restore(); g.fillStyle = '#e9cf9c'; g.beginPath(); g.ellipse(-1, 1.3, 9.5, 2.9, 0, 0, TAU); g.fill(); g.fillStyle = '#f7e6bd'; g.beginPath(); g.ellipse(-2.4, 0.5, 6.6, 1.5, 0, 0, TAU); g.fill()
}, A * 2)), x, y)
/** The same stone in the hands of the child. */
let inHand: Pic | null = null, inSand: Pic | null = null, inArm: Pic | null = null
/** Held out in a straight arm, to the right or to the left (d): the stone a little larger than life, so that all can see it. (x, y): the feet of the child. */
export const holdOut = (g: G, x: number, y: number, d: number) => { inArm ??= layer(-4, -10, 26, 20, (g) => {
  ribbon(g, curve([[0, 1.2], [4, 0.6], [8.6, -0.4]], false, 6), () => 4.6, '#26405f'); ribbon(g, curve([[0, 0.7], [4, 0.1], [8.4, -0.9]], false, 6), () => 3.2, '#4f7fa8'); g.fillStyle = '#b3714f'; g.beginPath(); g.arc(10.2, -0.2, 2.5, 0, TAU); g.fill(); g.fillStyle = '#f0b98e'; g.beginPath(); g.arc(10, -0.6, 2, 0, TAU); g.fill()
  g.save(); g.translate(16, -2.2); g.rotate(-0.15); piece(g, 0, 0, 4.7, { f: 0.3 }); g.restore() }, A * 1.5); g.save(); g.translate(x + d * 3, y - 14.5); g.scale(d, 1); put(g, inArm); g.restore() }
export const handStone = (g: G, x: number, y: number) => put(g, (inHand ??= layer(-10, -10, 20, 20, (g) => { g.rotate(-0.25); piece(g, 1.6, 0, 2.9, { f: 0.22 }) }, A * 1.5)), x, y)
