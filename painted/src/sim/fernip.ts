/**
 * Fernip on the lawn: a body of 12 kg with quick legs and a will of its own. "Whose acorn?" is all it thinks of.
 *
 * Nothing in here is a story and nothing is counted. What it does follows from three things that can be seen: who has the acorn, how far
 * the child is, and how much breath it has left.
 *   - The child has it: its ears go up, it comes and dances round that hand. If the child stands still, it bites into the acorn, and both pull.
 *     In the tug only what the child itself adds counts, with its legs or with the finger. Whoever only stands there loses it.
 *     Once it has lost a tug it changes its mind: it sits, looks at the acorn and then out into the open, and waits for a throw. It bites again only after the child has done something.
 *   - Nobody has it: both run for it.
 *   - Fernip has it: it crouches and looks, and is off when one comes near. It swerves, it tires, it flops down. A knock, and the acorn flies.
 * If nobody follows, it brings the acorn back, once, and then it plays by itself. At the very beginning it only lies there.
 */
import { GRAVITY, SQUASH, STEP, depth, kind, open, rise, toGround } from './ground'
import { legs, type Legs } from './legs'
import { die, kick, type Body, type Event, type Wish, type World } from './world'
import type { Play } from './things'
import { way, type Point } from './way'
export type Mind = 'lie' | 'nudge' | 'wait' | 'race' | 'bank' | 'beg' | 'bite' | 'tug' | 'dare' | 'flee' | 'puff' | 'flop' | 'offer' | 'give' | 'toy' | 'tail' | 'scold' | 'daze' | 'hope' | 'hello'
export interface Fernip extends Body {
  st: Mind; /** s in it */ st0: number; /** the way it looks, one long */ dx: number; dy: number; wx: number; wy: number
  /** s left of rolling head over heels, and how far round it is. */ tumble: number; spin: number; roll: number; /** s of breath */ wind: number; awake: boolean; held: boolean; nudged: boolean; offered: boolean; alone: number
  /** s that it still sits dizzy after a knock. */ daze: number; /** It has lost a tug, and waits for a throw. */ hopes: boolean
  /** In the tug: s, pulls so far, the pull of the spring just now (kg px/s2), what the child adds (0 to 1), and how it stands: 1 the child has won, -1 Fernip. */ pull: { t: number; n: number; F: number; e: number; s: number; low: boolean } | null
  /** He is not in the picture at all, and nobody can touch him. */ here: boolean; /** Somebody else moves his feet: a story (wish.ts), through `steer`. He is then no body of his own will. */ led: boolean
  /** Where he can be seen. Out of it with the acorn he does not stay: he comes after the child. */ seen: ((X: number, Y: number) => boolean) | null; steer(to: [number, number], look: [number, number] | null, blind?: boolean): void
  /** While somebody else moves his feet: what he does with his body, and how he looks. `bury`: so far in his digging (kin/plans/squirrel.ts), `lean`: he hangs back on something, `tree`: he has it in his arms, `gaze`: where he looks, ground px and height. */ show: { act: string; mood: string; bare?: boolean; bury?: number; lean?: number; tree?: boolean; nut?: boolean; gaze?: [number, number, number] } | null
  tail(): [number, number]; near(): boolean; mind(w: Wish): void; arm(w: Wish): void; hit(v: number): void; woke(): void; grabbed(): void; tugs(by: 'nut' | 'tail'): void; reset(): void
}
const LEGS: Legs = { power: 1.35, top: 170, tau: 0.09 }, HOME = toGround(495, 790), START = toGround(507, 775)
/** How fast, px/s; how long its breath lasts, how long it puffs along, how long it lies flat, s; where it begins to wait, and where it stops, px. */
export const RUNS = { fast: 170, wind: 1.6, slow: 65, puff: 2, flop: 2.5, gap: 80, stop: 105 }
/** How the tug goes on: what a steady pull wins in a second, what every new pull wins at once, what is lost in a second without one; and the shove of both pairs of legs when it comes loose, kg px/s. */
export const TUG = { steady: 0.45, jerk: 0.33, lost: 0.67, shove: 900, k: 800 }
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export function makeFernip(w: World, p: Play): Fernip {
  const c = w.child; let side = 1, swap = 1, still = 0, goal: [number, number] | null = null, home: [number, number] = [...HOME], tail = 0, asked = 0, toys = 0, charge = false, walked = 0, best = 1e9, idle = 0, wasX = 0, wasY = 0, ford: Point[] | null = null, held0 = 0, heldX = 0, heldY = 0, urge = 0
  const say = (k: string, v: number, who = 'fernip') => p.say.push({ k, X: f.X, Y: f.Y, v, who } as Event)
  const go = (s: Mind) => { if (f.st !== s) { f.st = s; f.st0 = 0 } }
  const fresh = () => ({ X: START[0], Y: START[1], Z: 0, vx: 0, vy: 0, vz: 0, st: 'lie' as Mind, st0: 0, dx: -0.7, dy: 0.7, wx: 0, wy: 0, tumble: 0, spin: 0, roll: 0, wind: RUNS.wind, awake: false, held: false, nudged: false, offered: false, alone: 0, pull: null, daze: 0, hopes: false, here: true, led: false, show: null })
  const f: Fernip = { id: 'fernip', m: 12, r: 6, fx: 0, fy: 0, seen: null, ...fresh(), steer: (to, look, blind) => steer(to, look, blind),
    tail: () => [f.X - f.dx * 9, f.Y - f.dy * 9], near: () => Math.hypot(f.X - c.X, f.Y - c.Y) < 62 && (f.st === 'beg' || f.st === 'bite'),
    reset: () => { Object.assign(f, fresh()); side = 1; swap = 1; still = tail = asked = toys = 0; charge = false; goal = null; home = [...HOME]; walked = idle = wasX = wasY = held0 = 0; best = 1e9; ford = null },
    woke: () => { if (!f.awake) { f.awake = true; go('race') } f.offered = false },
    /** Bumped: a hard knock sends it head over heels, and the acorn flies. */
    hit(v) { if (f.st === 'tug' || f.led) return; f.awake = true; const limp = f.st === 'flop' || f.st === 'puff'; if (v < (limp ? 24 : 60)) return; f.tumble = Math.min(0.75, 0.28 + v / 330); f.roll = f.vx < 0 ? -1 : 1; f.spin = 0; f.daze = 1.2; say('squeak', v); if (p.acorn.by === 'fernip' || p.acorn.by === 'both') loose(42); f.wind = Math.min(f.wind, 0.8); go('race') },
    /** A hand has its tail. */
    grabbed() { f.awake = true; f.daze = 0; f.held = true; tail = 0; if (p.acorn.by === 'fernip') f.tugs('tail'); else { go('tail'); say('squeak', 60) } },
    tugs(by) { f.held = false; if (f.st === 'tug') return; const weary = f.st === 'flop' || f.st === 'puff'; f.awake = true; f.daze = 0; f.pull = { t: 0, n: 0, F: 0, e: 0, s: weary ? 0.35 : 0, low: true }; p.acorn.by = 'both'; if (!p.grip('acorn')) p.hands.push({ thing: 'acorn', ox: p.acorn.X - c.X, oy: p.acorn.Y - c.Y, X: 0, Y: 0, finger: true, key: false, t: 0, u: 0, fx: 0, fy: 0, far: 20, strain: 0, lean: 0 }); if (by === 'tail') p.drop('fernip'); go('tug'); say('growl', 50) },
    mind(wish) {
      if (!f.here) return; if (f.led) { f.st0 += STEP; return }
      if (f.seen && over()) { f.st0 += STEP; return }
      const A = p.acorn, dx = c.X - f.X, dy = c.Y - f.Y, d = Math.hypot(dx, dy) || 1, cv = Math.hypot(c.vx, c.vy), wants = Math.hypot(wish.way[0], wish.way[1]) > 8 || !!c.goal || !!wish.goal
      f.st0 += STEP; if (wants || wish.hold?.length) { asked = 0; toys = 0 } else asked += STEP; walked += cv * STEP; if (f.hopes && walked > 130) f.hopes = false; still = cv < 15 ? still + STEP : 0
      let to: [number, number] = [0, 0], look: [number, number] | null = [dx / d, dy / d]
      const run = (X: number, Y: number, v: number, stop = 3) => { const x = X - f.X, y = Y - f.Y, l = Math.hypot(x, y); if (l > stop) { const q = Math.min(v, Math.max(24, l * 7)) / l; to = [x * q, y * q] } return l }
      if (f.tumble > 0) { f.tumble -= STEP; f.spin = f.spin + STEP * 9.5; f.wx = f.wy = 0; if (f.tumble <= 0) { f.tumble = 0; f.spin = 0 } return }
      if (f.daze > 0 && f.st !== 'tug' && !f.held) { f.daze -= STEP; go('daze'); steer([0, 0], look); if (f.daze <= 0) go('race'); return }
      // It wakes when one comes near it.
      if (!f.awake) {
        if ((d < 46 && (wants || cv > 10)) || A.by) { f.awake = true; go(A.by ? 'race' : 'hello'); say('chirp', 60) }
        else if (f.st === 'lie' && !f.nudged && w.t > 6 && asked > 6) go('nudge')
        else if (f.st === 'nudge') { // The only invitation: one push with the nose, so that the acorn rolls to the child's feet.
          const ax = A.X - c.X, ay = A.Y - c.Y, l = Math.hypot(ax, ay) || 1; if (run(A.X + (ax / l) * 11, A.Y + (ay / l) * 11, 62, 2) < 3.2) { const v = Math.sqrt(2 * 0.12 * GRAVITY * Math.max(4, l - 15)); A.vx = (-ax / l) * v; A.vy = (-ay / l) * v; A.loose = 0; f.nudged = true; go('wait'); say('nudge', 30) } look = null }
        steer(to, look); return }
      if (f.st === 'tug') { const v = 22 + 14 * Math.max(0, Math.sin((f.pull?.t ?? 0) * 11)); f.wx = (-dx / d) * v; f.wy = (-dy / d) * v; f.dx = dx / d; f.dy = dy / d; return }
      if (f.held) { tail += STEP; go('tail'); if (tail > 1.15) { p.tear('fernip'); go('scold'); say('slip', 40); say('scold', 60) } steer([(-dx / d) * 150, (-dy / d) * 150], null, true); return }
      if (f.st === 'hello') { if (f.st0 < 0.85 && !A.by && Math.hypot(A.vx, A.vy) < 20) { steer([0, 0], look); return } go('race') }
      if (f.st === 'tail') go('scold')
      if (f.st === 'scold') { if (f.st0 < 0.9) { steer([0, 0], look); return } go('race') }
      if (A.by === 'fernip') has(); else if (A.by === 'child') { // It dances round the hand that has it.
        f.offered = false; f.alone = 0; if ((swap -= STEP) < 0) { swap = 0.5 + die(w) * 0.9; side = die(w) < 0.65 ? side : -side }
        if (f.hopes) { // Sits a little way off: the acorn, the child, and then out into the open, where it might fly.
          if (f.st !== 'hope') { go('hope'); side = c.X > 320 ? 1 : -1 } const u = f.st0 % 4.2; if (d > 74 || d < 30) run(c.X - (dx / d) * 48, c.Y - (dy / d) * 48, 110); else if (u > 2.6 && f.st0 > 2.6) { const l = Math.hypot(HOME[0] - f.X, HOME[1] - f.Y) || 1; look = l > 40 ? [(HOME[0] - f.X) / l, (HOME[1] - f.Y) / l] : [-dx / d, -dy / d] } }
        else if (still > 2 && f.st0 > 2 && f.st === 'beg' && d < 90 && !wet(c.X, c.Y)) go('bite'); else if (f.st !== 'bite' || cv > 40) go('beg')
        if (f.st === 'hope') { /* it only sits */ } else if (f.st === 'bite') { if (run(A.X, A.Y, 90, 2) < 13 || d < 15 || (/* in a corner the child itself is in the way */ f.st0 > 2.5 && d < 26)) f.tugs('nut') } else { const a = Math.atan2(-dy, -dx) + side * 0.55, R = 40; if (Math.abs(d - R) > 7 || swap > 0.42 || cv > 20) run(c.X + Math.cos(a) * R, c.Y + Math.sin(a) * R, cv > 60 ? 158 : 96) }
      } else { // Nobody has it: who is first?
        const sea = wet(A.X, A.Y), l = Math.hypot(A.X - f.X, A.Y - f.Y); f.alone = 0; f.hopes = false
        // It cannot get there: after a while it sits down where it is and looks, first at the acorn and then at the child.
        if (Math.hypot(A.X - wasX, A.Y - wasY) > 14) { wasX = A.X; wasY = A.Y; best = 1e9; idle = 0 } if (l < best - 6) { best = l; idle = 0 } else if (A.loose > 0.5) idle += STEP; const stuck = idle > 2.4 && l > 16
        if (f.offered) { go(f.st === 'toy' ? 'toy' : 'give'); if (f.st0 > 10 && f.st === 'give') { go('toy'); toys = 0; goal = null; charge = false } if (f.st === 'toy') toy(run); else if (l < 13) run(f.X - (A.X - f.X), f.Y - (A.Y - f.Y), 50) }
        else if (stuck) { go('bank'); if (f.st0 % 3.4 < 1.9) look = [(A.X - f.X) / l, (A.Y - f.Y) / l] }
        else if (sea) { go('bank'); const q = Math.min(1, 46 / (l || 1)); if (l > 60 && !wet(f.X + (A.X - f.X) * q, f.Y + (A.Y - f.Y) * q)) run(A.X, A.Y, 100); look = [(A.X - f.X) / (l || 1), (A.Y - f.Y) / (l || 1)] }
        else { if (f.st === 'bank' || f.st === 'give' || f.st === 'toy') go('race'); if (f.st !== 'race') go('race'); if (A.loose > 0.42) { const k = Math.min(0.3, l / 300); run(A.X + A.vx * k, A.Y + A.vy * k, 146, 1); look = null; if (l < 10 && A.Z < 9 && A.loose > 0.5 && Math.hypot(A.vx - f.vx, A.vy - f.vy) < 230) { A.by = 'fernip'; A.Z = 6; f.wind = Math.max(f.wind, 1.1); f.alone = 0; go(d < 60 ? 'flee' : 'dare'); home = off() > 1.25 ? [f.X, f.Y] : [...HOME]; say('snap', 60) } } } }
      steer(to, look)
      function has() {
        // One does not follow: closing in counts, standing about does not.
        const near = (-(c.vx * dx + c.vy * dy) / d) > 18; f.alone = near || d < 58 ? Math.max(0, f.alone - 2 * STEP) : f.alone + STEP
        if (f.seen && f.st !== 'offer' && d > 70 && !f.seen(f.X, f.Y)) { go('dare'); f.st0 = 0; run(c.X, c.Y, RUNS.fast, 60); look = null; return }
        if (f.alone > 6 && f.st !== 'offer') { go('offer') }
        if (f.st === 'offer') { if (near && cv > 40 && d < 60) { f.alone = 0; go('flee') } else { const x = c.X - (dx / d) * 40, y = c.Y - (dy / d) * 40; if (run(x, y, 110, 2) < 4) { A.by = null; A.loose = 0; A.X = f.X + (dx / d) * 9; A.Y = f.Y + (dy / d) * 9; A.vx = A.vy = 0; A.Z = 0; f.offered = true; f.alone = 0; go('give'); say('chirp', 50) } return } }
        if (f.st !== 'flee' && f.st !== 'puff' && f.st !== 'flop') { go('dare'); f.wind = Math.min(RUNS.wind, f.wind + STEP * 1.2); if ((d < 60 && f.st0 > 0.35) || (d < 84 && near && cv > 90)) { go('flee'); f.wind = Math.max(f.wind, 1.2); home = off() > 1.25 ? [f.X, f.Y] : [...HOME]; say('chirp', 70) } return }
        if (f.st === 'flop') { if (f.st0 > RUNS.flop) { f.wind = RUNS.wind; go(d < 90 ? 'flee' : 'dare') } return }
        f.wind -= STEP; if (f.wind <= 0 && f.st === 'flee') { go('puff'); say('pant', 40) } if (f.st === 'puff' && f.st0 > RUNS.puff) { go('flop'); say('flop', 60); return }
        if (d > RUNS.stop && f.st0 > 0.3) { if (cv < 40) go('dare'); return }
        const tired = f.st === 'puff'; if ((swap -= STEP) < 0) { swap = 0.5 + die(w); side = -side }
        let ax = -dx / d, ay = -dy / d; const hx = f.X - home[0], hy = f.Y - home[1], e = Math.hypot(hx, hy) || 1, out = Math.max(0, (e - 84) / 56), k = tired ? 0 : 0.35; ax -= (out * 1.6 * hx) / e; ay -= (out * 1.6 * hy) / e; const bx = ax, by = ay; ax += -by * k * side; ay += bx * k * side
        const l = Math.hypot(ax, ay) || 1, v = tired ? RUNS.slow : d > RUNS.gap ? 100 : RUNS.fast; to = [(ax / l) * v, (ay / l) * v]; look = null }
      /** By itself: it takes a run at a stone, sees it roll, and sits down after the third time. */
      function toy(go2: typeof run) {
        const s = p.things.filter((t) => t.what === 'stone' && t.m < 30 && !t.by && !t.wet).sort((a, b) => Math.hypot(a.X - f.X, a.Y - f.Y) - Math.hypot(b.X - f.X, b.Y - f.Y))[0]; if (!s || toys > 2) { return }
        if (!goal) { if (f.st0 < 1.2) { look = [(s.X - f.X) / 30, (s.Y - f.Y) / 30]; return } const x = f.X - s.X, y = f.Y - s.Y, l = Math.hypot(x, y) || 1; goal = [s.X + (x / l) * 34, s.Y + (y / l) * 34]; f.st0 = 0; charge = l < 60 && l > 30 }
        look = null; if (!charge) { if (go2(goal[0], goal[1], 90, 4) < 5 || f.st0 > 4) { charge = true; f.st0 = 0 } } else { const x = s.X - f.X, y = s.Y - f.Y, l = Math.hypot(x, y) || 1; to = [(x / l) * 96, (y / l) * 96]; if (l < s.r + f.r + 1 || f.st0 > 2.5) { toys++; goal = null; charge = false; f.st0 = 0 } } }
    },
    arm(wish) {
      if (!f.here) return; const A = p.acorn; if (A.by === 'fernip') { A.X = f.X + f.dx * 7; A.Y = f.Y + f.dy * 7; A.Z = 8; A.vx = f.vx; A.vy = f.vy; A.vz = 0 }
      // ---- both hold it: one spring, 21 px long, with the acorn in its middle.
      if (f.st === 'tug' && f.pull) { const q = f.pull, dx = c.X - f.X, dy = c.Y - f.Y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, m = (30 * 12) / 42, h = p.grip('acorn')
        if (h) { h.t += STEP; h.fx = h.fy = 0; h.far = d - 12 }
        const vr = (c.vx - f.vx) * ux + (c.vy - f.vy) * uy, F = clamp(TUG.k * (d - 21) + 1.2 * Math.sqrt(TUG.k * m) * vr, 0, 3960)
        // What the child adds: its legs, if it wishes to go away from Fernip, or the finger that has gone away on the glass. Its weight alone is nothing.
        const legs1 = (1.25 * (wish.way[0] * ux + wish.way[1] * uy)) / 150, arm1 = h && wish.hold?.length ? (h.X * ux + h.Y * uy) / 22 : 0, e = clamp(Math.max(legs1, arm1)); q.e += (e - q.e) * 0.35; q.F = F; q.t += STEP
        // Whoever does not pull is pulled: a few px at a time, on small unwilling steps. And a finger that leans is a child that leans.
        if (q.e < 0.3) { const v = 30 * Math.max(0, Math.sin(q.t * 11)); c.tow = [-ux * v, -uy * v] } else if (legs1 < 0.3) c.tow = [ux * 60 * q.e, uy * 60 * q.e]
        c.fx -= F * ux; c.fy -= F * uy; f.fx += F * ux; f.fy += F * uy; if (h) { h.fx = -F * ux; h.fy = -F * uy }
        c.ease = Math.min(c.ease, clamp((42 - d) / 14)); A.X = f.X + dx * 0.42; A.Y = f.Y + dy * 0.42; A.Z = 12; A.vx = f.vx; A.vy = f.vy; A.vz = 0
        if (q.e > 0.55 && q.low) { q.low = false; q.n++; q.s += TUG.jerk; say('pull', 80) } if (q.e < 0.25) q.low = true
        q.s += (q.e > 0.3 ? TUG.steady * q.e : -TUG.lost) * STEP
        if (!h || Math.abs(q.s) >= 1 || d > 60) { const child = !!h && q.s >= 1 && d <= 60; f.pull = null; say('loose', 90)
          // It comes loose: what the spring still held, and one shove of both pairs of legs. The same for both, in opposite ways.
          const J = Math.sqrt(TUG.k * m) * Math.max(0, d - 21) * 0.5 + TUG.shove; kick(w, c, ux * J, uy * J); kick(w, f, -ux * J, -uy * J)
          if (child) { p.spent(); A.by = 'child'; h!.finger = false; h!.X = h!.Y = 0; c.sat = 0.72; c.hitX = ux; c.hitY = uy; f.tumble = 0.32; f.roll = -ux < 0 ? -1 : 1; f.spin = 0; f.hopes = true; walked = 0; go('beg'); say('squeak', 60) }
          else { p.tear('acorn'); say('slip', 40, 'acorn'); A.by = 'fernip'; c.stumble = Math.max(c.stumble, 0.35); c.hitX = ux; c.hitY = uy; f.wind = RUNS.wind; f.alone = 0; go('flee'); say('chirp', 80) } p.loosed() } }
      // ---- its legs. Dug in, it holds nine tenths of its weight.
      const on = kind(f.X, f.Y), r = rise(f.X, f.Y); if (f.tumble > 0) { const v = Math.hypot(f.vx, f.vy), k = v > 1 ? Math.max(0, 1 - (150 * STEP) / v) : 0; f.vx *= k; f.vy *= k }
      else if (f.st === 'tug') { f.vx += (f.fx / f.m) * STEP; f.vy += (f.fy / f.m) * STEP; const x = f.wx - f.vx, y = f.wy - f.vy, l = Math.hypot(x, y) || 1, k = Math.min(1, (0.9 * GRAVITY * STEP) / l); f.vx += x * k; f.vy += y * k }
      else { const u = legs([f.vx, f.vy], [f.wx, f.wy], on, r, [f.fx / f.m, f.fy / f.m], LEGS); f.vx = u.v[0]; f.vy = u.v[1] }
      void wish
    } }
  const wet = (X: number, Y: number) => depth(X, Y) > 0
  /** In a story he does not stay on the other bank: where he comes no further for a second he looks for the way round, over the stones, and if there is none he wades. */
  const over = () => { const A = p.acorn, on: Body = A.by === 'child' || A.by === 'fernip' ? c : A, far = Math.hypot(on.X - f.X, on.Y - f.Y)
    if (f.tumble > 0 || f.held || f.st === 'tug' || f.st === 'flop' || f.daze > 0 || far < 17 || (on === A && wet(A.X, A.Y))) { ford = null; held0 = 0; return false }
    if (ford) { while (ford.length && Math.hypot(ford[0][0] - f.X, ford[0][1] - f.Y) < 8) ford.shift(); if (!ford.length || (held0 += STEP) > 6) { ford = null; held0 = 0; return false } const x = ford[0][0] - f.X, y = ford[0][1] - f.Y, l = Math.hypot(x, y); steer([(x / l) * 118, (y / l) * 118], null, true); return true }
    if (Math.hypot(f.X - heldX, f.Y - heldY) > 9 || (A.by === 'fernip' && f.seen!(f.X, f.Y)) || urge < 20 || f.st === 'hope' || f.offered) { heldX = f.X; heldY = f.Y; held0 = 0 } else if ((held0 += STEP) > 1.2) { ford = way(f.X, f.Y, on.X, on.Y); held0 = 0 } return false }
  /** How far from the lawn it is: 1 at its edge. */
  const off = () => Math.hypot((f.X - HOME[0]) / 130, (f.Y - HOME[1]) / 170)
  const loose = (v: number) => { const A = p.acorn, a = (die(w) - 0.5) * 1.6, l = Math.hypot(f.vx, f.vy) || 1, c0 = Math.cos(a), s = Math.sin(a), x = f.vx / l, y = f.vy / l; f.pull = null; p.tear('acorn'); A.by = null; A.loose = 0; A.Z = 10; A.vz = 95; A.vx = f.vx * 0.5 + (x * c0 - y * s) * v; A.vy = f.vy * 0.5 + (x * s + y * c0) * v }
  /** Not into the water, not into a trunk: it takes the nearest way that is free. */
  const steer = (to: [number, number], look: [number, number] | null, blind = false) => {
    let l = Math.hypot(to[0], to[1]); urge = l; if (l > 4 && !blind) { const free = (a: number) => { const x = to[0] / l, y = to[1] / l, C = Math.cos(a), S = Math.sin(a), X = x * C - y * S, Y = x * S + y * C; for (const q of [10, 24, 38]) if (open(f.X + X * q, f.Y + Y * q) < 5 || wet(f.X + X * q, f.Y + Y * q)) return null; return [X * l, Y * l] as [number, number] }; let got: [number, number] | null = null; for (const a of [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2]) if ((got = free(a * side))) break; to = got ?? (wet(f.X, f.Y) ? to : [0, 0]); l = Math.hypot(to[0], to[1]) }
    f.wx = to[0]; f.wy = to[1]; const t = l > 6 ? [to[0] / l, to[1] / l] : look; if (t) { const k = 0.2; let x = f.dx + (t[0] - f.dx) * k, y = f.dy + (t[1] - f.dy) * k, n = Math.hypot(x, y); if (n < 0.05) { x = -f.dy; y = f.dx; n = 1 } f.dx = x / n; f.dy = y / n } }
  void SQUASH; return f
}
