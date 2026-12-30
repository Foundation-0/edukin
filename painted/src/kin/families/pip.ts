/**
 * Plants: a russet squirrel whose tail is a fern and whose ears are leaves. Fernip, and grown, Frondolin.
 *
 * What it shows:
 *  - Thirst: a leaf is held up by the water in it (src/physics/wilt.ts). When the roots cannot bring as much as the dry air
 *    and the Sun take, water sinks in the stem, and what is above it hangs. After rain the pale line of water climbs
 *    again and the leaflets rise one after the other as it reaches them. Hanging is the only sign of thirst: it never
 *    turns yellow.
 *  - Light: fern and ears lean to where the light comes from, on the map and not on the body. The small and the young one
 *    follow the Sun through the day. The grown one leans to where most light came from over many days: the south.
 *  - Growing: the fern is a tight coil in the small one and is unrolled in the grown one.
 *
 * Under the leaflets of the grown one are brown dots: a fern has spores and no seeds. The squirrel carries the seeds.
 */
import { CP, DT, SP, TAU, clamp, follow, mix, ramp01, roll, s0, type S } from '../math'
import { frame } from '../body'
import { cheeks, eyes, faceView, mouthBy, round, type EyeSpec, type Seen } from '../faces'
import { Palette } from '../palette'
import type { Paper, Spot } from '../paper'
import { SIDES, squirrel, type Squirrel, type SquirrelBuild } from '../plans/squirrel'
import { limpHere, type KinSense } from '../sense'
import { place } from '../strand'
import { limpStep } from '../../physics/wilt'
import type { Design, Family, Kin, Stage, StrandDef } from '../types'

const pal = () => {
  const p = new Palette()
  return {
    p,
    fur: p.ramp('#35181f', '#7a3029', '#a8472c', '#d06d36', '#ee9850', '#fcc886'),
    cream: p.ramp('#4a2b2c', '#b98260', '#deb184', '#f6d9ac', '#fff0d2', '#fffbee'),
    leaf: p.ramp('#0f2c2a', '#17573f', '#1f7f46', '#41a94c', '#7dd458', '#c4f08a'),
    under: p.ramp('#0f2c2a', '#14483a', '#1a6a43', '#2c8f48', '#55b850', '#93dc66'),
    stem: p.ramp('#16382a', '#2c7038', '#4f9c3c', '#86c944', '#bfe762', '#eafb9e'),
    nut: p.ramp('#3a2018', '#7a4420', '#b0702c', '#dc9c44', '#f6c870', '#ffe9ae'),
    cap: p.ramp('#35181f', '#4e2c22', '#6f4229', '#935d36', '#b98450', '#dcb47c'),
    earth: p.ramp('#33202a', '#4c3030', '#6b4538', '#8a5f48', '#ab8060', '#cba684'),
    ink: p.color('#241c2c'),
    shine: p.color('#fffaf0', 0.85),
    glow1: p.color('#2f6d2c'),
    glow2: p.color('#a4ea52', 0.35),
    white: p.color('#ead9c4'),
    blush: p.color('#f78f74'),
    nose: p.color('#5a2430'),
    mouth: p.color('#8a4038'),
    dark: p.color('#6a2432'),
    tongue: p.color('#f4857c'),
    tooth: p.color('#fffdf4'),
    water: p.color('#e2fbf6'),
    water2: p.color('#9fe3dc'),
    vein: p.color('#a9e070'),
    spore: p.color('#7a4a24'),
    spore0: p.color('#8fc46a'),
  }
}
type Ink = ReturnType<typeof pal>

/** The numbers of one stage. */
interface Look {
  build: SquirrelBuild
  size: { w: number; h: number }
  /** Half the head: forward, across, up; its muzzle: where and how big; its cheeks: how far out and how big. */
  head: [number, number, number]
  muzzle: [number, number, number, number, number]
  cheek: [number, number, number]
  eye: { at: [number, number, number]; w: number; h: number }
  /** An ear: how far out and how high its root is, how long and half how wide the leaf is. */
  ear: { l: number; u: number; long: number; wide: number }
  /** Haunch, foot and arm. */
  haunch: [number, number]
  foot: [number, number]
  arm: [number, number]
  nut: number
  /** The fern: how long its stem is and how thick at root and tip, and how much of it is fur. */
  fern: { long: number; r0: number; r1: number; fur: number; back: number }
  /** The coil at its end: how big, how many turns; how many buds are on it. None in the grown one. */
  coil?: { r: number; r1: number; turns: number; thick: number; thin: number; buds: number }
  /** Leaflets: how many pairs, how long, half how wide. */
  leaves?: { n: number; long: number; wide: number }
  /** Game minutes in which it comes most of the way to the light. */
  turns: number
}

const LOOKS: Record<Stage, Look> = {
  small: {
    build: {
      rump: 4.9, chest: 4, spine: 5.6, standR: 5.9, standC: 5.9, upR: 4.6, upRf: -1, upC: 8.4, upCf: 0.2, hipL: 3, footF: 2.4,
      headF: 1, headU: 6.1, runF: 4.4, runU: 4.6, hands: [3.6, 2.7, -2.8], stride: 0.66, boundAt: 34,
    },
    size: { w: 25, h: 26 },
    head: [6, 7.2, 6],
    muzzle: [4.3, -1.3, 3, 3.4, 2.6],
    cheek: [4.3, -1.8, 3.1],
    eye: { at: [3.6, 3.7, 1.5], w: 4, h: 6 },
    ear: { l: 3.7, u: 4.6, long: 6.8, wide: 2.1 },
    haunch: [3.1, 3],
    foot: [2.6, 1.3],
    arm: [1.3, 1.2],
    nut: 2.3,
    fern: { long: 16, r0: 1.9, r1: 1.5, fur: 0.45, back: 2.6 },
    coil: { r: 5.4, r1: 2, turns: 0.9, thick: 1.5, thin: 1.4, buds: 0 },
    turns: 22,
  },
  young: {
    build: {
      rump: 6.7, chest: 5.5, spine: 9, standR: 9.2, standC: 9.2, upR: 6.2, upRf: -1.6, upC: 12.6, upCf: 0.6, hipL: 4.2, footF: 3.4,
      headF: 1.6, headU: 8.8, runF: 6.4, runU: 6.6, hands: [5.2, 3.6, -4], stride: 1, boundAt: 44,
    },
    size: { w: 40, h: 38 },
    head: [7.6, 9.1, 7.4],
    muzzle: [5.9, -2, 3.7, 4.3, 3.2],
    cheek: [5.6, -2.5, 3.9],
    eye: { at: [4.2, 4.8, 2], w: 5, h: 7 },
    ear: { l: 4.9, u: 5.6, long: 9.6, wide: 2.9 },
    haunch: [4.5, 4.4],
    foot: [3.6, 1.7],
    arm: [1.8, 1.6],
    nut: 3,
    fern: { long: 31, r0: 2.7, r1: 1.8, fur: 0.52, back: 4 },
    coil: { r: 8.4, r1: 2.4, turns: 1.08, thick: 1.8, thin: 1.5, buds: 7 },
    turns: 40,
  },
  grown: {
    build: {
      rump: 8.7, chest: 7.1, spine: 13, standR: 12.4, standC: 12.4, upR: 8, upRf: -2.4, upC: 18, upCf: 0.6, hipL: 5.4, footF: 4.6,
      headF: 2.2, headU: 11.6, runF: 8.6, runU: 8.4, hands: [6.8, 4.5, -5], stride: 1.34, boundAt: 50,
    },
    size: { w: 50, h: 54 },
    head: [8.8, 10.4, 8.6],
    muzzle: [6.9, -2.4, 4.3, 5, 3.7],
    cheek: [6.5, -3, 4.5],
    eye: { at: [4.8, 5.6, 2.2], w: 6, h: 8 },
    ear: { l: 5.6, u: 6.6, long: 12, wide: 3.5 },
    haunch: [6, 5.8],
    foot: [4.8, 2.1],
    arm: [2.3, 2],
    nut: 3.7,
    fern: { long: 68, r0: 3, r1: 1, fur: 0.16, back: 5 },
    leaves: { n: 9, long: 12, wide: 2.1 },
    turns: 4320,
  },
}

