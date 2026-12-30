/**
 * Wind and moving air: a long-legged hare whose two ears are windsocks. Whifflet, and grown, Galelop.
 *
 * What it shows: each ear is a real windsock (src/physics/sock.ts) held open by a hoop, and feels the wind at the
 * height and the place of its own hoop. Every 3 knots of wind lift one band more. The bands point the way the air goes;
 * over warm rock, where air rises, they tip up. Behind a rock one ear can hang while the other streams.
 *
 * Growing up: the small one can count to 3 bands, the young one to 4, the grown one to 5, and it sits up into the faster
 * air. While it runs its ears feel its own speed too; they tell the wind only when it stands. `tuck` folds them down its
 * back like a scarf, so that they give no answer away.
 *
 * Its joke: in quiet air an ear flops over its nose. It looks at it, puffs its cheeks and blows it out of its face. The
 * breath is wind as well, and fills the ear as wind does.
 */
import { CP, DT, SP, clamp, mix, ramp01, smooth } from '../math'
import { cheeks, eyes, faceView, mouthBy, round, type EyeSpec, type Seen } from '../faces'
import { Palette } from '../palette'
import type { Frame, Paper, Spot } from '../paper'
import { FORES, SIDES, hare, type Hare, type HareBuild } from '../plans/hare'
import { place } from '../strand'
import { bandsFor, newSock, sockLine, sockStep, type Sock } from '../../physics/sock'
import type { KinSense } from '../sense'
import type { Design, Family, Kin, Stage } from '../types'

const pal = () => {
  const p = new Palette()
  return {
    p,
    sky: p.ramp('#2c2f52', '#5d6fa3', '#86a4d0', '#aecbe8', '#d0e6f5', '#f2fbff'),
    oat: p.ramp('#4d3540', '#a5815f', '#d3ac80', '#f0d2a4', '#fdebc8', '#fffbee'),
    honey: p.ramp('#4a2820', '#a8601c', '#cd8220', '#e59c28', '#f5b53a', '#ffcf5e'),
    cream: p.ramp('#5a4038', '#cdb18a', '#ecd9b0', '#fdf2d2', '#fffbea', '#ffffff'),
    hoop: p.ramp('#2a2140', '#54407a', '#7c62a8', '#a78fd0', '#cdbcec', '#efe6ff'),
    hole: p.color('#4a2a30'),
    hole2: p.color('#7a4a2c'),
    ink: p.color('#241c2c'),
    shine: p.color('#fffaf0', 0.85),
    glow1: p.color('#1f7488'),
    glow2: p.color('#6fe0ec', 0.35),
    white: p.color('#dfe9f2'),
    blush: p.color('#ffab98'),
    nose: p.color('#e2766e'),
    noseHi: p.color('#ffa898'),
    mouth: p.color('#7c4a48'),
    dark: p.color('#6a2c3c'),
    tongue: p.color('#f4857c'),
    tooth: p.color('#ffffff'),
    grass: p.color('#4f8a35'),
    grass2: p.color('#8fc84e'),
  }
}
type Ink = ReturnType<typeof pal>

/** The numbers of one stage. */
interface Look {
  build: HareBuild
  size: { w: number; h: number }
  /** Half the head: forward, across, up. The muzzle: forward, up, its size. */
  head: [number, number, number]
  muzzle: [number, number, number, number, number]
  eye: { at: [number, number, number]; w: number; h: number }
  /** The hoop of an ear, on the head: back, out, up; how wide its mouth is and its tip; how many bands and how long. */
  ear: { f: number; l: number; u: number; r: number; tip: number; n: number; band: number; stalk: number }
  /** Half as thick: thigh, shin, fore leg; how long the hind foot is, and how thick. */
  leg: { thigh: number; shin: number; fore: number; foot: number; sole: number }
  tail: number
}

