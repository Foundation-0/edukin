/** Plays the squirrel's hollow without a picture, as different children would. */
import { DT, LEAF, LINES, LONG, NUTS, REST, TAIL, hollow, over, type Place } from './hollow'
import { rng } from './lib'
let bad = 0
const ok = (name: string, yes: boolean, more = '') => { if (!yes) bad++; console.log((yes ? 'ok   ' : 'BAD  ') + name + (more ? ': ' + more : '')) }
const run = (h: ReturnType<typeof hollow>, s: number, each?: (t: number) => void) => { const said: string[] = []; for (let t = 0; t < s; t += DT) { each?.(t); h.step(); said.push(...h.news()) } return said }
// Every place answers a single tap at once, and only itself.
for (const [k, p] of [['tail', TAIL[2]], ['nut', NUTS[0]], ['leaf', LEAF]] as ['tail' | 'nut' | 'leaf', Place][]) { const h = hollow(); h.puff(...p); h.lift(); const w = run(h, 2), felt = h[k] >= 0; w.push(...run(h, 6)); ok('a tap on the ' + k, felt && w.join() === [LINES[k]].flat().join() && h.met === 1, w.join()) }
{ const h = hollow(); h.puff(0, -20); const w = run(h, REST + 0.5); ok('the finger rests: one eye opens', h.eye > 0 && !w.length); run(h, 3); ok('it closes again, once for each rest', h.eye < 0) }
{ const h = hollow(); h.puff(0, -20); h.lift(); run(h, 5); ok('a short tap does not open the eye', h.eye < 0) }
{ const h = hollow({ tree: true }); h.puff(...LEAF); const w = run(h, 4); ok('who knows the tree in the acorn sees it without the line', h.leaf >= LONG.leaf && !w.length) }
{ const h = hollow(); for (let i = 0; i < 9; i++) { h.puff(...NUTS[i % 3]); h.lift(); run(h, LONG.nut + 0.1) } ok('nine puffs at the acorns: all three are fetched, none is lost', h.under === 3) }
{ const h = hollow(), r = rng(4), w = run(h, 60, () => { if (r() < 0.1) h.puff((r() - 0.5) * 190, (r() - 0.5) * 190); else if (r() < 0.6) h.air(h.x + (r() - 0.5) * 60, h.y + (r() - 0.5) * 60); else if (r() < 0.1) h.lift() }); ok('a wild finger for a minute: every line once', w.length === 5 && new Set(w).size === 5 && [h.vx, h.vy].every((v) => Math.abs(v) < 400), w.join(' / ')) }
{ const h = hollow(), w = run(h, 60); ok('nobody touches anything: it sleeps', !w.length && h.eye < 0 && h.tail < 0) }
// On a phone of 384 px the ring is 80 percent wide: one unit is 1.48 px.
{ const wide: string[] = []; for (const k of ['tail', 'nut', 'leaf'] as const) { let a = 0; for (let y = -96; y < 97; y++) for (let x = -96; x < 97; x++) if (Math.hypot(x, y) < 93 && over(x, y) === k) { let r = 0; while (r < 40 && [0, 1, 2, 3, 4, 5, 6, 7].every((i) => { const X = x + Math.cos(i * 0.785) * r, Y = y + Math.sin(i * 0.785) * r; return Math.hypot(X, Y) < 93 && over(X, Y) === k })) r++; a = Math.max(a, r) } wide.push(k + ' ' + Math.round(a * 2 * 1.48)); if (a * 2 * 1.48 < 40) bad++ } ok('every place holds a circle of 40 px', wide.every((q) => +q.split(' ')[1] >= 40), wide.join(', ')) }
if (bad) throw new Error('bad')