/** Places along the stem that move by themselves. */
const NODES = { small: 4, young: 5, grown: 9 } as const

interface Living {
  /** 0 firm to 1 hanging, as the leaf is now, and how far up its stem the water stands, 0 to 1. */
  limp: number
  water: number
  /** Where the light comes from, on the map: east and south, each -1 to 1. It goes there slowly. */
  lx: number
  lz: number
  /** Which side of the picture its tail is on, eased: -1 left to 1 right. */
  side: number
  /** The coil unrolls a little when it is glad. */
  pop: S
  minute: number
  /** How far a drop of water has climbed. */
  drop: number
  dropIn: number
  nut: [number, number, number]
  seen: Seen[]
  q: Float64Array
  /** Where stem and ears are drawn while it stands: they follow only when they are left behind by more than PLAY. */
  held: Float64Array[]
}
/** So a light wind moves the leaf, and does not make its edge flicker, px. */
const PLAY = 0.4

/** Where the light comes from: along the ground, as long as the Sun is low. Nothing at night and in shade. */
export function lightFrom(sense: KinSense): [number, number] {
  const { sun } = sense
  if (sun.height <= 0) return [0, 0]
  const low = Math.cos((sun.height * Math.PI) / 180) * sun.day * ramp01(sun.lit, 0.02, 0.4)
  const a = (sun.bearing * Math.PI) / 180
  return [Math.sin(a) * low, -Math.cos(a) * low]
}
/** The mean of a whole day: from the south, for the mornings and the evenings make up for each other. */
const SOUTH = 0.5

const D = [0, 0, 0]
/**
 * The way the stem grows at `t` (0 its root, 1 its tip): east, up and to the viewer. `side`: where the tail is, so that
 * it is seen beside the body from every heading.
 */
function grows(k: Kin<Squirrel, Living>, look: Look, t: number, go: number) {
  const o = k.o
  const side = o.side
  const deep = Math.sin(k.yaw)
  const coil = !!look.coil
  const limp = clamp(o.limp - 0.02, 0, 1)
  // Over the child in the rain; else its own light bow over its head.
  const rain = k.act === 'stand' || k.act === 'sit' ? ramp01(k.sense.rain, 0.05, 0.8) : 0
  const own = mix(0.55, 1, rain)
  const root = 1 - ramp01(t, 0, coil ? 0.75 : 0.34)
  const bow = ramp01(t, coil ? 0.1 : 0.3, 1) * (1 - limp * 0.75)
  let x = side * ((coil ? 2.6 : 1.5) * root + (coil ? 0.15 : 0.1)) - side * own * bow * (coil ? 0.25 : 1.5) + o.lx * bow * (coil ? 1.15 : 1.9)
  let z = -deep * 0.5 * root + deep * own * bow * 0.3 + o.lz * bow * 0.5
  let u = mix(coil ? 0.25 : 0.1, 1, ramp01(t, 0, coil ? 0.6 : 0.24)) - (coil ? 0 : 0.95 * ramp01(t, 0.5, 1.05) * (0.7 + 0.6 * rain))
  // Without water it cannot hold itself up: it sinks to the outside until its tip is on the ground.
  if (limp > 0) {
    const some = Math.min(1, limp * 2)
    if (coil) u += 0.55 * some * (1 - 0.6 * limp) * (1 - ramp01(t, 0.35, 0.65))
    const h = limp * ramp01(t, coil ? 0.32 : 0.14, coil ? 0.85 : 0.7)
    u = mix(u, -1.2, h)
    x = mix(x, side * (coil ? 0.75 : 0.36), some * (coil ? 1 : ramp01(t, 0.05, 0.5)))
  }
  if (go > 0.01) {
    // Behind it like a banner, one wave late.
    const c = Math.cos(k.yaw)
    const s = Math.sin(k.yaw)
    const ph = k.p.phase * TAU
    const wave = (k.p.bound * 0.75 + k.p.scurry * 0.22) * Math.sin(ph - 1.2 - t * 2.4)
    const upDown = Math.abs(s)
    x = mix(x, -c * (1 - 0.35 * t) + side * upDown * (coil ? 0.95 - 0.5 * t : 1.1 - 1.35 * t + wave * (0.4 + 0.9 * t)), go)
    z = mix(z, -s * (1 - 0.35 * t), go)
    u = mix(u, 0.42 - 0.2 * Math.max(0, s) + 0.25 * Math.max(0, -s) + wave * (0.3 + t) + (coil ? 0.45 * t : 0.55 * Math.sin(t * 3)) - limp * 0.7 * t, go)
  }
  if (k.act === 'sleep') {
    // Up over its back and down on the other side: a blanket.
    const w = ramp01(k.at, 0.5, 1.4)
    if (coil) {
      const h = ramp01(t, 0.3, 0.8)
      x = mix(x, mix(side * 1.1, -side * 0.5, h), w)
      z = mix(z, 0.2, w)
      u = mix(u, mix(0.35, 0.9, h), w)
    }
  }
  const n = Math.hypot(x, u, z) || 1
  D[0] = x / n
  D[1] = u / n
  D[2] = z / n
}

/**
 * Asleep the grown one has its own leaf for a blanket: over its back and its brow, down on the other side and round
 * before its chin. Drawn as it is seen, from the places of head and rump, so that its face is always free.
 */
function blanket(k: Kin<Squirrel, Living>, look: Look, rest: Float64Array, c: number, s: number, w: number) {
  if (w <= 0) return
  const { head, rump } = k.frames
  const n = rest.length / 3
  const dx = rump.o[0] - head.o[0]
  const side = k.o.side
  const cx = (head.o[0] + rump.o[0]) / 2
  const cy = -4
  const wide = Math.abs(dx) / 2 + look.head[1] + 3.5
  const top = Math.min(head.o[1] - look.head[2], rump.o[1] - look.build.rump) - 1.5
  for (let j = 1; j < n; j++) {
    const a = -0.35 + (4.15 * j) / (n - 1)
    const x = cx + Math.cos(a) * wide * (side < 0 ? -1 : 1)
    const y = cy - Math.sin(a) * (Math.sin(a) > 0 ? cy - top : 7)
    // From the picture to a place over the ground: what lies lower than its feet lies before it.
    const u0 = Math.max(1, -y / CP)
    const z = (y + u0 * CP) / SP
    const ex = x - rump.o[0]
    const ez = z - (rump.o[1] * SP + rump.o[2] * CP)
    const eu = u0 - (rump.o[2] * SP - rump.o[1] * CP)
    rest[j * 3] = mix(rest[j * 3], ex * c + ez * s, w)
    rest[j * 3 + 1] = mix(rest[j * 3 + 1], -ex * s + ez * c, w)
    rest[j * 3 + 2] = mix(rest[j * 3 + 2], eu, w)
  }
}