const LOOKS: Record<Stage, Look> = {
  small: {
    build: {
      low: { rf: -2.4, ru: 4.8, cf: 1.6, cu: 6.4, hf: 1.4, hu: 5.4 }, tall: { rf: -1, ru: 5, cf: 0, cu: 8.6, hf: 0.8, hu: 5.6 },
      run: { rf: -3.4, ru: 6.2, cf: 2.8, cu: 6.8, hf: 2, hu: 4.8 },
      proud: false, rump: 4.9, chest: 4.3, fore: 3.4, hind: -0.8, foreL: 2, hindL: 3.6, paw: { f: 3, l: 1.6, u: -2.6 }, stride: 0.7,
    },
    size: { w: 22, h: 27 },
    head: [5.8, 6.5, 5.6],
    muzzle: [4.6, -2.3, 2.6, 3.4, 2.6],
    eye: { at: [4.4, 3.5, 1.1], w: 4, h: 6 },
    ear: { f: -3.4, l: 6, u: 8.6, r: 2.4, tip: 1.6, n: 3, band: 4, stalk: 1.5 },
    leg: { thigh: 3.2, shin: 1.5, fore: 1.4, foot: 5, sole: 1.4 },
    tail: 2.3,
  },
  young: {
    build: {
      low: { rf: -4, ru: 6.6, cf: 2.6, cu: 10.4, hf: 1.6, hu: 7.6 }, tall: { rf: -1.6, ru: 7, cf: 0.2, cu: 14.6, hf: 1.2, hu: 7.8 },
      run: { rf: -5.6, ru: 10, cf: 5, cu: 11, hf: 3.2, hu: 6.6 },
      proud: false, rump: 6.6, chest: 5.4, fore: 5, hind: -1.6, foreL: 2.5, hindL: 4.8, paw: { f: 4.2, l: 2, u: -3.6 }, stride: 1,
    },
    size: { w: 32, h: 38 },
    head: [7.2, 8.1, 7],
    muzzle: [5.9, -3, 3, 4.2, 3.2],
    eye: { at: [5.7, 4.4, 1.4], w: 5, h: 7 },
    ear: { f: -5, l: 8.4, u: 12, r: 3, tip: 1.9, n: 4, band: 4.8, stalk: 1.9 },
    leg: { thigh: 4.4, shin: 1.9, fore: 1.8, foot: 7.4, sole: 1.7 },
    tail: 3,
  },
  grown: {
    build: {
      low: { rf: -5.4, ru: 8.6, cf: 3.6, cu: 14.4, hf: 2.4, hu: 9 }, tall: { rf: -1.8, ru: 9, cf: 0.4, cu: 20.6, hf: 1.6, hu: 9.6 },
      run: { rf: -7.6, ru: 13.6, cf: 7, cu: 14.2, hf: 4.6, hu: 8 },
      proud: true, rump: 8.2, chest: 6.5, fore: 6.6, hind: -1.4, foreL: 3, hindL: 6, paw: { f: 5.2, l: 2.4, u: -4.6 }, stride: 1.36,
    },
    size: { w: 34, h: 54 },
    head: [8.2, 9.1, 7.9],
    muzzle: [6.8, -3.6, 3.4, 4.8, 3.7],
    eye: { at: [6.5, 5, 1.7], w: 6, h: 8 },
    ear: { f: -6.4, l: 10.2, u: 14.4, r: 3.7, tip: 2.2, n: 5, band: 5.4, stalk: 2.3 },
    leg: { thigh: 5.6, shin: 2.3, fore: 2.2, foot: 10, sole: 2 },
    tail: 3.6,
  },
}

/** px on the paper from the root: x, y, z for the hoop and for the end of each band, and how full each band is. */
interface Ear {
  sock: Sock
  /** The hoop, on the paper. */
  hoop: number[]
  line: Float64Array
  /** The wind it feels, m/s, for the test. */
  felt: { x: number; y: number }
}
interface Living {
  ears: [Ear, Ear]
  /** 0 free, 1 folded down its back. */
  tuck: number
  /** The joke: which ear flops, how far over its nose, how hard it blows, how round its cheeks are. */
  joke: { ear: 0 | 1; over: number; blow: number; puff: number }
  /** Which ear stands higher (1 its left, -1 its right), so that one does not stream into the other, and by how much, px. */
  high: 1 | -1
  lift: number
  fore: number
  /** Down in the wind, px. */
  sway: number
  seen: Seen[]
  q: number[]
}

/** The joke begins after so many seconds of standing about, and comes again after so many. */
const JOKE_AT = 9
const JOKE_AGAIN = 21
const JOKE_LONG = 5.2
/** Nobody can blow away more wind than this, m/s. */
const JOKE_WIND = 3.4
/** How fast its breath goes, m/s. */
const PUFF = 9

/** Where the bands of an ear are when a steady wind has blown for a while: for a page that asks for less motion. */
function settle(s: Sock, x: number, y: number, z: number) {
  const speed = Math.hypot(x, y, z)
  const up = bandsFor(speed, s.bands.length)
  let before = 1
  for (let i = 0; i < s.bands.length; i++) {
    const b = s.bands[i]
    b.full = clamp(up - i, 0, 1) * clamp(before / 0.85, 0, 1)
    before = b.full
    const c = Math.cos((b.full * Math.PI) / 2)
    const q = Math.sin((b.full * Math.PI) / 2) / (speed || 1)
    const bx = x * q
    const by = y * q
    const bz = z * q - c
    const m = Math.hypot(bx, by, bz) || 1
    b.x = bx / m
    b.y = by / m
    b.z = bz / m
    b.vx = b.vy = b.vz = 0
  }
  s.hx = NaN
}

