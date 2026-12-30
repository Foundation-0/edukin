/**
 * Cobblet in the cave of the crystals, once it is a friend: it comes up through its arch behind the child, or out of it when the child
 * comes in from the valley, and walks along as far as two paces from the fall. There it puts down a paw and draws it back: the whole
 * ground is shouting. Outside, by this door, it cannot follow yet.
 *
 *   along.come('below' | 'arch')   the child is here now    along.gone()   the child is not here any more
 *   along.step(dt, still)          along.body               null, or the body that is to be sorted among the others
 *   along.draw(g)                  along.tap(x, y)          along.waits    the child waits a moment at the door, the first time
 */
import type { G } from './lib'
import { ARCH, onStair } from './arch'
import { cobPicture, newCobblet, puff, stepCobblet, type CobAct, type Cobblet } from './cobblet'
import { can, route, type Step } from './go'
import { EXIT } from './inside'
import { keep, recall } from './memory'
import { say } from './band'
import { knock } from './sound'
/** Two paces from the fall. */
const STOP = [282, 391] as const
const NIGHT = '#10295c'
interface One { x: number; y: number; vx: number; vy: number; here: number; path: { x: number; y: number }[] }
export const makeAlong = (w: { hero: One; kin: One[]; hides(x: number, y: number): boolean }) => {
  let c: Cobblet | null = null, climb = 0, wait = 0, path: Step[] = [], think = 0, act: CobAct = 'stand', at = 0, mode: 'climb' | 'with' | 'door' | 'home' = 'with', held = 0, said = false, side = 1, T = 0, glad = 0
  const body = { id: 'cob', x: 0, y: 0, z: 0, vx: 0, vy: 0, here: 1, hop: null, path }
  const far = (x: number, y: number) => Math.hypot(c!.x - x, (c!.y - y) * 1.2), toDoor = () => Math.hypot(w.hero.x - EXIT[0], w.hero.y - EXIT[1])
  /** On the other side of the child one gets behind its back, and never before its face. */
  const go = (x: number, y: number) => { if (!c) return; const h = w.hero, over = (x - h.x) * (c.x - h.x) < 0 && Math.min(y, c.y) > h.y - 26 && Math.abs(c.x - h.x) < 90 && can(2, h.x, h.y - 27), a = over ? route(2, c.x, c.y, h.x, h.y - 27) : [], z = over ? route(2, h.x, h.y - 27, x, y) : route(2, c.x, c.y, x, y); if (a && z) path = a.concat(z) }
  /** Where it walks: at the side of the child, a little farther back, and before no crystal and nobody. */
  const beside = (): [number, number] | null => {
    let best: [number, number] | null = null, b = 1e9
    for (const s of [side, -side]) for (const q of [37, 44, 54, 66]) for (const dy of [-5, 2, -14, 12]) { const x = w.hero.x + s * q, y = w.hero.y + dy; if (!can(2, x, y) || !can(2, x - 12, y) || !can(2, x + 12, y) || Math.hypot(x - EXIT[0], y - EXIT[1]) < 54) continue; let v = far(x, y) * 0.5 + q + Math.abs(dy) * 0.6 + (w.hides(x, y) || w.hides(x - 12, y) || w.hides(x + 12, y) ? 90 : 0); for (const o of w.kin) if (o.here === 1) { const e = o.path[o.path.length - 1] ?? o; if (Math.hypot(e.x - x, (e.y - y) * 1.3) < 33) v += 60 } if (v < b) { b = v; best = [x, y] } }
    return best
  }
  const A = {
    get body() { return c && mode !== 'climb' ? body : null },
    /** The first time the child does not go through the falling water before it has heard this. Never for long. */
    get waits() { return !!c && !said && !recall().loud && held < 6 && w.hero.here === 1 },
    get state() { return { mode, x: c?.x ?? 0, y: c?.y ?? 0, act, said } },
    come(from: 'below' | 'arch') { if (recall().cobblet < 3) return; c = newCobblet({ x: ARCH[0], y: ARCH[1] + 4, act: 'stand', face: 1.7 }); mode = 'climb'; climb = 1; wait = from === 'below' ? 1.1 : 2.6; path = []; act = 'stand'; held = 0; said = false; glad = 0 },
    gone() { c = null },
    tap(x: number, y: number): boolean { if (!A.body || Math.hypot(x - c!.x, y - c!.y + 16) > 25) return false; path = []; glad = 1.8; knock(0.25, 118); return true },
    step(dt: number, still: boolean) {
      if (!c) return; T += dt; const h = w.hero; let x = c.x, y = c.y, face: number | undefined, gaze: { x: number; y: number; h: number } | undefined = { x: h.x, y: h.y, h: 26 }
      if (mode === 'climb') { // Out of its own door, one step after the other. The arch hides what is still below.
        if ((wait -= dt) > 0) { stepCobblet(c, dt, { x, y, act: 'stand', still }); return }
        climb = Math.max(0, climb - dt / 1.5); stepCobblet(c, dt, { x: ARCH[0], y: ARCH[1] + 4 + 14 * (1 - climb), act: 'stand', face: 1.6, gaze, still }); body.x = c.x; body.y = c.y
        if (!climb) { mode = 'with'; think = 0.2; path = [{ x: ARCH[0] - 4, y: ARCH[1] + 22 }] } return
      }
      glad = Math.max(0, glad - dt); think -= dt; const d = far(h.x, h.y), door = toDoor() < 66 || (h.path.length > 0 && Math.hypot(h.path[h.path.length - 1].x - EXIT[0], h.path[h.path.length - 1].y - EXIT[1]) < 12)
      if (toDoor() < 9) held += dt; else held = 0
      if (door && mode === 'with') { mode = 'door'; at = 0; go(STOP[0], STOP[1]) }
      if (mode === 'door' && !door && toDoor() > 90) { mode = 'with'; think = 0 }
      if (mode === 'with' && think <= 0 && !glad) { think = 0.5; if (Math.abs(h.vx) > 12) side = h.vx > 0 ? -1 : 1; const e = path[path.length - 1] ?? c; const l = Math.hypot(e.x - h.x, e.y - h.y), hs = h.path[h.path.length - 1]; if ((d > 62 && l > 60) || (l < 30 && !hs) || w.hides(e.x, e.y)) { const p = beside(); if (p) go(p[0], p[1]) } }
      if (path.length) { const p = path[0], l = Math.hypot(p.x - x, p.y - y), v = (mode === 'door' || d > 110 ? 62 : 44) * dt; if (l <= v + 0.3) { x = p.x; y = p.y; path.shift() } else { x += ((p.x - x) / l) * v; y += ((p.y - y) / l) * v } face = Math.atan2((p.y - c.y) / 0.8, p.x - c.x); act = 'stand' }
      else if (glad > 0) act = 'glad'
      else if (mode === 'door' && far(STOP[0], STOP[1]) < 6) { // A paw goes down on the wet stone, and comes back at once.
        const was = at; at += dt; act = at < 0.35 ? 'stand' : at < 1.5 ? 'paw' : at < 2.5 ? 'listen' : 'sit'; gaze = at < 2 ? { x: EXIT[0] + 20, y: EXIT[1] + 26, h: 2 } : { x: EXIT[0], y: EXIT[1], h: 20 }; face = 2.75
        if (was < 1.5 && at >= 1.5) { puff(c, 'thump'); knock(0.5, 70); if (!recall().loud) say('The whole ground is shouting.', 'stone') } if (at > 3.4 && !said) { said = true; keep({ loud: true }) }
      } else { act = T % 14 < 8 ? 'sit' : 'stand'; face = Math.atan2((h.y - c.y) / 0.8, h.x - c.x) * 0.35 + 1.57 * 0.65 }
      stepCobblet(c, dt, { x, y, act, face, gaze, mood: 'calm', whole: true, still, paw: act === 'paw' ? { x: STOP[0] - 17, y: STOP[1] - 6, h: 0 } : undefined })
      body.vx = (c.x - body.x) / dt; body.vy = (c.y - body.y) / dt; body.x = c.x; body.y = c.y; body.path = path as typeof body.path
    },
    draw(g: G) { if (!c || mode === 'climb') return; const d = Math.hypot(c.x - 326, (c.y - 350) * 1.2), p = cobPicture(c, { col: NIGHT, a: Math.round((0.12 + 0.2 * Math.min(1, Math.max(0, (d - 60) / 130))) * 25) / 25 }); g.drawImage(p.c, c.x - p.ox / 2, c.y - p.oy / 2, p.c.width / 2, p.c.height / 2) },
    /** In the hole of the arch, while it comes up. */
    inArch(g: G) { if (!c || mode !== 'climb' || wait > 0) return; g.save(); g.translate(ARCH[0], ARCH[1] + 14 * (1 - climb)); onStair(g, c, climb); g.restore() },
  }
  return A
}