const step = (look: Look) => (k: Kin<Squirrel, Living>) => {
  const o = k.o
  const { sense } = k
  const still = k.intent.still
  const p = k.p
  // ---- water and light: they run on the clock of the valley ----
  const gone = sense.minute - o.minute
  o.minute = sense.minute
  const minutes = DT * sense.rate + (gone > 3 ? gone : 0)
  const goal = limpHere(sense)
  const [lx, lz] = lightFrom(sense)
  if (still) {
    o.limp = goal
    if (look.turns < 1000) {
      o.lx = lx
      o.lz = lz
    }
  } else {
    o.limp = limpStep(o.limp, goal, minutes)
    const go = 1 - Math.exp(-minutes / look.turns)
    // The grown one adds up the light of whole days; the young one follows where it is now, and grows straight at night.
    if (look.turns < 1000) {
      o.lx += (lx - o.lx) * go
      o.lz += (lz - o.lz) * go
    } else if (sense.sun.day > 0) {
      o.lx += (lx - o.lx) * go * 0.5
      o.lz += (lz - o.lz) * go * 0.5
    }
  }
  o.water = 1 - o.limp * 0.8
  // A drop climbs in the light, quicker the more the air drinks. In the dark none is seen to.
  if (still || sense.sun.lit < 0.05) o.drop = 0
  else if (o.drop > 0) {
    o.drop += DT * 0.45
    if (o.drop > o.water) {
      o.drop = 0
      o.dropIn = 2.5 + roll(k.dice) * 2
    }
  } else {
    o.dropIn -= DT * (0.5 + sense.sun.lit)
    if (o.dropIn < 0) o.drop = 0.01
  }

  const quiet = p.going < 0.05 && !k.air && !still
  k.strands.forEach(({ p: at }, i) => {
    const h = (o.held[i] ??= Float64Array.from(at))
    for (let j = 0; j < h.length; j++) h[j] = quiet ? clamp(h[j], at[j] - PLAY, at[j] + PLAY) : at[j]
  })

  // ---- how the stem would stand ----
  let to: number = -k.near
  const apart = k.frames.rump.o[0] - k.frames.head.o[0]
  if (k.act === 'sleep' && Math.abs(apart) > 2) to = Math.sign(apart)
  o.side += (to - o.side) * (still ? 1 : 0.11)
  const go = p.going * (1 - clamp(p.up.x, 0, 1) * 0.5)
  const s = k.strands[0]
  const tail = k.frames.tail
  if (s) {
    const c = tail.F[0]
    const z0 = tail.F[2] / CP
    const n = s.rest.length / 3
    const seg = look.fern.long / (n - 1)
    // It grows from the back of its rump, on the side where it is seen.
    const deep = Math.sin(k.yaw)
    let x = o.side * look.build.rump * (look.coil ? 1 : 0.62)
    let u = -look.build.rump * 0.35
    let z = -deep * look.build.rump * 0.75
    const high = p.rumpU.x
    const quiver = !still && (p.dig > 0 || (k.act === 'glad' && !k.air)) ? Math.sin(k.t * 42) * 0.18 : !still && k.act === 'ask' ? Math.sin(k.t * 6) * 0.1 : 0
    for (let j = 0; j < n; j++) {
      s.rest[j * 3] = x * c + z * z0
      s.rest[j * 3 + 1] = -x * z0 + z * c
      s.rest[j * 3 + 2] = u
      grows(k, look, (j + 0.5) / (n - 1), go)
      x += (D[0] + quiver * (j / n)) * seg
      u += D[1] * seg
      z += D[2] * seg
      // The ground carries it.
      const low = (look.coil && j === n - 2 ? look.coil.r * 0.6 : 1.4) - high
      if (u < low) u = low
    }
    if (look.leaves && k.act === 'sleep') blanket(k, look, s.rest, c, z0, still ? 1 : ramp01(k.at, 0.5, 1.3))
  }
  // ---- ears: leaves too ----
  const head = k.frames.head
  const e = k.frames.ears
  const a = Math.atan2(head.F[1] * SP + head.F[2] * CP, head.F[0]) - Math.PI / 2
  // They turn less than the head does, so that from the side there are still two. One is always on the left of the picture.
  const b = 0.7 * Math.sin(a)
  const lift = (head.L[2] * SP - head.L[1] * CP) * (Math.cos(a) < 0 ? -1 : 1)
  e.o = head.o
  e.F = head.F
  e.U = head.U
  e.L = [-Math.cos(b), -Math.sin(b) * SP - lift * CP, -Math.sin(b) * CP + lift * SP]
  const lim = o.limp
  const long = look.ear.long
  const listen = k.act === 'listen' ? 1 : 0
  const back = k.intent.mood === 'shy' ? 1 : k.act === 'sleep' ? 0.6 : 0
  for (let i = 0; i < 2; i++) {
    const r = k.strands[i + 1]?.rest
    if (!r) continue
    const l = i ? 1 : -1
    // Out and up, turned to the light, and down when there is no water in them.
    const toward = o.lx * -0.5
    let out = 0.5 * l + toward - 0.2 * l * listen + 0.4 * l * back
    let up = 1
    const hang = lim * 1.25 + back * 0.35
    out += l * hang * 0.7
    up -= hang * 1.25
    const n = Math.hypot(out, up)
    out /= n
    up /= n
    const root = [-0.6, look.ear.l * l, look.ear.u]
    r[0] = root[0]
    r[1] = root[1]
    r[2] = root[2]
    // The first half goes up, the second one falls more.
    const o1 = mix(out, 0.45 * l, 0.35 * lim)
    r[3] = root[0] - 0.4
    r[4] = root[1] + o1 * long * 0.5
    r[5] = root[2] + (up + 0.45 * lim) * long * 0.5
    r[6] = root[0] - 1 - back * 2
    r[7] = r[4] + out * long * 0.5
    r[8] = r[5] + (up - 0.35 * lim) * long * 0.5
  }
  follow(o.pop, k.act === 'glad' && !still ? (k.air ? 0.55 : 0.1) : 0, 14, still ? 1 : 0.3)

  // ---- the acorn ----
  const nut = o.nut
  const h = p.feet[1]
  const g = p.feet[3]
  let nx: number
  let ny: number
  let nz: number
  if (p.nut === 'mouth') {
    place(head, look.muzzle[0] + look.muzzle[2] * 0.62, 0, look.muzzle[1] - look.muzzle[4] * 0.75, o.q)
    ;[nx, ny, nz] = [o.q[0], o.q[1], o.q[2] + 3]
  } else if (p.nut === 'ground') {
    const f = p.hole < 0 ? p.chestF.x + look.build.chest + look.nut + 0.5 : p.spot
    const c = Math.cos(k.yaw)
    const s = Math.sin(k.yaw)
    const u = look.nut * (p.hole < 0 ? 0.9 : 0.9 - 1.4 * p.hole)
    ;[nx, ny, nz] = [f * c, f * s * SP - u * CP, f * s * CP + u * SP]
  } else if (p.nut === 'tossed') {
    // As high over its head as it is over the ground.
    place(head, 0, 0, look.head[2] + look.nut * 1.5 + k.h * 0.75, o.q)
    ;[nx, ny, nz] = [o.q[0], o.q[1], o.q[2]]
  } else {
    // Between its paws.
    const x = (h.x + g.x) / 2 - Math.round(k.x)
    const y = (h.y + g.y) / 2 - Math.round(k.y)
    const u = (h.h + g.h) / 2 + look.nut * 0.2
    const f = look.nut * 0.45
    ;[nx, ny, nz] = [x + f * Math.cos(k.yaw), y - u * CP + f * Math.sin(k.yaw) * SP, (y / SP) * CP + u * SP + 2]
  }
  const q = still || p.nut === 'hands' || p.nut === 'tossed' ? 0.7 : 0.45
  nut[0] += (nx - nut[0]) * q
  nut[1] += (ny - nut[1]) * q
  nut[2] += (nz - nut[2]) * q
}