function step(look: Look, k: Kin<Hare, Living>, sense: KinSense) {
  const o = k.o
  const { head } = k.frames
  const still = k.intent.still === true
  const e = look.ear

  // ---- the joke ----
  const j = o.joke
  const idle = k.act === 'stand' && k.speed < 4 && !k.air && !still && !k.intent.tuck
  const w0 = sense.wind(0.6)
  const c = idle && k.at > JOKE_AT ? (k.at - JOKE_AT) % JOKE_AGAIN : 99
  if (c < DT * 1.5) j.ear = head.L[2] > 0 ? 1 : 0
  const on = c < JOKE_LONG && (j.over > 0.02 || Math.hypot(w0.x, w0.y) < JOKE_WIND)
  const over = on ? ramp01(c, 0.1, 0.5) * (1 - ramp01(c, 3.9, 4.2)) : 0
  j.over += (over - j.over) * 0.3
  if (j.over < 0.005) j.over = 0
  // Two puffs. The first is not enough.
  const at = (from: number, to: number) => on && c > from && c < to
  j.puff += ((at(1.5, 2) || at(2.8, 3.5) ? 1 : 0) - j.puff) * (at(2, 2.4) || at(3.5, 4) ? 0.4 : 0.1)
  j.blow = at(2, 2.3) ? 0.7 : at(3.5, 4) ? 1.25 : 0
  if (on) {
    // It squints up at the thing on its nose.
    if (c > 0.6 && c < 4) {
      k.gazeY = c < 1.4 ? 1 : -1
      k.gazeX = 0
    }
    k.face.mouth = j.puff > 0.4 || j.blow ? 'o' : c > 4.1 ? 'open' : 'flat'
    k.face.glad = c > 4.25 ? 1 : 0
  }

  // ---- folded away, or free ----
  const hide = k.intent.tuck || k.act === 'sleep' ? 1 : 0
  o.tuck = still ? hide : clamp(o.tuck + clamp(hide - o.tuck, -DT * 3.2, DT * 3.2), 0, 1)
  // Its down keeps still as well while it hides the answer.
  o.sway = k.intent.tuck ? o.sway * 0.8 * (still ? 0 : 1) : still ? w0.x * 0.35 : mix(o.sway, clamp(w0.x * 0.4 - k.vx * 0.012, -2.5, 2.5) + Math.sin(k.t * 7) * Math.min(0.5, Math.hypot(w0.x, w0.y) * 0.05), 0.1)

  // With the wind from one ear to the other it holds one of them higher: the one that is farther from us.
  if (head.L[2] > 0.15) o.high = 1
  else if (head.L[2] < -0.15) o.high = -1
  const blow = Math.hypot(w0.x, w0.y)
  const across = Math.abs(-w0.x * Math.sin(k.yaw) + w0.y * Math.cos(k.yaw)) / (blow || 1)
  const lift = o.high * across * ramp01(blow, 1.8, 3.6) * e.r
  o.lift += (lift - o.lift) * (still ? 1 : 0.08)
  // With a fair wind at its back the near ear would hang before its eye: then that one reaches forward, past the nose.
  const fair = ramp01((w0.x * Math.cos(k.yaw) + w0.y * Math.sin(k.yaw)) / (blow || 1), 0.4, 0.8) * ramp01(blow, 2.6, 3.8) * ramp01(Math.abs(head.L[2]), 0.45, 0.75)
  o.fore += (fair - o.fore) * (still ? 1 : 0.06)

  for (let i = 0; i < 2; i++) {
    const ear = o.ears[i]
    const side = i ? 1 : -1
    const nose = j.ear === i ? smooth(j.over) : 0
    // A hare turns its ears: back as it runs, forward for the joke, flat for hiding.
    const back = clamp(k.speed / 140, 0, 1) * (1 - nose)
    const t = smooth(o.tuck)
    // Seen from the side, the near one leans back and the far one forward, so that there are always two.
    const apart = side * head.L[2] * e.l * (o.fore * 1.4 - 0.34)
    const bed = k.act === 'sleep'
    const f = mix(mix(e.f + apart - back * e.l * 0.42, look.head[0] * 0.82, nose), bed ? -look.head[0] * 0.35 : -look.head[0] * 0.86, t)
    const l = mix(mix(e.l * (1 - 0.12 * back), look.head[1] * 0.2, nose), look.head[1] * (bed ? 0.86 : 0.36), t) * side
    const u = mix(mix(e.u - back * e.u * 0.12 + Math.max(0, -side * o.lift) * 1.8 + Math.min(0, -side * o.lift) * 0.5, look.head[2] * 1.18, nose), look.head[2] * (bed ? 0.62 : 0.74), t)
    place(head, f, l, u, ear.hoop)
    const [X, Y, Z] = ear.hoop
    // Where it is in the world: the wind is asked for there.
    const high = -Y * CP + Z * SP + k.h
    const south = Y * SP + Z * CP
    const metres = Math.max(0.05, high / 60)
    const w = sense.wind(metres, X, south * SP)
    const rise = sense.rise(metres, X, south * SP)
    ear.felt.x = w.x
    ear.felt.y = w.y
    if (still) {
      settle(ear.sock, hide ? 0 : w.x, hide ? 0 : w.y, hide ? 0 : rise)
    } else {
      // Its own way through the air: running, leaping, turning, shaking its head.
      const spin = k.vyaw
      const own = {
        x: (k.vx - south * spin * (1 - t)) / 60,
        y: (k.vy / 1 + X * spin * (1 - t)) / 60,
        z: ((k.air ? k.vh : 0) + k.p.chestU.v * 0.5 + k.head.u.v * 0.4 + k.head.roll.v * l * -0.5) / 60,
      }
      // Its breath goes up under the ear that lies on its nose, and a little forward.
      const puff = nose * j.blow * PUFF
      const free = 1 - t
      sockStep(ear.sock, { x: w.x * free + puff * 0.3 * Math.cos(k.yaw), y: w.y * free + puff * 0.3 * Math.sin(k.yaw), z: rise * free + puff }, own, DT)
    }
    line(look, k, ear, side, t, still)
  }
}

