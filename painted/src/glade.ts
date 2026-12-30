/** Fernip's place in the grass: how it looks, and how the rules (fernip.ts) take hold of the valley. The page gives it hands: `Host`. */
import { G, Pic, TAU, clamp, curve, fade, glow, layer, lerp, poly, put, ribbon, rng, sm, tuft } from './lib'
import { BEHIND, BY, FERNS, WORDS, GLADE, LEAVES, PATCH, WRONG, fernip, type News, type Spot, type Thing } from './fernip'
import { EARTH, GREEN, beetle, crosier, earth, fernPic, fluffy, foot, nut, pebble, sapling, thing } from './friendpaint'
import type { Sun } from './sun'
import { gust } from './wind'
import { keep, recall } from './memory'
import { talk } from './talk'
interface Who { x: number; y: number; here: number; path: unknown[]; hop: unknown; wait: number }
/** What the page lends to the story. */
export interface Host {
  hero: Who
  pip: Who & { act: string; mood: string; look: any; face: number; sly: boolean; shot: { hand?: [number, number] } | null }
  sun: () => Sun
  /** The child is in the cave. */
  away: () => boolean
  finger: () => Spot | null
  soil: (x: number, y: number) => Spot
  /** Whether one can stand there; how often the child has blown. */
  can: (x: number, y: number) => boolean
  breaths: () => number
  /** Sends Fernip, or the child, on a way. */
  walk: (x: number, y: number, v: number) => void
  lead: (x: number, y: number) => void
  look: (x: number, y: number) => void
  pat: (secs: number) => void
  /** The child holds both hands out, for something that is given to it. */
  take: (secs: number) => void
  /** The child answers with its body. */
  child: (act: 'start' | 'lean' | 'hush' | 'down', secs: number) => void
  /** It is in the cave; how long a line has stood; grass, and no path; a place just outside the picture. */
  cave: () => boolean; stood: (text: string) => number; green: (x: number, y: number) => boolean; edge: (x: number, y: number) => Spot | null
  creak: () => void; oof: () => void
  /** OURS. has been said. */
  agreed: () => void
  /** Something that stands has come or gone. */
  changed: () => void
  still: () => boolean
  /** How much of the world the window shows when the eye is not near: width and height. */
  window: () => [number, number]
}
/** So deep it sits behind its stone that only the ears are over it. */
const EARS = 10.5
/** Where the eye rests while something goes on here. */
const EX = 456 + BY[0], EY = 636 + BY[1]
export function makeGlade(h: Host) {
  const f = fernip({ ...recall(), oak: !!recall().oak }), { pip, hero } = h, pics = new Map<string, Pic>(), pic = (k: string, w: number, up: number, low: number, fn: (g: G) => void) => { let p = pics.get(k); if (!p) pics.set(k, (p = layer(-w, -up, w * 2, up + low, fn, k === 'tree' ? 5 : /^(seed|two|drawn|nut)/.test(k) ? 3.4 : undefined))); return p }
  const spots = { patch: { x: PATCH[0], y: PATCH[1] }, wrong: { x: WRONG[0], y: WRONG[1] }, leaves: { x: LEAVES[0], y: LEAVES[1] } }, dice = rng(41)
  let over = 0, T = 0, sent: Spot = [0, 0], swing = 0, swingV = 0, shaken = 0, bumped = 0, fake: { x: number; y: number; t: number } | null = null, stays = false, held0: Spot = [0, 0], tug2 = 9, sneeze = 9, worm = 0, saw = recall().fernip
  let sunk = 0, /** The child is there to hold its half. */ hold2 = 1, popped = 0, patchAge = 0, firstAge = 0, /** So long the eye still rests on the ferns, when Fernip has just dived into them. */ ahead = 0, tugged: Spot = [0, 0], tugT = 9
  let kept = false
  const crumbs: { x: number; y: number; h: number; vx: number; vh: number; t: number; c: string; r: number }[] = [], holes: { x: number; y: number; what?: Thing; wx: number; wy: number; seed: number; t: number }[] = [], shake = FERNS.map(() => 0), aside = FERNS.map(() => 0)
  let bug: { x: number; y: number; h: number; v: number; d: number; t: number; way: number; flip: number } | null = null
  let oak = recall().oak; if (oak && saw >= 3 && oak.age < 6) { oak = { ...oak, age: oak.age + 1 }; keep({ oak }) }
  // Somebody who is met again is already there.
  pip.x = f.body.to[0]; pip.y = f.body.to[1]; sent = [...f.body.to]
  /** Bits of grass where somebody has jumped off or come down. */
  const grass = (x: number, y: number, n = 7) => { for (let i = 0; i < n; i++) crumbs.push({ x: x + (dice() - 0.5) * 14, y: y + (dice() - 0.5) * 4, h: 2, vx: (dice() - 0.5) * 60, vh: 22 + dice() * 46, t: 0.2, c: GREEN[1 + ((dice() * 4) | 0)], r: 0.7 + dice() * 0.9 }) }
  const soil = (x: number, y: number, n = 14, up = 1) => { for (let i = 0; i < n; i++) crumbs.push({ x: x + (dice() - 0.5) * 9, y: y + (dice() - 0.5) * 4, h: 1, vx: (dice() - 0.5) * 46, vh: (34 + dice() * 52) * up, t: 0, c: EARTH[1 + ((dice() * 4) | 0)], r: 0.8 + dice() * 1.1 }) }
  const heard = (n: News) => {
    if (n.k === 'say') { talk(pip, n.text, n.soft ? { soft: true } : {}); if (n.text === WORDS.ours) h.agreed() } else if (n.k === 'child') h.child(n.act, n.secs); else if (n.k === 'place') { pip.x = n.x; pip.y = n.y; pip.path = []; pip.hop = null; sent = [n.x, n.y] } else if (n.k === 'creak') h.creak(); else if (n.k === 'decoy') fake = { x: n.x, y: n.y, t: -0.35 }
    else if (n.k === 'oof') { h.oof(); grass(pip.x, pip.y, 9); /* The second time it has met a fern with its behind. */ if (n.n === 2) { let i = 0; FERNS.forEach(([a, b], j) => { if (Math.hypot(a - pip.x, b - pip.y) < Math.hypot(FERNS[i][0] - pip.x, FERNS[i][1] - pip.y)) i = j }); shake[i] = 1; sneeze = 0 } } else if (n.k === 'save') { const { k: _, step, ...o } = n; if (step) saw = Math.max(saw, step); keep({ ...o, ...(step ? { fernip: step } : {}) }) } else if (n.k === 'leap') { sent = [n.x, n.y]; pip.path = []; pip.wait = 0; pip.hop = { x0: pip.x, y0: pip.y, x1: n.x, y1: n.y, u: 0, d: n.secs, h: n.high } } else if (n.k === 'grass') grass(n.x, n.y); else if (n.k === 'drag') { swingV += 9 * Math.sign(n.x - pip.x || 1); tugged = [n.x - pip.x, n.y - pip.y]; tugT = 0; grass(pip.x, pip.y, 12) } else if (n.k === 'take') h.take(n.secs); else if (n.k === 'oak') { oak = { x: n.x, y: n.y, age: 0 }; keep({ oak }); soil(n.x, n.y, 8); h.changed() }
    else if (n.k === 'look') h.look(n.x, n.y); else if (n.k === 'go') h.lead(n.x, n.y); else if (n.k === 'pat') h.pat(n.secs); else if (n.k === 'soil') soil(n.x, n.y); else if (n.k === 'swing') swingV = -7; else if (n.k === 'wag') { swingV = swing > 0 ? -13 : 13; tug2 = 0 } else if (n.k === 'tug') shaken = 1.2; else if (n.k === 'sneeze') { sneeze = 0; shake.fill(1) }
    else if (n.k === 'thing') { holes.push({ x: clamp(n.x - 7, 412 + BY[0], 490 + BY[0]), y: n.y, what: n.what, wx: n.x + 6, wy: n.y + 4, seed: holes.length + 5, t: 0 }); if (holes.length > 4) holes.shift() }
    else if (n.k === 'beetle') { shake[n.i] = 1; const [x, y] = FERNS[n.i]; if (!bug || bug.t > 2.2) bug = { x: x + 3, y: y + 3, h: 27, v: 10, d: x < 455 + BY[0] ? -1 : 1, t: 0, way: 0, flip: 1 }; else bug.t = Math.min(bug.t, 1.1) }
  }
  /** On which side of it its tail stands while it boasts: away from the child, deep in the shade. */
  const tailSide = () => (hero.x > pip.x ? -1 : 1)
  /** What it looks at: a place, and how high over the ground. */
  const gazeAt = (): [number, number, number] | null => {
    const b = f.body, s = h.sun(), q = f.seed; if (b.gaze === 'none') return null
    if (b.gaze === 'child') return [hero.x, Math.max(hero.y, pip.y + 9), 24]; if (b.gaze === 'boots') return [hero.x, Math.max(hero.y, pip.y + 9), 0]
    if (b.gaze === 'sky') return [pip.x - Math.sign(s.kx || 1) * 40, pip.y + 14, 64]; if (b.gaze === 'under') return f.stone ? [f.stone[0], f.stone[1], 0] : [pip.x + Math.cos(pip.face) * 12, pip.y + 8, 0]
    if (b.gaze === 'tree') return [pip.x + (hero.x > pip.x ? 9 : -9), pip.y + 9, 30]; if (b.gaze === 'tail') return [pip.x + tailSide() * 16, pip.y + 2, 16]; if (b.gaze === 'spot') return [f.spot[0], Math.max(f.spot[1], pip.y + 4), 0]
    if (b.gaze === 'seed') return q ? [q.x, Math.max(q.y, pip.y + 4), q.h] : [pip.x + Math.cos(pip.face) * 12, pip.y + 9, 0]
    return [spots[b.gaze as 'patch'].x, spots[b.gaze as 'patch'].y, 3]
  }
  const tick = () => {
    const DT = 1 / 60; T += DT; for (const o of holes) o.t += DT; if (!f.rooted) patchAge += DT; if (f.first && !f.early) firstAge += DT; if (!kept && f.friend) { kept = true; /* The red button stays where it was found, as something to remember. */ if (!holes.some((o) => o.what === 'button')) holes.unshift({ x: WRONG[0], y: WRONG[1], what: 'button', wx: WRONG[0] + 13, wy: WRONG[1] + 5, seed: 1, t: 99 }) } tugT += DT; tug2 += DT; if (fake && (fake.t += DT) > 1.5) fake = null; if (pip.path.length && f.hidden) FERNS.forEach(([a, b], i) => { if (Math.hypot(a - pip.x, (b - pip.y) * 1.3) < 22) shake[i] = Math.max(shake[i], 0.8) }); hold2 += ((Math.hypot(hero.x - pip.x, hero.y - pip.y) < 40 ? 1 : 0) - hold2) * 0.12; const was = f.step_()
    // Its head comes up out of the grass, stays up while it runs, and goes down again.
    popped += ((f.hidden && !f.drag && (f.peek > 0 || f.feel > 0.25 || pip.path.length > 0) ? 1 : 0) - popped) * (f.peek > 0 || f.feel > 0 ? 0.3 : 0.16); f.step({ hero, at: { x: pip.x, y: pip.y, busy: pip.path.length > 0 || !!pip.hop }, sun: h.sun(), away: h.away(), cave: h.cave(), stood: h.stood, green: h.green, edge: h.edge, finger: h.finger(), soil: h.soil, can: h.can, breaths: h.breaths() }); for (const n of f.news()) heard(n)
    if (was === 'dare' && f.hidden) { ahead = 1.3; popped = 1; stays = true; held0 = [hero.x, hero.y] } if (stays && Math.hypot(hero.x - held0[0], hero.y - held0[1]) > 4) stays = false; ahead = Math.max(0, ahead - DT)
    if (f.friend) { pip.sly = false; return }
    // The child does not take its eyes from it.
    if (!f.hidden && !h.away() && !hero.path.length && f.step_() !== 'wait' && T % (f.early ? 0.3 : 2) < DT) h.look(pip.x, pip.y - 6)
    const b = f.body; pip.sly = f.hidden && f.pulls < 2; pip.act = b.act; pip.mood = b.mood; pip.face = b.face; { const q = gazeAt(); pip.look = q && { x: q[0], y: q[1], h: q[2] } }
    if (Math.hypot(b.to[0] - sent[0], b.to[1] - sent[1]) > 1.5) { sent = [...b.to]; h.walk(b.to[0], b.to[1], b.v) }
    // The curl hangs on a spring: startled by the shade it swings away, then round to the light.
    const s = h.sun(), to = -Math.sign(s.kx || 1) * Math.min(1, Math.abs(s.kx) / 1.6) * (1 + 0.25 * f.crane); swingV += ((to - swing) * 60 - swingV * 6.5) * DT; swing += swingV * DT
    if (f.step_() === 'bump' && f.t > 0.42 && f.t < 0.45) { bumped = 1; shaken = 1 } bumped = Math.max(0, bumped - DT * 0.5); if (f.step_() === 'leaves' && f.help && T % 2.4 < DT) shaken = Math.max(shaken, 0.55); shaken = Math.max(0, shaken - DT * 0.7); sneeze += DT; worm += (((f.step_() === 'ask' && f.help > 0 ? 1 : 0) as number) - worm) * 0.04
  }
  /** Now and then the child looks over there, and then they go down. */
  const clock2 = () => T % 5.2 > 4.2
  const lively = () => {
    const DT = 1 / 60; for (let i = 0; i < 6; i++) {
      shake[i] = Math.max(0, shake[i] - DT * 0.8)
      // A fern bends aside for a face behind it.
      let to = 0; const [x, y] = FERNS[i]; for (const b of f.hidden ? [hero] : [hero, pip]) { const dx = b.x - x + 3, dy = y - b.y; if (dy > 0 && dy < 28 && Math.abs(dx) < 20) to = dx > 0 ? -1 : 1 } aside[i] += (to - aside[i]) * 0.07
    }
    for (let i = crumbs.length - 1; i >= 0; i--) { const c = crumbs[i]; c.t += DT; c.vh -= 230 * DT; c.x += c.vx * DT; c.h += c.vh * DT; if (c.h < 0) { c.h = 0; c.vh = 0; c.vx *= 0.7 } if (c.t > 1.3) crumbs.splice(i, 1) }
    if (bug) { const b = bug; b.t += DT; if (b.h > 0 || b.v > 0) { b.v -= 260 * DT; b.h = Math.max(0, b.h + b.v * DT); if (!b.h) b.v = b.v < -40 ? 26 : 0; b.x += b.d * 9 * DT } else if (b.t < 1.4) b.way += 26 * DT; else { b.flip = 0; if (b.t > 2.1) { const v = 13 + 5 * Math.sin(b.way * 1.1); b.x += b.d * v * DT; b.y += 1.6 * DT; b.way += v * DT * 1.2 } } if (b.t > 9) bug = null }
  }
  const foot2 = (g: G, x: number, y: number) => put(g, pic('low', 18, 14, 8, (q) => { for (const [a, b] of [[-9, 1], [-3, 2], [4, 1.4], [10, 0.6]]) { q.save(); q.translate(a, b); foot(q, 3 + a); q.restore() } }), x, y)
  /** The young oak as it stands in the meadow, with a thin light round it, so that one finds it again: twice as large as in Fernip's hands. */
  const young = (a: number) => pic('oak' + a, 58, 78, 8, (q) => {
    const k = lerp(2.15, 1.35, Math.min(1, a / 6)), one = layer(-58, -78, 116, 86, (r) => { r.scale(k, k); sapling(r, a) }), pale = layer(-58, -78, 116, 86, (r) => put(r, one)), p = pale.c.getContext('2d')!; p.setTransform(1, 0, 0, 1, 0, 0); p.globalCompositeOperation = 'source-in'; p.fillStyle = '#fbffd2'; p.fillRect(0, 0, pale.c.width, pale.c.height)
    glow(q, 0, -20 - a * 3, 34, 28, '#f2ffb4', 0.4); q.globalAlpha = 0.16; for (let i = 0; i < 8; i++) put(q, pale, Math.cos(i * 0.785) * 0.9, Math.sin(i * 0.785) * 0.9 - 0.3); q.globalAlpha = 1; put(q, one)
  })
  const seedPic = (big: boolean) => pic(big ? 'seed' : 'seedS', 16, 46, 8, (q) => fluffy(q, big ? 30 : 15, big ? 8.5 : 8))
  /** What is behind its back is painted before it is. The white hairs stick out over its head, and it does not know that. */
  const hides = (g: G, x: number, y: number) => { const a = pip.shot?.hand; if (f.body.hold !== 'behind' || !a) return; g.save(); g.translate(x + a[0] * 0.6 + (Math.cos(pip.face) > 0 ? -1 : 1) * 2, y + a[1] - 4); g.rotate(0.05 * Math.sin(T * 5)); put(g, seedPic(true)); g.restore() }
  const held = (g: G, x: number, y: number, normal?: () => void) => {
    const w = f.body.hold, a = pip.shot?.hand; if (!a || w === 'behind') return; if (w === 'seed') { put(g, seedPic(false), x + a[0], y + a[1] - 1); return } if (w === 'stone') { put(g, pic('stone', 9, 7, 5, pebble), x + a[0], y + a[1] - 2); return }
    if ( w === 'nut' || w === 'none' || pip.path.length > 0 && w !== 'tree') return
    if (w === 'tree') { const p = pic('tree', 18, 26, 22, (q) => { sapling(q, 0, 0); nut(q) }), k = f.share * hold2, d = hero.x > pip.x ? 1 : -1, arm = pip.act === 'hug' || f.step_() === 'ours' || f.step_() === 'choose' ? 0 : 1, beat = f.step_() === 'ours' && f.t > 1.5 && f.t < 3 ? 0 : 1
      // Always upright, the leaves on top. Pushed over it stands between the two, its root end a little toward the child.
      const X = lerp(x + a[0] + (arm ? (Math.cos(pip.face) < 0 ? -1 : 1) * 5 : d * 8), (hero.x + pip.x) / 2 - d, k), Y = lerp(y + a[1] + 1 + 3 * (1 - arm), (hero.y + pip.y) / 2 - 12.5, k), z = 1 + 0.3 * (1 - arm)
      g.save(); g.translate(X, Y); g.rotate(0.05 * Math.sin(T * 2.2) * beat - d * 0.16 * k); g.scale(z, z); if (!arm) glow(g, 0, -13, 13, 12, '#1f5a3a', 0.4); g.drawImage(p.c, p.x, p.y, p.w, p.h); g.restore()
      // Its paws are before the stem, not behind it.
      if (normal && !arm) { g.save(); g.beginPath(); g.ellipse(x + a[0] + d * 3, y + a[1] + 1, 7 + 3 * k, 4.2, 0, 0, TAU); g.clip(); normal(); g.restore() } } else put(g, pic(w, 9, 9, 9, (q) => thing(q, w as Thing)), x + a[0] * 1.15, y + a[1] - 3)
  }
  return {
    tale: f, get story() { return !f.friend }, get oak() { return oak },
    /** Something is happening that one should not turn away from. */
    get scene() { return !h.away() && !['friend', 'wait', 'back', 'hide', 'rest', 'ask', 'leaves', 'choose', 'carry'].includes(f.step_()) },
    /** The first seed was the child's own. */
    get yours() { return f.yours },
    /** Where the eye goes for it, and how much nearer; the child stays in the picture. */
    focus(): [number, number, number] | null {
      const s = f.step_(), [w0, v0] = h.window(), box = (P: number[][], px: number, up: number, low: number, most: number): [number, number, number] => { const X = P.map((p) => p[0]), Y = P.map((p) => p[1]), x0 = Math.min(...X) - px, x1 = Math.max(...X) + px, y0 = Math.min(...Y) - up, y1 = Math.max(...Y) + low; return [(x0 + x1) / 2, (y0 + y1) / 2, clamp(Math.min(w0 / (x1 - x0), v0 / (y1 - y0)), 1, most)] }
      if (h.cave()) return null
      // All of the glade in the picture and in its middle, and the child too, as long as both fit.
      const all = (): [number, number, number] | null => { const x0 = Math.min(hero.x - 16, GLADE[0] - 62), x1 = Math.max(hero.x + 16, GLADE[0] + 64), y0 = Math.min(hero.y - 48, GLADE[1] - 62), y1 = Math.max(hero.y + 12, GLADE[1] + 54), k = Math.min(w0 / (x1 - x0), v0 / (y1 - y0)); return k < 0.98 ? null : [(x0 + x1) / 2, (y0 + y1) / 2, clamp(k, 1, 1.75)] }
      // It runs ahead, and the eye with it: that is where. There it stays until the child goes.
      if ((s === 'dare' && f.t > 3.6) || (s === 'hide' && (stays || ahead > 0)) || (['rest', 'leaves', 'choose'].includes(s) && ahead > 0)) return all() ?? [GLADE[0] - 3, GLADE[1] - 8, 1.4]
      if (s === 'hide') return all()
      if (f.early) {
        const q = f.seed, me = [hero.x, hero.y], near = Math.hypot(hero.x - BEHIND[0], hero.y - BEHIND[1]) < 118
        // The seed comes down: the child, the seed and two green ears are one picture.
        if (s === 'wait') { if (q && near) return box([me, [BEHIND[0], BEHIND[1] - 8], [q.to[0], q.to[1]]], 20, 62, 34, 1.5); if (q) return box([me, [q.to[0], q.to[1]]], 40, 80, 60, 1.4); return near ? box([me, [BEHIND[0], BEHIND[1] - 8]], 22, 70, 50, 1.4) : null }
        if (s === 'back') return null; if (s === 'race' && f.coming) return q ? box([me, [q.x, q.y]], 44, 80, 60, 1.4) : box([me], 60, 80, 60, 1.4)
        const dx = Math.abs(hero.x - pip.x), dy = Math.abs(hero.y - pip.y); if (dx > 130 || dy > 150) return null; return [lerp(pip.x, hero.x, 0.46), lerp(pip.y, hero.y, 0.4) - 20, clamp(Math.min(w0 / (dx + 84), v0 / (dy + 150)), 1, 1.75)] }
      // The yes: only these two, and one tree.
      if ((s === 'ours' && Math.hypot(hero.x - pip.x, hero.y - pip.y) < 62) || (s === 'choose' && f.t < 1.2)) return box([[hero.x, hero.y - 3], [pip.x, pip.y - 3]], 27, 52, 26, 2.45)
      if (['friend', 'choose', 'carry'].includes(s)) return null
      if (s === 'plant' || s === 'glad') return Math.hypot(hero.x - f.place[0], hero.y - f.place[1]) < 60 ? [f.place[0], f.place[1] - 14, 1.7] : null
      const dx = Math.abs(hero.x - EX), dy = Math.abs(hero.y - EY); if (dx > 118 || dy > 100) return null
      return [lerp(EX, hero.x, dx > 40 ? 0.48 : 0.3), lerp(EY - 6, hero.y - 16, 0.42), clamp(Math.min(w0 / (dx + 86), v0 / (dy + 150)), 1, 1.6)]
    },
    /** Its shade falls clear and dark on the low bright grass. */
    get lit() { return f.hidden || f.boast ? 1 : 0 }, /** The yes goes on: figures are painted finer. */ get two() { return ['ours', 'tree', 'choose', 'carry', 'plant', 'glad', 'bump', 'leaves', 'pull'].includes(f.step_()) },
    /** Whether something of this story stands or lies too near to this place for a tree. */
    full: (x: number, y: number) => FERNS.some(([a, b]) => Math.hypot(a - x, b - y) < 28) || holes.some((o) => Math.hypot(o.x - x, o.y - y) < 28) || Math.hypot(PATCH[0] - x, PATCH[1] - y) < 28 || Math.hypot(LEAVES[0] - x, LEAVES[1] - y) < 20 || (!!f.first && Math.hypot(f.first[0] - x, f.first[1] - y) < 24),
    /** It has just come here before everybody's eyes: it goes down into the grass. */
    arrive(show = false) { if (show && !f.early && !f.friend && Math.hypot(hero.x - EX, hero.y - EY) > 100) ahead = 3.2; if (f.hidden && !recall().dared) popped = 1; sent = [...f.body.to] },
    /** The oak stands in somebody's way, and is moved, once. */
    replant(x: number, y: number) { if (!oak) return; oak = { ...oak, x, y }; keep({ oak }); h.changed() },
    tap: (x: number, y: number) => !h.away() && f.tap(x, y),
    tick(dt: number) { over = Math.min(over + dt, 0.1); while (over >= 1 / 60 - 1e-6) { over -= 1 / 60; tick(); lively() } },
    /** What the painter of the kin must know besides: which moment of its burying, empty hands, and where the Sun is. */
    wish(): { bury?: number; bare?: boolean; sun: number; gx?: number; gy?: number; gh?: number; docked?: boolean } { const s = -h.sun().kx / 2.5; if (f.friend) return { sun: s }; const b = f.body, [gx, gy, gh] = gazeAt() ?? []; return { sun: s, ...(gx === undefined ? {} : { gx, gy, gh }), bare: b.hold !== 'nut', docked: f.boast || (f.step_() === 'wait' && !f.seed && !pip.path.length) || (f.hidden && !f.peek && !f.feel && popped < 0.2), ...(b.bury === undefined ? {} : { bury: b.bury }) } },
    /** Who stands there has a leaf before the face. */
    veil: (x: number, y: number) => (!!oak && Math.abs(x - oak.x) < 28 && y < oak.y + 1 && y > oak.y - 46) || (f.friend && FERNS.some(([a, b]) => Math.abs(x - a) < 13 && y < b && y > b - 24)),
    /** What lies on the ground, before anything stands on it. */
    ground(g: G) {
      const over2 = 1 - sm(3, 9, patchAge), at0 = g.globalAlpha; if (f.fresh && !f.friend && over2 > 0) { g.globalAlpha = at0 * over2; put(g, pic(f.open ? 'hole' : 'patch', 20, 10, 11, (q) => earth(q, !!f.open, 9)), PATCH[0], PATCH[1]); if (worm > 0.03) { const w = worm * (0.6 + 0.4 * Math.sin(T * 1.7)), x = PATCH[0] + 5, y = PATCH[1] - 1, P = curve([[x, y], [x + 0.6 * Math.sin(T * 2), y - 4 * w], [x + 2.6 * Math.sin(T * 1.3), y - 8 * w]], false, 5); ribbon(g, P, 2.4, '#b9605c'); ribbon(g, P.map(([a, b]) => [a - 0.4, b]), 1.1, '#f0a08c') } }
      g.globalAlpha = at0
      // Its very first treasure: a small dark place that smells of earth. And the pebble that lies on nothing.
      if (f.first && firstAge < 30) { g.globalAlpha = at0 * (1 - sm(22, 30, firstAge)); g.save(); g.translate(f.first[0], f.first[1]); g.scale(0.62, 0.62); put(g, pic('patch', 20, 10, 11, (q) => earth(q, false, 9))); g.restore(); g.globalAlpha = at0 }
      if (f.stone) put(g, pic('stone', 9, 7, 5, pebble), f.stone[0], f.stone[1])
      // Where it has dug for nothing the grass closes again: blade by blade, within ten seconds.
      for (const o of holes) { const a = 1 - sm(5, 9.5, o.t); if (a > 0) { g.globalAlpha = at0 * a; put(g, pic('hole' + (o.seed % 3), 20, 10, 11, (q) => earth(q, true, 20 + (o.seed % 3))), o.x, o.y); g.globalAlpha = at0; const k = sm(4, 8, o.t); if (k > 0) { g.save(); g.translate(o.x, o.y + 3); g.scale(1, k); g.globalAlpha = at0 * Math.min(1, a * 3); put(g, pic('over', 20, 14, 8, (q) => { for (let i = 0; i < 5; i++) { q.save(); q.translate(-11 + i * 5.5, (i % 2) * 3 - 2); tuft(q, 0, 0, 7, 6, 70 + i, ['#2f7d3c', '#57a83e', '#93d04a', '#c4e86a'], 0.1, 1.4); q.restore() } })); g.restore(); g.globalAlpha = at0 } } if (o.what) { g.save(); g.translate(o.wx, o.wy); g.scale(1, 0.72); put(g, pic(o.what, 9, 9, 9, (q) => thing(q, o.what!))); g.restore() } }
      // Where the finger is, there it would stand: a soft ring, and the two leaves as light.
      if (f.aim) { const [x, y] = f.aim, b = h.still() ? 0.5 : 0.5 + 0.5 * Math.sin(T * 4); glow(g, x, y, 34, 17, '#f4ffb0', 0.5, 'screen'); g.strokeStyle = fade('#fbffd8', 0.9); g.lineWidth = 1.7; g.beginPath(); g.ellipse(x, y, 17 + b, 8 + b * 0.5, 0, 0, TAU); g.stroke(); g.globalAlpha = at0 * 0.55; const p = young(0); g.drawImage(p.c, x + p.x, y + p.y, p.w, p.h); g.globalAlpha = at0 }
      if (oak) put(g, pic('bed', 20, 10, 11, (q) => { q.globalAlpha = 0.85; earth(q, false, 9) }), oak.x, oak.y)
    },
    /** What stands: for the list that is painted from back to front. */
    items(): { y: number; o: (g: G) => void }[] {
      const L = FERNS.map(([x, y], i) => ({ y, o: (g: G) => { const s = h.sun(), u = f.hidden ? 0.3 : gust(x, y - 20, T + i), bow = -Math.sign(s.kx || 1) * Math.min(1, Math.abs(s.kx) / 1.6) * (0.86 + 0.06 * i % 0.14) + (h.still() ? 0 : (u - 0.3) * 0.3), k = shake[i]; const p = fernPic(i % 3, bow); if (k > 0.01 || Math.abs(aside[i]) > 0.01) { g.save(); g.translate(x, y); g.rotate(aside[i] * 0.62); g.transform(1, 0, Math.sin(k * 26) * 0.2 * k, 1, 0, 0); put(g, p); g.restore() } else put(g, p, x, y) } }))
      if (f.rooted) L.push({ y: LEAVES[1], o: (g) => { if (!f.rooted) return; const [x, y] = LEAVES, u = h.still() ? 0 : gust(x, y, T) * 0.1 + 0.03 * Math.sin(T * 1.3), q = f.pulled * 13; g.save(); g.translate(x, y); g.beginPath(); g.rect(-30, -60, 60, 60.5); g.clip(); g.transform(1, 0, u + Math.sin(shaken * 24) * 0.34 * shaken, 1 + 0.12 * Math.sin(shaken * 30) * shaken, 0, 0); put(g, pic(q ? 'drawn' : 'two', 18, 26, 22, (r) => { glow(r, 0, -11, 17, 14, '#eaff9c', 0.4); r.save(); r.scale(1.2, 1.2); sapling(r, 0, 0); if (q) nut(r); r.restore() }), 0, 1 - q); g.restore() } })
      if (oak) { const a = oak.age, [x, y] = [oak.x, oak.y]; L.push({ y: y + 0.5, o: (g) => { const u = h.still() ? 0 : gust(x, y, T) * 0.12, up = f.step_() === 'plant' ? 0.62 + 0.38 * sm(1.6, 2.4, f.t) : 1; g.save(); g.translate(x, y); g.transform(1, 0, u, up, 0, 0); put(g, young(a)); g.restore() } }) }
      return L
    },
    /** Behind the big stone only two green leaves stand over the edge; they turn to whoever speaks, and duck. */
    ears(g: G, normal: () => void, duck = false) { sunk += ((duck ? 24 : EARS) - sunk) * 0.16; g.save(); g.beginPath(); g.rect(pip.x - 60, pip.y - 90, 120, 78.5); g.clip(); g.translate(-2, sunk); normal(); g.restore() },
    /** Fernip while its story lasts; `normal` paints it as ever. */
    paint(g: G, normal: () => void) {
      const { x, y } = pip, s = f.step_(), quiet = h.still()
      if (s === 'hide' && popped > 0.03) { // Ears and eyes over the grass, and the tail that ran away with them.
        g.save(); g.beginPath(); g.rect(x - 60, y - 90, 120, 89); g.clip(); g.translate(0, (1 - popped) * 26 + 7); normal(); g.restore(); foot2(g, x, y); if (popped > 0.5) return }
      if (s === 'hide' || (s === 'out' && f.t < 0.06)) {
        const n = f.pulls, u = s === 'out' ? 1 : f.drag, c = f.crane, k = f.strain, side = -Math.sign(h.sun().kx || 1)
        // How deep it still sits in the grass: only the tip, then two ears, then its whole back; and with the third pull all of it.
        const DEEP = [30, 10, 5, 0], deep = u > 0 ? lerp(DEEP[n - 1], DEEP[n], 1 - (1 - u) ** 2.4) : DEEP[n], tail: Spot = [side * (n > 1 ? 11 : 8), n > 1 ? -1 : 1]
        // The tip reaches for the light, trembles, and pulls: it is all stretched out before anything follows.
        const reach = u > 0 ? Math.sin(Math.PI * Math.min(1, u * 1.25)) : 0, dir = Math.sign(tugged[0] || side), wob = quiet ? 0 : Math.sin(T * 9) * 0.05 * c + Math.sin(T * 34) * (0.07 * k + 0.075 * f.shiver) + (pip.path.length && !u ? Math.sin(T * 31) * 0.16 : 0)
        // Its light is never laid over the child, who stands just there where the tip is drawn to.
        const tipX = x + side * 6 + 30 * (side * 0.34 * k + dir * 0.75 * reach), clear = sm(16, 40, Math.hypot(tipX - hero.x, y - 30 - (hero.y - 20)))
        const curl = () => { g.save(); g.translate(x + (n ? tail[0] : 0), y + (n ? tail[1] : 0)); g.transform(1, 0, wob - side * (0.34 * k + 0.12 * f.shiver) - dir * 0.75 * reach, 1 - 0.16 * reach, 0, 0); if (c > 0.3 && clear > 0.05) glow(g, side * 6, -30 - 8 * c, 22, 20, '#f6ffb0', 0.5 * c * clear, 'screen'); crosier(g, clamp(swing + wob, -1.6, 1.6), 1 + 0.3 * c + 0.16 * k + 0.3 * reach, 1.08, 1); g.restore() }
        curl(); if (n || u > 0) { const sq = u > 0 ? Math.sin(Math.PI * u) * 0.14 : 0; g.save(); g.beginPath(); g.rect(x - 60, y - 90, 120, n > 2 || (n === 3) ? 110 : 89 + (n > 1 ? 4 : 0)); g.clip(); g.translate(x, y + deep); g.scale(1 + sq, 1 - sq); g.translate(-x, -y); normal(); g.restore(); if (n < 3) foot2(g, x, y + (n > 1 ? 3 : 0)) } else { g.save(); g.translate(x, y); foot(g, 1); g.restore() } return
      }
      // Behind the stone only its ears stand over the edge. When something comes flying, two eyes come up after it.
      sunk += ((s === 'wait' && !pip.hop && !pip.path.length ? (f.body.act === 'poise' ? 9 : f.body.act === 'listen' && !f.seed ? (clock2() ? 24 : EARS) : 3) : 0) - sunk) * (pip.hop ? 1 : 0.16)
      if (sunk > 0.2) { g.save(); g.beginPath(); g.rect(x - 60, y - 90, 120, f.seed || f.body.act !== 'listen' ? 96 : 78.5); g.clip(); g.translate(sunk > 4 ? -2 : 0, sunk); normal(); g.restore(); return }
      hides(g, x, y); normal()
      held(g, x, y, normal)
      // While it boasts, its tail lies in the shade of the child. It does not care for boasting; it goes to the Sun, and is fetched back.
      if (f.boast) { const s1 = tailSide(), k = f.demo, side = -Math.sign(h.sun().kx || 1), snap = Math.exp(-tug2 * 5) * Math.sin(tug2 * 30), wob = quiet ? 0 : Math.sin(T * 34) * 0.05 * k + snap * 0.22
        g.save(); g.beginPath(); g.rect(x - 60, y - 90, 120, 100); g.clip(); g.translate(x + s1 * 15, y - 3); g.transform(1, 0, wob - side * 0.62 * k, 1 + 0.12 * k, 0, 0); if (k > 0.2) glow(g, side * 6, -34, 20, 18, '#f6ffb0', 0.5 * k, 'screen'); crosier(g, clamp(side * (0.5 + 0.6 * k) + wob, -1.6, 1.6), 1 + 0.26 * k, 0.98, 1); g.restore() }
    },
    /** What flies, over all. */
    over(g: G) {
      // Two leaves come up over there, and are only leaves.
      if (fake && fake.t > 0) { const u = sm(0, 0.16, fake.t) * (1 - sm(1.05, 1.4, fake.t)), { x, y } = fake; g.save(); g.beginPath(); g.rect(x - 20, y - 40, 40, 39); g.clip(); g.translate(x, y - 6 + 12 * (1 - u)); for (const d of [-1, 1]) { g.save(); g.scale(d, 1); g.rotate(0.3 + 0.12 * Math.sin(fake.t * 14)); poly(g, curve([[1, 0], [-1.6, -5], [1.4, -12], [5, -6.4], [3, -1]], true, 5), GREEN[1]); poly(g, curve([[1.4, -0.6], [-0.6, -5], [1.6, -10.6], [3.6, -6]], true, 5), GREEN[2]); ribbon(g, [[1.8, -1.6], [1.6, -8.6]], 0.7, GREEN[3]); g.restore() } g.restore(); foot2(g, x, y) }
      const q = f.seed; if (q && !q.down) { g.globalAlpha = 0.3 * (1 - Math.min(1, q.h / 90)); g.fillStyle = '#0c2c3c'; g.beginPath(); g.ellipse(q.x, q.y, 5, 2, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.save(); g.translate(q.x, q.y - q.h - 5); g.rotate(h.still() ? 0 : 0.34 * Math.sin(q.t * 4.4)); put(g, seedPic(false)); g.restore() }
      for (const c of crumbs) { g.globalAlpha = Math.min(1, (1.3 - c.t) * 3); g.fillStyle = c.c; g.beginPath(); g.ellipse(c.x, c.y - c.h, c.r, c.r * 0.8, 0, 0, TAU); g.fill() } g.globalAlpha = 1
      // The sneeze: a small ring of gold dust, thrown out along its breath.
      if (sneeze < 1.1) { const d = pip.face > Math.PI / 2 ? -1 : 1; for (let i = 0; i < 12; i++) { const a = ((i * 0.618) % 1) - 0.5, v = 14 + 22 * ((i * 0.37) % 1), q = 1 - Math.exp(-sneeze * 3.4); g.globalAlpha = (1 - sneeze / 1.1) * 0.9; g.fillStyle = i % 3 ? '#ffe9a0' : '#fff8dc'; g.beginPath(); g.arc(pip.x + d * (9 + v * q * Math.cos(a)), pip.y - 23 + v * q * Math.sin(a) + 7 * sneeze * sneeze, 0.8 + (i % 3) * 0.45, 0, TAU); g.fill() } g.globalAlpha = 1 }
      if (bug) { const b = bug, a = Math.min(1, (9 - b.t) * 1.5); g.globalAlpha = a * 0.4; g.fillStyle = '#0c2c3c'; g.beginPath(); g.ellipse(b.x, b.y + 1.6, 6, 1.8, 0, 0, TAU); g.fill(); g.globalAlpha = a; g.save(); g.translate(b.x, b.y - b.h); beetle(g, b.d, b.way, b.flip, b.t > 1.4 && b.t < 2.1 ? Math.max(0, Math.sin((b.t - 1.4) * 27)) : 0); g.restore(); g.globalAlpha = 1 }
    },
    /** In the evening light the bright things keep a little of their own. */
    get bump() { return bumped },
  }
}
export type Glade = ReturnType<typeof makeGlade>