/** A smooth line through the places of its stem: x, y, z for each, into `out`. */
/** Where a strand is. When less motion is wished for, in steps so small that nobody sees them, so that it comes to rest. */
const rested = [new Float64Array(3 * 10), new Float64Array(3 * 10), new Float64Array(3 * 10)]
function strand(k: Kin<Squirrel, Living>, i: number): Float64Array {
  const p = k.strands[i].p
  if (!k.intent.still) return k.p.going < 0.05 && !k.air ? (k.o.held[i] ?? p) : p
  const r = rested[i].subarray(0, p.length)
  for (let j = 0; j < p.length; j++) r[j] = Math.round(p[j] * 16) / 16
  return r
}

const line = new Float64Array(3 * 64)
function smoothLine(p: Float64Array, n: number, cuts: number) {
  let m = 0
  for (let i = 0; i + 1 < n; i++)
    for (let j = i ? 1 : 0; j <= cuts; j++) {
      const t = j / cuts
      for (let a = 0; a < 3; a++) {
        const p0 = p[(i ? i - 1 : 0) * 3 + a]
        const p1 = p[i * 3 + a]
        const p2 = p[(i + 1) * 3 + a]
        const p3 = p[Math.min(n - 1, i + 2) * 3 + a]
        line[m * 3 + a] = p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
      }
      m++
    }
  return m
}

const pts = new Float64Array(24)
/** A pointed leaf on the paper: from x, y in the direction dx, dy (one long), so long and half so wide. */
function leaf(paper: Paper, x: number, y: number, z: number, dx: number, dy: number, long: number, wide: number, round = 2) {
  const P = (i: number, a: number, b: number) => {
    pts[i * 2] = x + dx * a - dy * b
    pts[i * 2 + 1] = y + dy * a + dx * b
  }
  P(0, -0.4, -wide * 0.35)
  P(1, long * 0.32, -wide)
  P(2, long * 0.68, -wide * 0.72)
  P(3, long, 0)
  P(4, long * 0.68, wide * 0.72)
  P(5, long * 0.32, wide)
  P(6, -0.4, wide * 0.35)
  paper.flat(pts, 7, z, round)
}

function draw(ink: Ink, look: Look, k: Kin<Squirrel, Living>, paper: Paper) {
  const { head, mid, chest, rump, torso } = k.frames
  const o = k.o
  const p = k.p
  const { build } = look
  const q = o.q
  const breath = Math.round(k.chest * (k.act === 'sleep' ? 0.7 : 0.4) * 8) / 8
  const up = clamp(p.up.x, 0, 1)
  const faces = torso.F[2]
  const bodyZ = mid.o[2]
  const rx = Math.round(k.x)
  const ry = Math.round(k.y)

  if (!p.docked) fern(ink, look, k, paper, bodyZ)

  // ---- hind legs: a round haunch and a long flat foot ----
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  for (const i of [0, 2]) {
    const ft = p.feet[i]
    const l = SIDES[i]
    const near = l * torso.L[2]
    const fx = ft.x - rx
    const fy = ft.y - ry - ft.h * CP
    const fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    const [fl, fr] = look.foot
    // Seen from behind the feet are under it.
    const behind = near < (faces < -0.3 ? 0.35 : -0.12)
    const z = bodyZ + (behind ? -9 : faces < -0.3 ? 1 : 5) + near * 2
    const away = behind ? -0.16 : 0
    paper.part({ z: z + (faces > 0.3 ? 1.5 : -0.4), ramp: ink.fur, bias: away + 0.06, shade: 1, floor: Math.round(fy) + 1 })
    const toe = ft.swing && !k.air ? -0.12 * ft.h : 0
    paper.limb(fx - c * fl * 0.5, fy - fr * 0.8 - s * SP * fl * 0.5, fz, fr, fx + c * fl * 0.7, fy - fr * 0.8 + s * SP * fl * 0.7 - toe, fz + 1, fr * 0.95)
    // The haunch lies beside the rump and follows the foot.
    place(rump, mix(1, build.rump * 0.1, up), build.hipL * l * mix(0.75, 1.24, up), -build.rump * mix(0.18, 0.2, up), q)
    const hx = mix(q[0], fx - c * fl * 0.2, up ? 0.22 : 0.3)
    const hy = mix(q[1], fy - look.haunch[1] * 0.9, up ? 0.45 : 0.3)
    if (faces < -0.3 && up > 0.5) continue
    paper.part({ z, ramp: ink.fur, bias: away, k: 2, shade: 1, soft: true })
    paper.limb(hx, hy, q[2], look.haunch[0] * 0.88, mix(hx, fx - c * fl * 0.3, mix(0.62, 0.25, up)), mix(hy, fy - fr, mix(0.62, 0.3, up)), fz, mix(fr * 1.35, look.haunch[1] * 0.7, up))
  }

  // ---- body ----
  const belly = (sp: Spot) => {
    // Its belly is pale: what looks away from its back.
    if (sp.nu < -0.2 && Math.abs(sp.l) < build.chest * 0.86 && sp.nf > -0.5) {
      sp.ramp = ink.cream
      sp.t += 0.1
    } else if (sp.nu > 0.2) sp.t -= 0.13 * ramp01(build.chest * 0.6 - Math.abs(sp.l), 0, build.chest * 0.6)
  }
  paper.part({ z: bodyZ, ramp: ink.fur, k: 4, grad: 0.24, frame: mid, tint: belly })
  paper.ball(rump, 0, 0, 0, build.rump * 0.98 + breath * 0.3, build.rump * mix(0.9, 1, up) + breath * 0.4, build.rump * 0.94 + breath * 0.3)
  paper.ball(chest, 0, 0, 0, build.chest + breath * 0.3, build.chest * 0.98 + breath * 0.5, build.chest * 0.94 + breath * 0.4)

  // Its waist: a stretched squirrel is long, and still in one piece.
  paper.limb(rump.o[0], rump.o[1], rump.o[2], build.chest * mix(0.93, 0.8, up), chest.o[0], chest.o[1], chest.o[2], build.chest * mix(0.93, 0.8, up))
  if (faces < -0.3 && up > 0.5) for (const l of [-1, 1]) paper.ball(rump, 0, build.hipL * l * 0.8, -build.rump * 0.16, look.haunch[0] * 0.95)

  const raised = up > 0.5 && p.hu.x > build.headU * 0.2 && p.hl.x < build.chest * 1.2 && head.F[2] > -0.3
  // ---- arms ----
  for (const i of [1, 3]) {
    const ft = p.feet[i]
    const l = SIDES[i]
    const near = l * torso.L[2]
    const fx = ft.x - rx
    const fy = ft.y - ry - ft.h * CP
    const fz = ((ft.y - k.y) / SP) * CP + ft.h * SP
    place(torso, build.chest * mix(0.3, 0.12, up), build.chest * 0.7 * l, build.chest * mix(-0.1, 0.1, up), q)
    const hand = ft.t < 0
    // Whatever it has behind its back is not to be seen, and neither are the paws that hold it.
    const back = hand && up > 0.5 && p.hf.x < -build.chest * 0.4
    const behind = faces < -0.3 || near < -0.12 || back
    const z = bodyZ + (back ? (faces > 0 ? -7 : 9) : k.act === 'aloft' || k.act === 'feel' ? 22 : raised ? 45 : behind ? -5 : 7) + near
    const r0 = look.arm[0]
    const r1 = look.arm[1] * (hand ? p.paw.x : 1)
    const ty = hand ? fy : fy - r1
    // Elbows out and down.
    const ex = (q[0] + fx) / 2 + torso.L[0] * l * (hand ? 1.2 : 0) - c * (hand ? 0.6 : 1.2)
    const ey = (q[1] + ty) / 2 + (hand ? 1.3 : 0)
    paper.part({ z, ramp: ink.fur, bias: behind ? -0.14 : 0.07, k: 1.4, shade: 1, thin: true, ...(hand ? {} : { floor: Math.round(fy) + 1 }), ...(hand && p.paw.x > 1.3 ? { after: (pp: Paper) => { for (const d of [-0.95, 0.95]) pp.pen([fx + d, fy - r1 * 0.95, fx + d * 0.9, fy - r1 * 0.2], 2, 0.34, ink.p.of(ink.fur, 1), 0) } } : {}) })
    paper.limb(q[0], q[1], q[2], r0 * 1.15, ex, ey, (q[2] + fz) / 2, r0)
    paper.limb(ex, ey, (q[2] + fz) / 2, r0, fx + (hand ? 0 : c * 0.6), ty, fz, r1)
  }
  acorn(ink, look, k, paper, bodyZ, raised)

  // ---- head ----
  const hz = bodyZ + (head.F[2] > -0.45 || k.act === 'sleep' ? 40 : p.going > 0.4 || up < 0.5 ? -8 : 6)
  for (const e of [0, 1] as const) ear(ink, look, k, paper, e, hz)
  const [hf, hl, hu] = look.head
  const [mf, mu, mrf, mrl, mru] = look.muzzle
  const [cl, cu, cr] = look.cheek
  const blaze = hl * 0.2
  const mask = (sp: Spot) => {
    const a = Math.abs(sp.l)
    if (sp.nf < -0.05 && sp.f < hf * 0.25) {
      // A dark stripe runs over its neck and down its back.
      sp.t -= 0.12 * ramp01(hl * 0.42 - a, 0, hl * 0.42)
      return
    }
    // A pale stripe between its eyes that grows wide at the muzzle, and pale cheeks.
    const low = sp.u < cu + cr * 0.55 - (a > mrl ? 0 : 0) && a > hl * 0.12
    if ((a < blaze * (sp.u > hu * 0.5 ? 0.75 : 1) && sp.u < hu * 0.92) || low || sp.f > mf + mrf * 0.2) {
      sp.ramp = ink.cream
      sp.t += 0.12
    }
  }
  paper.part({ z: hz, ramp: ink.fur, k: 2, grad: 0.12, shade: 3, frame: head, tint: mask, group: 1, bias: head.F[2] < -0.45 ? -0.06 : 0.02, after: (pp) => face(ink, look, k, pp) })
  paper.ball(head, 0, 0, 0, hf, hl, hu)
  paper.ball(head, mf, 0, mu, mrf, mrl, mru)
  const fat = !p.full ? 0 : head.L[2] < -0.3 ? -1 : 1
  for (const l of [-1, 1]) if (l === fat) paper.ball(head, hf * 0.36, (cl + 0.9) * l, cu - 0.2, cr * 1.3, cr * 1.34, cr * 1.2)
    else paper.ball(head, hf * 0.2, cl * l, cu, cr, cr, cr * 0.9)
  tuft(ink, look, k, paper, hz)
}