/** The places of the bands on the paper: free in the wind, or down along its back. */
function line(look: Look, k: Kin<Hare, Living>, ear: Ear, side: number, t: number, still: boolean) {
  const { n, band } = look.ear
  const out = ear.line
  const [hx, hy, hz] = ear.hoop
  const pts = sockLine(ear.sock, band, still ? 0 : 0.8)
  for (let i = 0; i <= n; i++) {
    const p = pts[i]
    out[i * 3] = hx + p.x
    out[i * 3 + 1] = hy + p.y * SP - p.z * CP
    out[i * 3 + 2] = hz + p.y * CP + p.z * SP
  }
  if (t < 0.01) return
  // Over the nape, down the back and round the rump.
  const { chest, rump } = k.frames
  const b = look.build
  const way = k.o.q
  way.length = 0
  way.push(hx, hy, hz)
  const cross = [0, 0, 0]
  const add = (fr: Frame, f: number, l: number, u: number) => {
    place(fr, f, l, u, cross)
    way.push(cross[0], cross[1], cross[2])
  }
  if (k.act === 'sleep') {
    // Asleep they lie beside its head on the ground, like the ends of a blanket.
    const { head } = k.frames
    const [hf, hl] = look.head
    const low = 1.6 - (-head.o[1] * CP + head.o[2] * SP)
    add(head, -hf * 0.1, side * hl * 1.3, low * 0.5)
    add(head, hf * 0.5, side * hl * 1.5, low)
    add(head, hf * 1.5, side * hl * 1.2, low)
    add(head, hf * 2.4, side * hl * 0.5, low)
  } else {
  add(chest, -b.chest * 0.95, side * b.chest * 0.42, b.chest * 0.5)
  add(rump, -b.rump * 0.5, side * b.rump * 0.42, b.rump * 0.92)
  add(rump, -b.rump * 1.06, side * b.rump * 0.5, b.rump * 0.1)
  add(rump, -b.rump * 1.2, side * b.rump * 0.7, -b.rump * 0.9)
  }
  let at = 0
  let left = 0
  let x = hx
  let y = hy
  let z = hz
  for (let i = 1; i <= n; i++) {
    left = band * 0.94
    while (left > 0 && at < 4) {
      const dx = way[at * 3 + 3] - x
      const dy = way[at * 3 + 4] - y
      const dz = way[at * 3 + 5] - z
      const d = Math.hypot(dx, dy, dz)
      if (d > left) {
        x += (dx / d) * left
        y += (dy / d) * left
        z += (dz / d) * left
        left = 0
      } else {
        left -= d
        x += dx
        y += dy
        z += dz
        at++
      }
    }
    out[i * 3] = mix(out[i * 3], x, t)
    out[i * 3 + 1] = mix(out[i * 3 + 1], y, t)
    out[i * 3 + 2] = mix(out[i * 3 + 2], z, t)
  }
}

