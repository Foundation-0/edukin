// The quiet road, walked for real: the way-finder of the page, its steps, and what the heap makes of them. node test.mjs
import { HEAP, STAIR, onSand, onShore } from './belowpaint'
import { makeFeet } from './below'
import { can, here, route } from './go'
import { newStory, pass, tell, type Story } from './story'
let bad = 0; const ok = (w: string, v: boolean, more: unknown = '') => { if (!v) bad++; console.log((v ? 'ok   ' : 'BAD  ') + w, more) }
type P = { x: number; y: number }
/** The child goes along a way at a speed; every step is told. */
const go = (way: P[], v: number, o: { s?: Story; secs?: number; rate?: number } = {}) => {
  const s = o.s ?? newStory(), feet = makeFeet(), dt = 1 / (o.rate ?? 60); let { x, y } = way[0], i = 1, t = 0, arrive = -1, at = -1, meet = -1, over = 0
  for (; t < (o.secs ?? 9); t += dt) {
    if (i < way.length) { const d = Math.hypot(way[i].x - x, way[i].y - y), l = Math.min(d, v * dt); if (l === d) { x = way[i].x; y = way[i].y; i++ } else { x += ((way[i].x - x) / d) * l; y += ((way[i].y - y) / d) * l } if (feet(l)) tell(s, { k: 'step', who: 'child', on: onSand(x, y) ? 'sand' : 'stone' }) }
    if (Math.hypot(x - HEAP[0], y - HEAP[1]) < 44 && arrive < 0) { arrive = t; at = s.beds; tell(s, { k: 'arrive' }) }
    for (over += dt; over >= 1 / 60 - 1e-9; over -= 1 / 60) pass(s, 1 / 60); if (s.phase !== 'quiet' && meet < 0) meet = t
  }
  return { arrive: +arrive.toFixed(2), at, meet: +meet.toFixed(2), s }
}
const foot = { x: STAIR[0][0] + 2, y: STAIR[0][1] + 1 }, aim = { x: 174, y: 340 }
here.room = 2; here.sand = true; const bySand = [foot, ...route(2, foot.x, foot.y, aim.x, aim.y)!]; here.sand = false; const straight = [foot, ...route(2, foot.x, foot.y, HEAP[0] - 29, 321)!]
const share = (w: P[]) => { let a = 0, b = 0; for (let i = 1; i < w.length; i++) { const n = Math.ceil(Math.hypot(w[i].x - w[i - 1].x, w[i].y - w[i - 1].y)); for (let k = 0; k < n; k++) { b++; if (onSand(w[i - 1].x + ((w[i].x - w[i - 1].x) * k) / n, w[i - 1].y + ((w[i].y - w[i - 1].y) * k) / n)) a++ } } return a / b }
ok('a tap on the sand leads by the sand', share(bySand) > 0.72, share(bySand).toFixed(2)); ok('a tap on the heap leads over the stone', share(straight) < 0.2, share(straight).toFixed(2)); ok('all of the way can be walked', [...bySand, ...straight].slice(1).every((p) => can(2, p.x, p.y)))
for (const from of [[92, 319], [140, 320], [150, 320], [170, 322], [66, 296], [30, 238]]) { here.sand = true; const w = [{ x: from[0], y: from[1] }, ...route(2, from[0], from[1], aim.x, aim.y)!]; here.sand = false; const r = go(w, 52); ok('from ' + from + ' to the sand: it comes near', onSand(w[w.length - 1].x, w[w.length - 1].y) && r.meet >= 0, [share(w).toFixed(2), r.meet]) }
for (const v of [52, 96]) for (const rate of [60, 24]) { const a = go(bySand, v, { rate }), b = go(straight, v, { rate }); ok('speed ' + v + ', ' + rate + ' pictures: by the sand it is whole and looks out, over the stone it is shut', a.at === 5 && a.meet >= 0 && a.meet - a.arrive < 0.8 && b.at <= 2 && b.meet < 0 && b.s.beds === 5, [a.at, a.meet - a.arrive, b.at]) }
ok('nobody walks in the wall or in the water', !onShore(120, 290) && !onShore(120, 362) && onShore(120, 322))
console.log(bad ? bad + ' WRONG' : 'all as it should be'); if (bad) throw new Error('t-way')