/** Three small locks on its brow. */
function tuft(ink: Ink, look: Look, k: Kin<Squirrel, Living>, paper: Paper, hz: number) {
  const { head } = k.frames
  const [hf, hl, hu] = look.head
  const q = k.o.q
  paper.part({ z: hz + 1, ramp: ink.fur, k: 0.5, bias: 0.16, shade: 0, thin: true, soft: true, group: 1, locks: true, bare: true })
  for (const [l, long] of [[-0.3, 0.42], [0.02, 0.62], [0.32, 0.4]] as const) {
    place(head, hf * 0.1, l * hl * 0.6, hu * 0.88, q)
    place(head, hf * 0.34, l * hl, hu * (1 + long * 0.62), q, 3)
    paper.limb(q[0], q[1], q[2], hl * 0.16, q[3], q[4], q[5], 0.4)
  }
}

function ear(ink: Ink, look: Look, k: Kin<Squirrel, Living>, paper: Paper, e: 0 | 1, hz: number) {
  const s = strand(k, e + 1)
  const fr = k.frames.ears
  const near = fr.L[2] * (e ? 1 : -1)
  const away = k.frames.head.F[2] < -0.3
  const x0 = s[0]
  const y0 = s[1]
  const bx = s[3] - s[0]
  const by = s[4] - s[1]
  const tx = s[6] - s[0]
  const ty = s[7] - s[1]
  const w = look.ear.wide
  // Across its middle and across its tip.
  const d = Math.hypot(tx, ty) || 1
  const nx = -ty / d
  const ny = tx / d
  paper.part({ z: hz + (near > 0.12 && !away ? 0.5 : -1), ramp: ink.leaf, k: 0.6, bias: near > 0 ? 0.08 : 0, shade: 1, thin: true, after: (p) => {
    const c = ink.p.of(ink.leaf, 2)
    // The rib of the leaf and fine veins that leave it.
    const v = ink.vein
    p.pen([x0 + bx * 0.2, y0 + by * 0.2, x0 + bx * 0.9, y0 + by * 0.9, x0 + bx + (tx - bx) * 0.72, y0 + by + (ty - by) * 0.72], 3, 0.3, v, 1, 0.3, 0.9)
    for (const t of [0.32, 0.52, 0.72]) for (const s of [-1, 1]) {
      const px = x0 + tx * t, py = y0 + ty * t
      p.pen([px, py, px + nx * s * w * 0.7 + (tx / d) * w * 0.55, py + ny * s * w * 0.7 + (ty / d) * w * 0.55], 2, 0.16, c, 1, 0, 0.8)
    }
  } })
  const put = (i: number, x: number, y: number) => {
    pts[i * 2] = x
    pts[i * 2 + 1] = y
  }
  put(0, x0 - nx * w * 0.35, y0 - ny * w * 0.35)
  put(1, x0 + bx * 0.62 - nx * w * 0.92, y0 + by * 0.62 - ny * w * 0.92)
  put(2, x0 + bx * 1.12 - nx * w, y0 + by * 1.12 - ny * w)
  put(3, x0 + mix(bx, tx, 0.62) - nx * w * 0.55, y0 + mix(by, ty, 0.62) - ny * w * 0.55)
  put(4, x0 + tx, y0 + ty)
  put(5, x0 + mix(bx, tx, 0.62) + nx * w * 0.55, y0 + mix(by, ty, 0.62) + ny * w * 0.55)
  put(6, x0 + bx * 1.12 + nx * w, y0 + by * 1.12 + ny * w)
  put(7, x0 + bx * 0.62 + nx * w * 0.92, y0 + by * 0.62 + ny * w * 0.92)
  put(8, x0 + nx * w * 0.35, y0 + ny * w * 0.35)
  paper.flat(pts, 9, s[2], 2)
}