function draw(ink: Ink, look: Look, k: Kin<Hare, Living>, paper: Paper) {
  const { head, mid, chest, rump } = k.frames
  const o = k.o
  const { build, leg } = look
  const breath = k.act === 'sleep' ? Math.round(k.chest * 3) / 6 : Math.round(k.chest * 2) / 8
  const q = o.q
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  const rx = Math.round(k.x)
  const ry = Math.round(k.y)
  const bodyZ = mid.o[2]
  const toUs = head.F[2]
  const size = build.stride

  // ---- the tail: a puff of down ----
  const tr = look.tail
  paper.part({ z: rump.F[2] > 0 ? bodyZ - 8 : bodyZ + 6, ramp: ink.cream, k: 1.4, bias: 0.02, locks: true, thin: true })
  const tf = -build.rump * 1.02
  const tu = build.rump * 0.1
  paper.ball(rump, tf - tr * 0.35, 0, tu + tr * 0.5, tr * 1.05, tr * 1.1, tr * 1.1)
  for (let i = -1; i <= 1; i++) {
    place(rump, tf - tr * 0.4, i * tr * 0.5, tu, q)
    place(rump, tf - tr * (1.1 - 0.3 * Math.abs(i)), i * tr * 1.1, tu - tr * (0.75 - 0.3 * Math.abs(i)), q, 3)
    paper.limb(q[0], q[1], q[2], tr * 0.5, q[3] + o.sway * 0.4, q[4], q[5], 0.5)
  }

  // ---- fore legs ----
  for (let i = 0; i < 4; i++) {
    if (!FORES[i]) continue
    const ft = k.p.feet[i]
    const side = SIDES[i]
    const fx = ft.x - rx
    const fy = ft.y - ry - ft.h * CP
    const fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    place(chest, build.chest * 0.3, build.foreL * side * 1.1, -build.chest * 0.35, q)
    const held = k.p.up.x > 0.35 && ft.h > build.chest
    const near = side * chest.L[2]
    const front = held && chest.F[2] > -0.25 && !(near < -0.3 && chest.F[2] < 0.3)
    const z = held ? (front ? bodyZ + 9 + near : bodyZ - 9) : (chest.F[2] > 0.5 || near > 0.2 ? bodyZ + 3 + near : bodyZ - 12)
    const away = near < -0.2 && !held ? -0.16 : 0
    paper.part({ z, ramp: ink.sky, bias: away, k: 1.4, shade: 1, floor: ft.h < 0.5 ? Math.round(fy) + 1 : undefined, soft: true, frame: chest, tint: (p) => {
      if (p.along > (held ? 0.5 : 0.62)) p.ramp = ink.oat
    } })
    // The elbow is behind, the paw in front.
    const ex = (q[0] + fx) / 2 - c * (held ? 1.6 : 0.8) * size - (held ? side * s * 1.3 * size : 0)
    const ey = (q[1] + fy) / 2 + (held ? 1.4 * size : 0) - s * SP * 0.8
    const ez = (q[2] + fz) / 2
    paper.limb(q[0], q[1], q[2], leg.fore * 1.15, ex, ey, ez, leg.fore, 0, 0.45)
    paper.limb(ex, ey, ez, leg.fore, fx, fy - leg.fore * 0.8, fz, leg.fore * 0.95, 0.45, 0.85)
    if (!held) paper.limb(fx, fy - leg.fore * 0.7, fz, leg.fore * 0.95, fx + c * 1.3 * size, fy - leg.fore * 0.62 + s * 0.6 * size, fz + 1, leg.fore * 0.9, 0.85, 1)
  }

  // ---- hind legs: a thigh as round as a bun, a shin, and the long foot of a hare ----
  for (let i = 0; i < 4; i += 2) {
    const ft = k.p.feet[i]
    const side = SIDES[i]
    const fx = ft.x - rx
    const fy = ft.y - ry - ft.h * CP
    const fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    const near = side * rump.L[2]
    const away = near < -0.2 ? -0.14 : 0
    // How far the foot is behind its hip tips its heel up.
    const dx = (ft.x - k.x) * c + ((ft.y - k.y) / SP) * s
    const behind = clamp((build.run.rf - dx) / (6 * size), 0, 1) * (1 - k.p.flop.x)
    const heel = clamp(behind + (ft.swing && !k.air ? 0.35 : 0) + (k.air ? clamp(k.vh / 200, 0, 1) * 0.8 : 0), 0, 1)
    const long = leg.foot
    // It stands on its toes when it pushes, else on the whole foot.
    const tx = fx + c * long * mix(0.52, 0.3, heel)
    const ty = fy + s * SP * long * mix(0.52, 0.3, heel)
    const tz = fz + s * CP * long * 0.4
    const hx = fx - c * long * mix(0.42, 0.5, heel)
    const hy = fy - s * SP * long * mix(0.42, 0.5, heel) - heel * long * 0.62
    const hz = fz - s * CP * long * 0.4
    const z = near > 0.2 ? bodyZ + 2.5 + near * 3 : near < -0.2 ? bodyZ - 14 : rump.F[2] > 0 ? bodyZ + 2 : bodyZ + 3
    place(rump, build.rump * 0.16, build.hindL * side * 0.86, -build.rump * 0.12, q)
    paper.part({ z: z - 0.4, ramp: ink.oat, bias: away - 0.02, k: 1, shade: 1, floor: ft.h < 0.5 && heel < 0.1 ? Math.round(fy + Math.max(0, s) * SP * long * 0.5) + 1 : undefined })
    paper.limb(hx, hy - leg.sole * 0.8, hz, leg.sole * 0.95, tx, ty - leg.sole * 0.8, tz, leg.sole * 1.1)
    // The thigh swings with the foot.
    const reach = clamp((dx - build.run.rf) * 0.22, -2.4, 2.4) * size
    place(rump, build.rump * 0.1 + reach, build.hindL * side * 0.84, -build.rump * 0.16 + Math.abs(reach) * 0.2, q, 3)
    paper.part({ z, ramp: ink.sky, bias: away, k: 2, shade: 1, soft: true, frame: rump })
    paper.limb(q[3], q[4], q[5], leg.shin * 1.2, hx, hy - leg.sole, hz, leg.shin)
    paper.ball(rump, build.rump * 0.1 + reach * 0.7, build.hindL * side * 0.9, -build.rump * 0.14, leg.thigh, leg.thigh * 0.5, leg.thigh)
  }

  // ---- the body ----
  const len = Math.hypot(k.p.chestF.x - k.p.rumpF.x, k.p.chestU.x - k.p.rumpU.x)
  paper.part({ z: bodyZ, ramp: ink.sky, k: 4, grad: 0.22, frame: mid, locks: true, tint: (p) => {
    // Oat below and in front, as far round as a bib goes.
    if (p.nu < -0.42 - 0.2 * Math.abs(p.nl)) p.ramp = ink.oat
  }, after: (p) => flecks(p, look, k) })
  paper.ball(rump, 0, 0, 0, build.rump + breath * 0.4, build.rump * 0.98 + breath * 0.4, build.rump + breath * 0.3)
  paper.ball(chest, 0, 0, 0, build.chest + breath * 0.6, build.chest * 0.98 + breath * 0.6, build.chest + breath * 0.6)
  paper.ball(mid, 0, 0, 0, len * 0.5 + build.chest * 0.6, build.chest * 0.96, build.chest * 0.96)

  // ---- the ruff of down at its chest, ragged below ----
  if (chest.F[2] > -0.45) {
    paper.part({ z: bodyZ + 5, ramp: ink.oat, k: 1.2, bias: 0.06, shade: 1, thin: true, locks: true, soft: true })
    const r = build.chest
    paper.ball(chest, r * 0.42, 0, r * 0.3, r * 0.72, r * 0.8, r * 0.52)
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.52
      place(chest, r * 0.4 + Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.72, r * 0.1, q)
      place(chest, r * 0.4 + Math.cos(a) * r * 0.86, Math.sin(a) * r * 1.02, -r * (i % 2 ? 0.86 : 0.56), q, 3)
      paper.limb(q[0], q[1], q[2], r * 0.3, q[3] + o.sway * 0.5, q[4], q[5], 0.5)
    }
  }

  // ---- head and ears ----
  const hz = Math.max(head.o[2], bodyZ - 30) + (toUs > -0.45 || k.act === 'sleep' ? 40 : 14)
  for (let i = 0; i < 2; i++) earOf(ink, look, k, paper, i as 0 | 1, hz)
  const [hf, hl, hu] = look.head
  const [mf, mu, mrf, mrl, mru] = look.muzzle
  const puff = Math.round(o.joke.puff * 4) / 4
  paper.key(puff)
  if (k.act === 'eat') paper.key(Math.round((k.at % 4.2) * 10) + 1)
  paper.part({ z: hz, ramp: ink.sky, k: 2.2, grad: 0.1, shade: 3, frame: head, group: 1, locks: true, thin: true, tint: (p) => {
    // The lower half of its face is the colour of oats, up to a point between the eyes.
    const a = Math.abs(p.l) / hl
    if (p.f > -hf * 0.25 && p.u < hu * (a < 0.2 ? 0.34 - a : 0.02 - 0.32 * a)) {
      p.ramp = ink.oat
      p.t += 0.12
    }
  }, after: (p) => face(ink, look, k, p) })
  paper.ball(head, 0, 0, 0, hf, hl, hu)
  paper.ball(head, mf, 0, mu, mrf, mrl + puff * 1.2, mru + puff * 0.5)
  // Cheeks of down, ragged at the edge.
  for (const side of [-1, 1]) {
    paper.ball(head, hf * 0.26, side * hl * (0.56 + puff * 0.12), -hu * 0.42, hf * 0.56, hl * (0.42 + puff * 0.1), hu * 0.46)
    // The far cheek has one tuft only, or it would sit beside the eye.
    for (let i = side * head.L[2] < -0.25 && toUs > 0 ? 1 : 0; i < 2; i++) {
      place(head, hf * 0.1, side * hl * 0.74, -hu * (0.3 + i * 0.3), q)
      place(head, -hf * 0.12, side * hl * (1.2 - i * 0.12), -hu * (0.52 + i * 0.42), q, 3)
      paper.limb(q[0], q[1], q[2], hl * 0.26, q[3] + o.sway * 0.3, q[4], q[5], 0.7)
    }
  }
  // A lick of down on its brow: it stirs in the lightest air.
  paper.part({ z: hz + 0.6, ramp: ink.sky, k: 0.8, bias: 0.14, shade: 0, thin: true, soft: true, bare: true, group: 1, ghost: true })
  for (let i = -1; i <= 1; i++) {
    place(head, 0, i * hl * 0.16, hu * 1, q)
    place(head, hf * (0.3 - 0.2 * Math.abs(i)), i * hl * 0.4, hu * (1.42 - 0.16 * Math.abs(i)), q, 3)
    paper.limb(q[0], q[1], q[2], hl * 0.15, q[3] + Math.round(o.sway * 2) / 2, q[4], q[5], 0.5)
  }
}

