/** The rules for Professor A as a body. Put together and run by test-man.mjs; each rule can be made to fail by spoiling one number (SPOIL). */
import { SQUASH, STEP, open, toGround } from './sim/ground'
import { HIM, addMan } from './sim/man'
import { addThings } from './sim/things'
import { RUN } from './sim/legs'
import { STILL, newWorld, put, step, type Wish } from './sim/world'
declare const SPOIL: string
const only: string[] = [], say = (ok: boolean, k: string, t: string) => { if (!ok) only.push(k); if (!SPOIL) console.log((ok ? 'good ' : 'BAD  ') + k.padEnd(8) + t) }
if (SPOIL === 'loose') HIM.planted = 0.2; if (SPOIL === 'ghost') HIM.r = -7
const AT: [number, number] = [492, 665]
const make = (x: number, y: number, seed = 1) => { const w = newWorld(x, y, seed), p = addThings(w), him = addMan(w, ...AT, -1.35); if (SPOIL === 'blind') him.mind = undefined; return { w, p, him, c: w.child } }
{ const { w, him } = make(432, 775); for (let i = 0; i < 3600; i++) step(w, STILL); const [X, Y] = toGround(...AT); say(him.X === X && him.Y === Y && open(X, Y) > 3, 'stands', 'a minute, and nobody comes: he stands where he stood, in the open, no hair to the side') }
{ // Places round him are touched, from places round him.
  let far = 0, through = 0, n = 0, slow = 0; for (let i = 0; i < 12; i++) for (const r of [70, 110]) for (const turn of [0, 0.12, -0.2]) { const { w, him, c } = make(432, 775), a = (i / 12) * Math.PI * 2 + 0.05, A = a + Math.PI + turn, X = him.X + Math.cos(A) * r, Y = him.Y + Math.sin(A) * r; put(w, him.X + Math.cos(a) * r, (him.Y + Math.sin(a) * r) * SQUASH); if (open(X, Y) < 4 || Math.hypot(c.X - him.X - Math.cos(a) * r, c.Y - him.Y - Math.sin(a) * r) > 1) continue
    // Only the ground and he: what rolls about there is another matter.
    w.bodies = w.bodies.filter((b) => b === c || b === him); w.parts = [him]; n++; const go = (): [number, number] => { let near = 1e9, t = 0; for (; t < 300; t++) { step(w, t ? STILL : { way: [0, 0], goal: { X, Y } }); near = Math.min(near, Math.hypot(c.X - him.X, c.Y - him.Y)); if (!c.goal && t > 5) break } return [t * STEP, near] }
    // The same way with nobody in it is the measure.
    const at = [c.X, c.Y], [t, near] = go(); far = Math.max(far, Math.hypot(c.X - X, c.Y - Y)); through = Math.max(through, 15.5 - near); put(w, at[0], at[1] * SQUASH); w.bodies = [c]; w.parts = []; slow = Math.max(slow, t - go()[0]) }
  say(far < 4 && through < 0.1 && slow < 0.8 && n > 40, 'round', `${n} places behind him are touched: the child gets there round him, at most ${far.toFixed(1)} px off, at most ${slow.toFixed(1)} s later than with nobody there, never through him`) }
{ const { w, him, c } = make(492, 700); w.bodies = [c, him]; w.parts = [him]; him.field = undefined; c.vx = 0; c.vy = -140; let sum = 0, met = false; for (let i = 0; i < 40; i++) { const a = [c.m * c.vx + him.m * him.vx, c.m * c.vy + him.m * him.vy]; const vc = [c.vx, c.vy], vh = [him.vx, him.vy]; const E = step(w, { way: [0, -RUN] }); if (E.some((e) => e.k === 'bump')) { met = true; const j = [(c.vx - vc[0]) * c.m + (him.vx - vh[0]) * him.m, (c.vy - vc[1]) * c.m + (him.vy - vh[1]) * him.m]; sum = Math.hypot(...j) / Math.hypot(...a) } } say(met && sum < 0.15, 'bump', `run into him: what the child loses he gets, his own legs left out (${(sum * 100).toFixed(1)} of a hundred)`) }
{ // The child runs against him for ten seconds, from every side.
  let most = 0, bad = 0; for (let i = 0; i < 8; i++) { const { w, him, c } = make(432, 775, i + 1), a = (i / 8) * Math.PI * 2, X = him.X, Y = him.Y; put(w, X + Math.cos(a) * 60, (Y + Math.sin(a) * 60) * SQUASH); for (let t = 0; t < 600; t++) { const dx = him.X - c.X, dy = him.Y - c.Y, d = Math.hypot(dx, dy); const way: Wish['way'] = [(dx / d) * RUN, (dy / d) * RUN]; step(w, { way }); if (Math.hypot(c.X - him.X, c.Y - him.Y) < 15 || !Number.isFinite(him.X) || open(him.X, him.Y) < -0.1) bad++ } most = Math.max(most, Math.hypot(him.X - X, him.Y - Y)) } say(!bad && most < 60, 'planted', `shoved for ten seconds he goes ${most.toFixed(0)} px at most, and never into a wall`) }
{ const run = () => { const { w, him, c } = make(432, 775, 5); for (let t = 0; t < 1800; t++) { const a = Math.floor(t / 90) * 2.4; step(w, { way: [Math.cos(a) * RUN, Math.sin(a) * RUN] }) } return [him.X, him.Y, c.X, c.Y, w.seed].join() }; say(run() === run(), 'same', 'the same seed and the same finger: the same world') }
;(globalThis as any).FEEL = { bad: only.length, only }