function fern(ink: Ink, look: Look, k: Kin<Squirrel, Living>, paper: Paper, bodyZ: number) {
  const o = k.o
  const st = strand(k, 0)
  const n = st.length / 3
  const cuts = look.leaves ? 5 : 5
  const m = smoothLine(st, n, cuts)
  const L = line
  // Behind the body when it faces us, before it when it looks away; and over all of it when it sleeps.
  const away = k.frames.torso.F[2] < -0.2
  const asleep = k.act === 'sleep' && k.at > 0.7
  const z = asleep && look.leaves ? bodyZ + 46 : away || asleep ? bodyZ + 14 : bodyZ - 16
  const water = Math.round(o.water * 40) / 40
  const drop = Math.round(o.drop * 40) / 40
  paper.key(water)
  paper.key(drop)
  const { fur, r0, r1 } = look.fern
  const lf = look.leaves
  const co = look.coil
  // Along the whole of it, coil and all, 0 to 1.
  const stemShare = co ? look.fern.long / (look.fern.long + co.r * 5) : 1

  // ---- leaflets ----
  if (lf) {
    for (const side of [-1, 1]) {
      const inner = side * o.side > 0
      paper.part({ z: z - (inner ? 1 : 0.5), ramp: inner ? ink.under : ink.leaf, k: 0.4, bias: inner ? -0.02 : 0.06, shade: 0, thin: true, ghost: false, after: inner ? (p) => spores(ink, k, p) : undefined })
      if (inner) dots = 0
      for (let i = 0; i < lf.n; i++) {
        const t = fur + 0.08 + ((1 - fur - 0.1) * i) / (lf.n - 1)
        const at = t * (m - 1)
        const a = Math.min(m - 2, at | 0)
        const f = at - a
        const x = mix(L[a * 3], L[a * 3 + 3], f)
        const y = mix(L[a * 3 + 1], L[a * 3 + 4], f)
        const b0 = Math.max(0, a - 1) * 3
        const b1 = Math.min(m - 1, a + 2) * 3
        let tx = L[b1] - L[b0]
        let ty = L[b1 + 1] - L[b0 + 1]
        const d = Math.hypot(tx, ty) || 1
        tx /= d
        ty /= d
        const long = lf.long * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + 0.78 * t)), 0.7) * (inner ? (asleep ? 0.42 : 0.82) : asleep ? 0.75 : 1)
        // Out from the stem and a little to its tip.
        const cs = Math.cos(1.1)
        const sn = Math.sin(1.1) * side
        let dx = tx * cs - ty * sn
        let dy = tx * sn + ty * cs
        // Where the water does not reach, it hangs.
        const hang = clamp((asleep ? 0.12 : 0) + o.limp * 0.9 + (t > water ? 0.4 * ramp01(o.limp, 0.05, 0.3) : 0), 0, 0.72)
        // On the part of the stem that itself falls they stay a little apart from it, so that it is still a leaf.
        const free = hang * (1 - 0.6 * Math.max(0, ty))
        dx = mix(dx, 0, free)
        dy = mix(dy, 1, free)
        const e = Math.hypot(dx, dy) || 1
        leaf(paper, x, y, 0, dx / e, dy / e, long * (1 - 0.12 * hang), lf.wide * (t > 0.86 ? 0.75 : 1) * (1 - 0.12 * hang), 1.6)
        if (inner && i > 1 && i < lf.n - 1) {
          dotAt[dots++] = Math.round(x + (dx / e) * long * 0.55)
          dotAt[dots++] = Math.round(y + (dy / e) * long * 0.55)
        }
      }
    }
  }

  // ---- the coil ----
  if (co) {
    const e = (n - 1) * 3
    const ex = st[e]
    const ey = st[e + 1]
    const dx = ex - st[e - 3]
    const dy = ey - st[e - 2]
    const a0 = Math.atan2(dy, dx)
    // It rolls to the side of the head, seen flat even while the tail goes over from one side to the other.
    const wide = clamp(Math.abs(o.side) * 1.2, 0.35, 1)
    const turn = o.side > 0 ? -1 : 1
    const N = 16
    const turns = co.turns * (1 - 0.35 * o.pop.x)
    const ps = coilAt
    // From the end of the stem on, bending more and more.
    const nx = -Math.sin(a0) * turn
    const ny = Math.cos(a0) * turn
    const cx = ex + nx * co.r
    const cy = ey + ny * co.r
    for (let i = 0; i <= N; i++) {
      const t = i / N
      const a = turns * TAU * t * turn
      const r = mix(co.r, co.r1, Math.pow(t, 0.85))
      const c = Math.cos(a)
      const s = Math.sin(a)
      const X = (-nx * c + ny * s) * r
      const Y = (-ny * c - nx * s) * r
      ps[i * 3] = cx + X * wide
      ps[i * 3 + 1] = cy + Y
      ps[i * 3 + 2] = mix(co.thick, co.thin, t)
    }
    if (co.buds) {
      paper.part({ z: z - 1, ramp: ink.leaf, k: 0.4, bias: 0.02, shade: 0, thin: true })
      for (let i = 0; i < co.buds; i++) {
        const t = ((i + 0.3) / (co.buds + 0.5)) * (0.68 / co.turns)
        const at = t * N
        const j = Math.min(N - 1, at | 0)
        const f = at - j
        const x = mix(ps[j * 3], ps[j * 3 + 3], f)
        const y = mix(ps[j * 3 + 1], ps[j * 3 + 4], f)
        let ox = x - cx
        let oy = y - cy
        const d = Math.hypot(ox, oy) || 1
        ox /= d
        oy /= d
        const hang = clamp(o.limp * 1.1, 0, 1)
        const w = mix(co.thick, co.thin, t)
        const bx = ox * (w + 0.4)
        const by = oy * (w + 0.4)
        let gx = ox * 0.85 - oy * turn * -0.5
        let gy = oy * 0.85 + ox * turn * -0.5
        gx = mix(gx, 0, hang)
        gy = mix(gy, 1, hang)
        const g = Math.hypot(gx, gy) || 1
        leaf(paper, x + bx * 0.6, y + by * 0.6, 0, gx / g, gy / g, 4.6, 1.7, 1.5)
      }
    }
    // The inner turn first, so that the outer one is seen to lie round it.
    const cut = Math.round(N * 0.62)
    paper.part({ z: z + 0.2, ramp: ink.stem, k: 0.5, bias: -0.12, shade: 0, thin: true })
    for (let i = cut - 1; i < N; i++) paper.limb(ps[i * 3], ps[i * 3 + 1], 0, ps[i * 3 + 2], ps[i * 3 + 3], ps[i * 3 + 4], 0, ps[i * 3 + 5])
    paper.part({ z: z + 0.4, ramp: ink.stem, k: 1.4, bias: 0.02, shade: 1, thin: true })
    for (let i = 0; i < cut; i++) paper.limb(ps[i * 3], ps[i * 3 + 1], 0, ps[i * 3 + 2], ps[i * 3 + 3], ps[i * 3 + 4], 0, ps[i * 3 + 5])
  }

  // ---- the stem, and the water in it ----
  paper.part({ z: z + 0.6, ramp: ink.stem, k: 1.6, bias: 0.04, shade: 1, thin: true, bare: !!co, after: (p) => {
    const put = (x: number, y: number, t: number) => {
      const X = Math.round(x)
      const Y = Math.round(y)
      if (t > water || !p.on(X, Y)) return
      p.dot(X, Y, Math.abs(t - drop) < 0.03 && drop > 0 ? ink.shine : ink.water)
    }
    // The way of the water, one pixel after the other.
    let px = L[0]
    let py = L[1]
    const run: number[] = []
    for (let i = 0; i < m; i++) if (i / (m - 1) > fur + 0.03 && (i / (m - 1)) * stemShare <= water) run.push(L[i * 3] - 0.3, L[i * 3 + 1] - 0.2)
    if (run.length > 3) p.pen(run, run.length / 2, 0.34, ink.water, 2, 0.4, 0.5)
    if (co) {
      const c: number[] = []
      for (let i = 0; i <= 16; i++) if (stemShare + ((1 - stemShare) * i) / 16 <= water) c.push(coilAt[i * 3] - 0.2, coilAt[i * 3 + 1] - 0.2)
      if (c.length > 3) p.pen(c, c.length / 2, 0.32, ink.water, 2, 0.4, 0.5)
    }
    if (px !== 1e9) return
    for (let i = 1; i < m; i++) {
      const t0 = (i - 1) / (m - 1)
      const t1 = i / (m - 1)
      const x = L[i * 3]
      const y = L[i * 3 + 1]
      if (t1 > fur + 0.04) p.streak(px - 0.5, py - 0.5, x - 0.5, y - 0.5, (X, Y, f) => put(X, Y, mix(t0, t1, f) * stemShare))
      px = x
      py = y
    }
    if (co) for (let i = 1; i <= 16; i++) p.streak(coilAt[i * 3 - 3] - 0.5, coilAt[i * 3 - 2] - 0.5, coilAt[i * 3] - 0.5, coilAt[i * 3 + 1] - 0.5, (X, Y, f) => put(X, Y, stemShare + ((1 - stemShare) * (i - 1 + f)) / 16))
  } })
  const last = Math.round(fur * (m - 1))
  for (let i = last + 1; i < m; i++) piece(paper, m, i, r0, r1)
  paper.part({ z: z + 0.7, ramp: ink.fur, k: 1, bias: 0.02, shade: 1, thin: true, soft: true })
  // Fur, not a tube: narrow at its root, fullest behind the middle, and running out in long locks over the green stem.
  const full = (u: number) => r0 * (0.86 + 0.82 * Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.88)) - 0.42 * u * u)
  for (let i = 1; i <= last; i++) { const a = (i - 1) / last, b = i / last; paper.limb(L[i * 3 - 3], L[i * 3 - 2], 0, full(a), L[i * 3], L[i * 3 + 1], 0, full(b), a, b) }
  for (let j = 0; j < 11; j++) {
    // Locks lie back along it on both sides; the last three reach out over the stem.
    const u = j < 8 ? 0.2 + j * 0.1 : 0.97, side = j < 8 ? (j & 1 ? 1 : -1) : j - 9, at = Math.min(last - 0.01, u * last), i = at | 0, f = at - i
    const x = mix(L[i * 3], L[i * 3 + 3], f), y = mix(L[i * 3 + 1], L[i * 3 + 4], f), tx = L[i * 3 + 3] - L[i * 3], ty = L[i * 3 + 4] - L[i * 3 + 1], d = Math.hypot(tx, ty) || 1, r = full(u), nx = -ty / d, ny = tx / d
    const long = j < 8 ? r * 1.15 : r * (side ? 1.7 : 2.6), out = j < 8 ? 1.16 : 0.62
    paper.limb(x + nx * side * r * 0.5, y + ny * side * r * 0.5, 0, r * 0.48, x + nx * side * r * out + (tx / d) * long, y + ny * side * r * out + (ty / d) * long, 0, 0.35, u, 1)
  }
}
function piece(paper: Paper, m: number, i: number, r0: number, r1: number) {
  const L = line
  const a = (i - 1) / (m - 1)
  const b = i / (m - 1)
  paper.limb(L[i * 3 - 3], L[i * 3 - 2], 0, mix(r0, r1, a), L[i * 3], L[i * 3 + 1], 0, mix(r0, r1, b), a, b)
}
const coilAt = new Float64Array(3 * 24)
const dotAt = new Float64Array(64)
let dots = 0
/** Spore cases: pale in spring, brown when they are ripe. */
function spores(ink: Ink, k: Kin<Squirrel, Living>, p: Paper) {
  const ripe = k.sense.dayOfYear > 165 || k.sense.dayOfYear < 60
  for (let i = 0; i < dots; i += 2) p.oval(dotAt[i] + 0.5, dotAt[i + 1] + 0.5, 0.42, 0.42, ripe ? ink.spore : ink.spore0)
}