/** Small light flecks along its back and haunch, like a sky of small clouds. Always at the same places of the body. */
const FLECKS = [[-0.5, 0.5, 0.75], [-0.1, 0.62, 0.7], [0.3, 0.5, 0.8], [-0.75, 0.3, 0.7], [0.62, 0.4, 0.72], [-0.3, 0.2, 0.95], [0.12, 0.16, 0.98]] as const
const at3 = [0, 0, 0]
function flecks(p: Paper, look: Look, k: Kin<Hare, Living>) {
  const { mid } = k.frames
  const long = Math.hypot(k.p.chestF.x - k.p.rumpF.x, k.p.chestU.x - k.p.rumpU.x) / 2 + look.build.chest * 0.6
  for (const side of [-1, 1])
    for (const [f, l, u] of FLECKS) {
      if (l * side * mid.L[2] + u * mid.U[2] < 0.35) continue
      place(mid, f * long, l * side * look.build.rump * 0.95, u * look.build.rump * 0.95, at3)
      const x = Math.round(at3[0])
      const y = Math.round(at3[1])
      p.bump(x + 0.5, y, 0.2, 1.3 * look.eye.h / 8)
    }
}

/** Scratch, filled and used at once. */
const U: number[] = []
const E3: number[] = []
/**
 * An ear, soft all along: it grows out of the head, widens where the wind fills it, and runs out into a thin tip. It
 * bends little by little from the way it grows to the way the air goes, so that no corner is ever seen.
 */