function acorn(ink: Ink, look: Look, k: Kin<Squirrel, Living>, paper: Paper, bodyZ: number, raised: boolean) {
  const o = k.o
  const p = k.p
  const { head, torso } = k.frames
  const r = look.nut
  const x = Math.round(o.nut[0] * 2) / 2
  const y = Math.round(o.nut[1] * 2) / 2
  const c = Math.cos(k.yaw)
  const s = Math.sin(k.yaw)
  // The little heap of earth where it dug.
  if (p.heap > 0.05) {
    const h = Math.round(p.heap * 6) / 6
    const ex = p.spot * c
    const ey = p.spot * s * SP
    const front = s > -0.3
    const flying = p.dig > 0
    const n = Math.floor(k.t * 24)
    if (flying) paper.key(n)
    paper.part({ z: front ? bodyZ + 9 : bodyZ - 30, ramp: ink.earth, shade: 0, ghost: true, floor: Math.round(ey) + 2, k: 2, bias: 0.08, after: (pp) => {
      const X = Math.round(ex)
      const Y = Math.round(ey)
      for (const [a, b, t] of CRUMBS) pp.dot(X + Math.round(a * r * h), Y - Math.round(b * r * h), ink.p.of(ink.earth, t), pp.on(X, Y - 1) && b < 0)
      if (!flying) return
      // Earth flies back under it.
      for (let i = 0; i < 7; i++) {
        const a = ((n + i * 5) % 9) / 9
        const side = ((i * 7) % 5) - 2
        const X = ex - c * a * 15 * look.build.stride + side * a * 2
        const Y = ey - s * SP * a * 15 * look.build.stride - Math.sin(a * Math.PI) * (5 + (i % 3) * 3) * look.build.stride
        pp.dot(Math.round(X), Math.round(Y), ink.p.of(ink.earth, 2 + (i % 3)), true)
        if (i % 2) pp.dot(Math.round(X) + 1, Math.round(Y), ink.p.of(ink.earth, 1 + (i % 3)), true)
      }
    } })
    paper.limb(ex - r * 0.8 * h, ey - 0.6 * h, 0, r * 0.75 * h, ex + r * 0.8 * h, ey - 0.6 * h, 0, r * 0.75 * h)
    paper.limb(ex - r * 0.25, ey - r * 0.65 * h, 0, r * 0.7 * h, ex + r * 0.3, ey - r * 0.5 * h, 0, r * 0.75 * h)
  }
  if (p.nut === 'ground' && p.hole > 0.7) return
  const held = p.nut === 'hands'
  const z = raised && held ? bodyZ + 47 : p.nut === 'tossed' ? bodyZ + 38 : p.nut === 'mouth' ? bodyZ + (head.F[2] > -0.3 ? 44 : -10) : held ? bodyZ + (torso.F[2] < -0.3 ? -6 : 9) : p.nut === 'ground' && s < -0.3 ? bodyZ - 20 : bodyZ + 6.5
  paper.part({ z, ramp: ink.nut, bias: 0.16, shade: 1, thin: true })
  paper.limb(x + 0.5, y + r * 0.05, 0, r * 0.92, x + 0.5, y + r * 0.7, 0, r * 0.74)
  paper.part({ z: z + 0.1, ramp: ink.cap, bias: 0.08, shade: 1, thin: true, soft: true, after: (pp) => {
    pp.pen([x + 0.5, y - r * 1.05, x + 0.8, y - r * 1.6], 2, 0.42, ink.p.of(ink.cap, 0), 0)
    pp.pen([x + 0.5, y + r * 1.3, x + 0.5, y + r * 1.66], 2, 0.34, ink.p.of(ink.nut, 1), 0)
    for (let j = 0; j < 2; j++) for (let i = -1; i <= 1; i++) pp.pen([x + 0.5 + (i - 0.25 + j * 0.5) * r * 0.55, y - r * (0.82 - j * 0.34), x + 0.5 + (i + j * 0.5) * r * 0.55, y - r * (0.66 - j * 0.34)], 2, 0.17, ink.p.of(ink.cap, 1), 1)
    pp.oval(x + 0.5 - r * 0.4, y + r * 0.35, r * 0.16, r * 0.4, ink.p.of(ink.nut, 5), 0.9, 2)
  } })
  paper.limb(x + 0.5 - r * 0.5, y - r * 0.66, 0, r * 0.42, x + 0.5 + r * 0.5, y - r * 0.66, 0, r * 0.42)
}