function earOf(ink: Ink, look: Look, k: Kin<Hare, Living>, paper: Paper, i: 0 | 1, hz: number) {
  const { head, rump } = k.frames
  const o = k.o
  const ear = o.ears[i]
  const e = look.ear
  const side = i ? 1 : -1
  const t = smooth(o.tuck)
  const nose = o.joke.ear === i ? smooth(o.joke.over) : 0
  const [hf, hl, hu] = look.head
  // Behind the head whenever we see its face: an ear never hangs before an eye.
  const seen = head.F[2] > -0.35
  const z = t > 0.5 && k.act !== 'sleep' ? (rump.F[2] < 0.2 ? k.frames.mid.o[2] + 8 : k.frames.mid.o[2] - 6) : nose > 0.5 ? hz + 3 : seen ? hz - 3 + side * head.L[2] * 0.5 : hz + 3 + side * head.L[2] * 0.5
  const q = [0, 0, 0]
  // From the side the near ear grows behind the eye and the far one at the brow, with air between them.
  const across = Math.min(1, Math.abs(head.F[0]) * 1.15) * (1 - t) * (1 - nose), close = side * head.L[2] > 0
  place(head, mix(mix(-hf * 0.3, close ? -hf * 0.95 : hf * 0.24, across), hf * 0.3, nose), side * hl * mix(0.5, 0.3, nose), hu * 0.62, q)
  const [hx, hy, h3] = ear.hoop
  let dx = hx - q[0], dy = hy - q[1], dz = h3 - q[2]
  const d0 = Math.hypot(dx, dy, dz) || 1
  dx /= d0; dy /= d0; dz /= d0
  const l = ear.line
  const bands = ear.sock.bands
  const n = e.n
  // The places of its middle line, evenly far from each other.
  const m = n + 2
  const step = (d0 * 0.86 + n * e.band * 0.92) / (m - 1)
  const flat = mix(1, 0.62, t)
  U.length = 0
  let x = q[0], y = q[1], zz = q[2]
  let full = 0
  for (const b of bands) full += b.full / n
  for (let j = 0; j < m; j++) {
    const s = j / (m - 1)
    // Thin where it grows, fullest a little before its middle, thin at the tip.
    const w = (0.5 + 0.68 * Math.sin(Math.PI * Math.pow(s, 0.95))) * (1 - 0.5 * Math.pow(s, 4))
    // It never lies before the eye: over the brow it stays above the head, at the side it stays behind it.
    if (seen && across > 0.2 && j) { const fw = Math.sign(head.F[0]), ahead = (x - head.o[0]) * fw, top = head.o[1] - hu * 1.02; if (ahead > -hl * 0.42 && y > top) { if (close) x = mix(x, head.o[0] - fw * hl * 0.42, across); else y = mix(y, top, across) } }
    U.push(x, y, zz, e.r * 1.2 * w * mix(0.84, 1.08, full) * flat * (1 - 0.22 * across))
    if (j === m - 1) break
    const b = Math.min(n - 1, Math.max(0, j - 1))
    let bx = l[b * 3 + 3] - l[b * 3], by = l[b * 3 + 4] - l[b * 3 + 1], bz = l[b * 3 + 5] - l[b * 3 + 2]
    const bl = Math.hypot(bx, by, bz) || 1
    bx /= bl; by /= bl; bz /= bl
    const v = 0.72 * smooth(clamp((j + 0.35) / (m - 1.6), 0, 1))
    bx = mix(dx, bx, v); by = mix(dy, by, v); bz = mix(dz, bz, v)
    const q2 = step / (Math.hypot(bx, by, bz) || 1)
    x += bx * q2; y += by * q2; zz += bz * q2
  }
  const inner = head.F[2] > -0.2 && t < 0.5
  paper.part({ z, ramp: ink.sky, k: 0.1, shade: 1, thin: true, bias: 0.05, group: 7 + i, tint: (p) => {
    const s = p.along
    // Two soft bands at its end: honey, and the light tip.
    if (s > 0.86) { p.ramp = ink.cream; p.t += 0.03 } else if (s > 0.68) p.ramp = ink.honey
  } })
  paper.tube(U, m, 2)
  if (!inner) return
  // The hollow of it, where the wind goes in: the colour of oats, rosy and darker toward its root.
  E3.length = 0
  const N = 9
  const at = (s: number, a: number) => { const f = s * (m - 1), j = Math.min(m - 2, Math.floor(f)), v = f - j; return U[j * 4 + a] * (1 - v) + U[j * 4 + 4 + a] * v }
  const out: number[] = []
  for (let j = 0; j <= N; j++) {
    const s = 0.14 + (0.5 * j) / N
    const ax = at(s + 0.04, 0) - at(s - 0.04, 0), ay = at(s + 0.04, 1) - at(s - 0.04, 1), al = Math.hypot(ax, ay) || 1
    const w = at(s, 3) * 0.52 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * (j / N))), 0.7)
    // It is turned a little to the middle of the head.
    const c = -side * head.L[0] * at(s, 3) * 0.14
    const X = at(s, 0) + c, Y = at(s, 1)
    E3.push(X - (ay / al) * w, Y + (ax / al) * w)
    out.unshift(X - -(ay / al) * w, Y - (ax / al) * w)
  }
  for (let j = 0; j <= N; j++) E3.push(out[j * 2], out[j * 2 + 1])
  const tail = q[1]
  paper.part({ z: z + 0.2, ramp: ink.oat, k: 0.3, shade: 0, bare: true, thin: true, soft: true, bias: 0, group: 7 + i, tint: (p) => { p.t -= clamp(0.22 - (tail - p.y) * 0.012, 0, 0.22) } })
  paper.flat(E3, N * 2 + 2, U[2] + e.r * 1.2, 1)
}