/** Crumbs of earth on the heap, and two beside it: right, up (sizes of the acorn), tone. */
const CRUMBS = [[-0.7, 0.2, 1], [0.1, 0.9, 3], [0.7, 0.4, 1], [-0.2, 0.4, 3], [-2, -0.1, 2], [2, -0.2, 2]] as const
const NOSE = ['nnn', '.n.']
const NOSE_BIG = ['nnnn', '.nn.']
const SMILE = ['m..m..m', '.mm.mm.']
const SMILE_S = ['m.m.m', '.m.m.']
const OPEN = ['m.....m', '.mwwwm.', '..ddd..', '..ttt..']
const OPEN_S = ['m...m', '.mwm.', '..t..']
const FLAT_ = ['.mmm.']
const OH = ['.dd.', '.dd.']
const CHEW = ['..mmm', '.m...']
const SIDE_ = ['m...', '.mmm']
const SIDE_OPEN = ['mmmm', '.dww', '..tt']

function face(ink: Ink, look: Look, k: Kin<Squirrel, Living>, p: Paper) {
  const head = k.frames.head
  const spec = specs.get(ink)!
  const seen = eyes(p, k, head, { ...spec, at: look.eye.at, w: look.eye.w, h: look.eye.h, side: 0.86, ridge: look.head[0] * 0.95 }, k.o.seen)
  cheeks(p, seen, ink.blush, look.eye.w > 4 ? 3 : 2, look.eye.w > 4 ? 2 : 1)
  if (faceView(head).view === 3) return
  const [mf, mu, mrf, , mru] = look.muzzle
  place(head, mf + mrf * 0.86, 0, mu + mru * 0.55, scratch)
  const s = look.eye.h / 8
  const x = scratch[0] + head.F[0] * 2 * s * round(head)
  const y = scratch[1]
  const mouth = k.face.mouth
  const c = { m: ink.mouth, d: ink.dark, t: ink.tongue, w: ink.tooth }
  const turn = clamp(head.F[0], -1, 1)
  const wide = 2.9 * s
  // A small soft triangle of a nose with a light on it, and the line down to the mouth.
  const nw = 1.35 * s
  p.shapeBy(x - nw - 1, y - 1, x + nw + 1, y + 3 * s, ink.nose, 1, 1, (X, Y) => Math.min(Y - y + 0.55 * s, nw * 1.05 - Math.abs(X - x) - Math.max(0, Y - y) * 1.05))
  p.oval(x - 0.45 * s, y - 0.1 * s, 0.42 * s, 0.24 * s, ink.blush, 0.95)
  const mx = x - turn * 0.6 * s
  p.pen([x, y + 1.1 * s, mx, y + 2.3 * s], 2, 0.24 * s, ink.mouth)
  mouthBy(p, mx, y + 2.3 * s, mouth === 'chew' ? 'flat' : mouth, wide, 3.8 * s, s, c, true, head)
}
const scratch = [0, 0, 0]
const specs = new WeakMap<Ink, Pick<EyeSpec, 'ink'>>()

function design(stage: Stage): Design<Squirrel, Living> {
  const ink = pal()
  const look = LOOKS[stage]
  specs.set(ink, { ink: { K: ink.ink, W: ink.shine, w: ink.shine, c: ink.glow1, C: ink.glow2, white: ink.white, lid: ink.p.of(ink.fur, 3) } })
  const n = NODES[stage]
  const seg = look.fern.long / (n - 1)
  const stem: number[] = []
  for (let i = 0; i < n; i++) stem.push(-look.fern.back, 0, i * seg)
  const { l, u, long } = look.ear
  const leaf = (side: number): StrandDef => ({
    on: 'ears', rest: [0, l * side, u, 0, (l + 1) * side, u + long / 2, 0, (l + 2) * side, u + long], k0: 520, k1: 300, damp: 8, drag: 6, weight: 0, flap: 0.5,
  })
  return {
    pal: ink.p,
    size: look.size,
    plan: squirrel(look.build),
    strands: [{ on: 'tail', rest: stem, k0: 460, k1: stage === 'grown' ? 95 : 190, damp: 7, drag: 2.6, weight: 0, flap: 0.5 }, leaf(-1), leaf(1)],
    make: (k) => {
      k.frames.ears = frame()
      const [lx, lz] = lightFrom(k.sense)
      const limp = limpHere(k.sense)
      return {
        limp, water: 1 - limp * 0.8, lx: stage === 'grown' ? 0 : lx, lz: stage === 'grown' ? SOUTH : lz, side: -k.near, pop: s0(), minute: k.sense.minute,
        drop: 0, dropIn: 2, nut: [0, -10, 0], seen: [], q: new Float64Array(12), held: [],
      }
    },
    step: step(look),
    draw: (paper, k) => draw(ink, look, k, paper),
  }
}

export const pip: Family = {
  subject: 'Plants',
  small: 'Fernip',
  young: 'Fernip',
  grown: 'Frondolin',
  reading: 'Its fern stands up while water reaches the leaves, and hangs when they get too little.',
  late: [
    'A pale line of water climbs from the root. Leaflets stand up one after another as it reaches them.',
    'It is the water inside that holds a soft leaf up. A leaf that hangs can stand again after rain.',
    'The young fern leans to the Sun from morning to evening. The grown one takes many days, so it leans to the south, where most light comes from.',
    'A new fern leaf is rolled up like a snail shell and unrolls as it grows.',
    'Ferns have no seeds. The brown dots under the leaves hold spores, which are as fine as dust.',
    'Squirrels bury more acorns than they find again. Some of those grow into oak trees.',
  ],
  design,
}