const SMILE = ['m.m.m', '.mTm.']
const SMILE_BIG = ['m..m..m', '.mmTmm.']
const OPEN = ['mmmmm', 'mdTdm', '.ttt.']
const FLAT_ = ['.mmm.']
const OH = ['.mm.', 'mddm', '.mm.']
const CHEW = ['.mm..', 'm..m.']
const SIDE_ = ['m...', '.mm.', '..T.']
const SIDE_OPEN = ['mmm', '.Td', '..t']
const NOSE = ['nNn', '.n.']
const NOSE_BIG = ['nNNn', '.nn.']

const specs = new WeakMap<Ink, Pick<EyeSpec, 'ink'>>()
function face(ink: Ink, look: Look, k: Kin<Hare, Living>, p: Paper) {
  const head = k.frames.head
  const seen = eyes(p, k, head, { ...specs.get(ink)!, at: look.eye.at, w: look.eye.w, h: look.eye.h, side: 0.6, ridge: look.head[0] * 0.87 }, k.o.seen)
  cheeks(p, seen, ink.blush, look.eye.w > 4 ? 3 : 2, look.eye.w > 5 ? 2 : 1)
  if (faceView(head).view === 3) return
  const [mf, mu, mrf, , mru] = look.muzzle
  const letters = { n: ink.nose, N: ink.noseHi, m: ink.mouth, d: ink.dark, t: ink.tongue, T: ink.tooth }
  const big = look.eye.w > 5
  place(head, mf + mrf * 0.8, 0, mu + mru * 0.78, at3)
  const s = look.eye.h / 8
  const x = at3[0] + head.F[0] * 2 * s * round(head)
  const y = at3[1]
  const mouth = k.face.mouth
  const c = { m: ink.mouth, d: ink.dark, t: ink.tongue, w: ink.tooth }
  const turn = clamp(head.F[0], -1, 1)
  // A small pink nose, wider above, the line below it, two bows and two teeth.
  const nw = 1.5 * s
  p.shapeBy(x - nw - 1, y - 2, x + nw + 1, y + 3 * s, ink.nose, 1, 1, (X, Y) => Math.min(Y - y + 0.8 * s, nw * 0.98 - Math.abs(X - x) - Math.max(0, Y - y + 0.2 * s) * 1.0))
  p.oval(x - 0.35 * s, y - 0.4 * s, 0.6 * s, 0.26 * s, ink.noseHi)
  const mx = x - turn * 0.5 * s
  p.pen([x, y + 0.8 * s, mx, y + 1.7 * s], 2, 0.24 * s, ink.mouth)
  if (mouth === 'smile' && Math.abs(turn) < 0.86) p.shapeBy(mx - 1.2 * s, y + 1.5 * s, mx + 1.2 * s, y + 3.6 * s, ink.tooth, 1, 1, (X, Y) => Math.min(0.72 * s - Math.abs(X - mx), Y - y - 1.6 * s, y + 3.05 * s - Y))
  mouthBy(p, mx, y + 1.7 * s, mouth === 'chew' ? 'flat' : mouth, 2.5 * s, 2.4 * s, s, c, true, head)
}

function design(stage: Stage): Design<Hare, Living> {
  const ink = pal()
  const look = LOOKS[stage]
  specs.set(ink, { ink: { K: ink.ink, W: ink.shine, w: ink.shine, c: ink.glow1, C: ink.glow2, white: ink.white, lid: ink.p.of(ink.sky, 3) } })
  const ear = (): Ear => ({ sock: newSock(look.ear.n, (look.ear.n * look.ear.band) / 60), hoop: [0, 0, 0], line: new Float64Array(look.ear.n * 3 + 3), felt: { x: 0, y: 0 } })
  return {
    pal: ink.p,
    size: look.size,
    plan: hare(look.build),
    make: (k) => {
      const o: Living = { ears: [ear(), ear()], tuck: k.intent.tuck ? 1 : 0, joke: { ear: 0, over: 0, blow: 0, puff: 0 }, high: 1, lift: 0, fore: 0, sway: 0, seen: [], q: [] }
      const w = k.sense.wind(0.6)
      for (const e of o.ears) settle(e.sock, w.x, w.y, 0)
      return o
    },
    step: (k, sense) => step(look, k, sense),
    draw: (paper, k) => draw(ink, look, k, paper),
  }
}

export const gale: Family = {
  subject: 'Wind and moving air',
  small: 'Whifflet',
  young: 'Whifflet',
  grown: 'Galelop',
  reading: 'Its ears fill with the wind: each band that stands out is 3 knots more, and they point where the air is going.',
  late: [
    'The ears show where the wind is going, not where it comes from. Ears that hang straight down mean still air.',
    'One band is 3 knots, about 5 and a half kilometres an hour. The little one can count to 3 bands, the grown one to 5.',
    'Real windsocks at airfields are read the same way. At 15 knots a windsock stands straight out.',
    'Near the ground the wind is slower, because grass and stones hold it back. That is why Galelop sits up tall.',
    'While it runs, its ears feel its own speed too. To read the wind, wait until it stands still.',
    'Behind a big rock the air is nearly still. At the edge of the shelter one ear can hang while the other one flies.',
    'Over a warm rock the air goes up, and the ears tip up with it.',
    'When it asks where a seed will land, it folds its ears away. Otherwise they would tell you the answer.',
    'No real hare has ears like these. Real hares listen with their long ears, and lose heat through them when they are hot.',
  ],
  design,
}
