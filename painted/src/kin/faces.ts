/**
 * Faces, painted by hand on whole pixels. The cast has one kind of eye: tall and dark, one white glint at the upper
 * left (the light of the valley), and a glow in the colour of its subject in the lower third. Where they lie is what a hand
 * that draws would do, and not what a camera sees: see `layEyes`.
 */
import { CP, SP, clamp, mix, smooth } from './math'
import type { Frame, Paper } from './paper'
import type { Kin } from './types'

type Map_ = readonly string[]
// K the dark of the eye, W the glint, w a small second glint, c the deep glow, C the bright glow.
const EYES: Record<number, Record<number, Map_>> = {
  8: {
    6: ['.KKKK.', 'KWWKKK', 'KWWKKK', 'KKKKKK', 'KKKKwK', 'KKccCK', 'KcCCCK', '.KKKK.'],
    5: ['.KKK.', 'KWWKK', 'KWWKK', 'KKKKK', 'KKKwK', 'KccCK', 'KcCCK', '.KKK.'],
    4: ['.KK.', 'KWWK', 'KWWK', 'KKKK', 'KKKK', 'KccK', 'KCCK', '.KK.'],
    3: ['.K.', 'KWK', 'KWK', 'KKK', 'KKK', 'KcK', 'KCK', '.K.'],
  },
  7: {
    6: ['.KKKK.', 'KWWKKK', 'KWWKKK', 'KKKKKK', 'KKccCK', 'KcCCCK', '.KKKK.'],
    5: ['.KKK.', 'KWWKK', 'KWWKK', 'KKKKK', 'KKcCK', 'KcCCK', '.KKK.'],
    4: ['.KK.', 'KWWK', 'KWWK', 'KKKK', 'KccK', 'KCCK', '.KK.'],
    3: ['.K.', 'KWK', 'KWK', 'KKK', 'KcK', 'KCK', '.K.'],
  },
  6: {
    5: ['.KKK.', 'KWWKK', 'KWWKK', 'KKKcK', 'KcCCK', '.KKK.'],
    4: ['.KK.', 'KWWK', 'KWKK', 'KKcK', 'KcCK', '.KK.'],
    3: ['.K.', 'KWK', 'KWK', 'KKK', 'KCK', '.K.'],
  },
  5: {
    4: ['.KK.', 'KWKK', 'KWKK', 'KcCK', '.KK.'],
    3: ['.K.', 'KWK', 'KWK', 'KCK', '.K.'],
  },
}
const SHUT: Record<number, Map_> = {
  6: ['K....K', '.KKKK.'], 5: ['K...K', '.KKK.'], 4: ['K..K', '.KK.'], 3: ['K.K', '.K.'],
}
const GLAD: Record<number, Map_> = {
  6: ['.KKKK.', 'KK..KK', 'K....K'], 5: ['.KKK.', 'KK.KK', 'K...K'], 4: ['.KK.', 'K..K', 'K..K'], 3: ['.K.', 'K.K'],
}

/** Puts a small map of letters on what is there. `flip`: the other way round. `mine`: only on the part just painted. */
export function stamp(p: Paper, x: number, y: number, rows: Map_, ink: Readonly<Record<string, number>>, flip = false, mine = true) {
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j]
    for (let i = 0; i < row.length; i++) {
      const c = ink[row[flip ? row.length - 1 - i : i]]
      if (c && (!mine || p.mine(x + i, y + j))) p.dot(x + i, y + j, c)
    }
  }
}

export interface EyeSpec {
  /** The middle of the eye on the head: forward, out, up. */
  at: readonly [number, number, number]
  /** The same place forward when the head is seen from the side, as a part of `at[0]` (0.68): there is face in front of the eye, and behind it. */
  side?: number
  /** How far forward the bridge between the two eyes stands, px (1.25 of `at[0]`): the far eye slides behind it. */
  ridge?: number
  /** Seen from above, the near side of a head lies lower on the paper than its middle. So much of that is left for both eyes, seen from the side (0.1). */
  drop?: number
  /** For eyes on two round bumps: their middle, and how big they are. Each eye stays on its own. */
  bump?: readonly [number, number, number, number]
  /** How big it is when it looks at us. Heights 5 to 8, widths up to 6 (4 for height 5). */
  w: number
  h: number
  /** Hair that parts at the back of its head, seen when it looks away. For those with a coat, not for a bald one. */
  nape?: boolean
  /** Colours: the dark of it, glint, glow deep and bright, the white it shows as it looks aside, its shut lid. */
  ink: { K: number; W: number; w: number; c: number; C: number; white: number; lid: number }
}

/** The places the two eyes had in the last picture, for what sits round them (cheeks, brows). */
export interface Seen {
  x: number
  y: number
  w: number
  h: number
  /** -1 its left, 1 its right; whether that is outward to the right of the picture. */
  side: number
  right: boolean
  /** How much of it there is, 1 to 0: it goes away little by little, as it turns out of sight. */
  a: number
}

/**
 * The back of a head is not a plain ball: where the hair parts at the nape there is a small dark cleft, with light on both
 * sides of it. Only light and shade, so it suits every coat. Drawn by `eyes` when a head looks away from us (`nape` of its spec).
 */
function nape(p: Paper, fr: Frame, e: EyeSpec) {
  const [f, , u] = e.at
  const at = (i: 0 | 1) => fr.o[i] - f * 0.96 * fr.F[i] + (u - e.h * 0.3) * fr.U[i]
  const x = Math.round(at(0) - 0.5)
  const y = Math.round(at(1))
  const big = e.h > 6
  const put = (dx: number, dy: number, v: number) => p.mine(x + dx, y + dy) && p.bump(x + dx, y + dy, v)
  for (const s of [-1, 1]) {
    for (let j = 0; j < (big ? 4 : 3); j++) {
      const i = s * (j + 1)
      put(i, -j, -0.24)
      put(i, 1 - j, -0.24)
      if (j) put(i, -1 - j, 0.16)
    }
  }
  for (let j = 0; j < (big ? 3 : 2); j++) put(0, j, -0.24)
}

const { hypot: hyp } = Math
/** So much of its hollow an eye fills, and so much farther out it sits: small and wide apart is young and calm. */
const EYE = 0.72
const WIDE = 1.06

/**
 * How far a head is turned: `psi` from quite to us (0) over the side (PI/2) to away (PI), `c` and `s` its sine and cosine, and
 * `d` whether it looks to the right (1) or to the left (-1). Nod and tilt do not count.
 */
export function turned(fr: Frame): { psi: number; c: number; s: number; d: 1 | -1 } {
  const z = fr.F[1] * SP + fr.F[2] * CP
  const h = hyp(fr.F[0], z) || 1
  const c = Math.abs(fr.F[0]) / h
  return { psi: Math.atan2(c, z / h), c, s: z / h, d: fr.F[0] >= 0 ? 1 : -1 }
}
/** How far the picture of a face has gone over from the front to the side, 0 to 1: for nose, mouth and all that is drawn otherwise there. */
export const aside = (fr: Frame) => {
  const { psi } = turned(fr)
  return smooth((psi - 0.62) / 0.62)
}
/** How far what lies in the middle of a face (nose, lips) has gone out of sight, 0 to 1, as the head turns on from the side to away. */
export const round = (fr: Frame) => smooth((turned(fr).psi - 1.62) / 0.28)
/** How much lower the right end of a line across the face lies for each px it is long, because the head is held aslant. */
function slant(fr: Frame, s: number): number {
  const up = fr.L[2] * SP - fr.L[1] * CP
  return (up * CP * s) / (s * s + 0.15 * (1 - s * s))
}

/** Where the eyes of a face lie on the paper, before anybody looks at its outline: x, y, width and height of the far one, then of the near one. */
export interface Lie {
  x: [number, number]
  y: [number, number]
  w: [number, number]
  h: number
}
const lie: Lie = { x: [0, 0], y: [0, 0], w: [0, 0], h: 0 }
/**
 * A face is laid as one draws it, and not as a camera sees it. Both eyes lie on one line, level with the tilt of the head,
 * though the far one is farther up the slope of the picture. As the head turns the far one grows narrow, comes to the
 * bridge of the nose and goes behind it; the near one moves back, until there is face on both sides of it. Then, as the head
 * turns away from us, that one goes round the front of the face.
 */
export function layEyes(fr: Frame, e: Pick<EyeSpec, 'at' | 'w' | 'h' | 'side' | 'drop' | 'bump'>): Lie {
  const { psi, s, d } = turned(fr)
  const { o, F, U } = fr
  const a = e.at[1] * WIDE
  const u = e.at[2] - e.h * 0.05
  const side = smooth((psi - 0.55) / 0.8)
  const f = e.at[0] * mix(1, e.side ?? 0.68, side)
  const wide = e.w * EYE
  const h = (lie.h = e.h * EYE)
  // It closes evenly while the head turns on, not all at once.
  const near = clamp((GONE - psi) / 0.53, 0, 1)
  // On a bump it is seen longer than behind the bridge of a nose.
  lie.w[0] = wide * mix(1, 0.74, smooth(psi / 0.8)) * (1 - (e.bump ? smooth((psi - 0.9) / 0.42) : smooth((psi - 0.74) / 0.38)))
  lie.w[1] = Math.max(wide * mix(1, 0.86, side), h * 0.56, 4 * EYE) * near
  const x = o[0] + u * U[0]
  const mid = x + f * F[0]
  const y = o[1] + f * F[1] + u * U[1] + a * SP * (e.drop ?? 0.1) * side
  const m = slant(fr, s)
  lie.x[0] = x + e.at[0] * F[0] + d * a * s
  lie.x[1] = mid - d * a * s + (e.bump ? 0 : d * a * 0.6 * (1 - near))
  for (const i of [0, 1] as const) lie.y[i] = y + m * (lie.x[i] - mid)
  // With its head held aslant the far one would come down on its nose, and be one dark spot with it.
  if (!e.bump) lie.y[0] = Math.min(lie.y[0], lie.y[1] + h * mix(0.5, 0.06, smooth((psi - 0.2) / 0.3)))
  return lie
}
/** So far turned, radians, no eye is seen any more. */
const GONE = 2.15

/** Narrower than this part of what it is from the front, the far eye is not painted, and so the last one of a head that turns away. */
const LEAST = 0.48
const LAST = 0.41

/** How far the part at hand reaches from a place to one side (`way`), in the rows from y - r to y + r: the least of them. World px, 0 if it is not there at all. */
function reach(p: Paper, x: number, y: number, r: number, way: number): number {
  let least = 40
  for (let j = -1; j <= 1; j++) {
    let n = 0
    while (n < least && p.mine(x + way * n - 0.5, y + j * r - 0.5)) n += 0.5
    if (n < least) least = n
  }
  return least
}

export function eyes(p: Paper, k: Kin, fr: Frame, e: EyeSpec, out: Seen[] = []): Seen[] {
  out.length = 0
  const open = k.blink > 0.02 ? 0 : clamp(k.open.x, 0, 1)
  const words = p.pal.words
  const ink = e.ink
  const mix3 = (a: number, b: number, t: number) => {
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const ch = (q: number) => Math.round(((a >> q) & 255) * (1 - t) + ((b >> q) & 255) * t) << q
    return (ch(0) | ch(8) | ch(16) | 0xff000000) >>> 0
  }
  const { s, c, d } = turned(fr)
  const { x: X, y: Y, w: W } = layEyes(fr, e)
  const tall = lie.h
  /** The bridge of its nose at the height of its eyes. */
  const ridge = fr.o[0] + (e.at[2] * fr.U[0]) + (e.ridge ?? e.at[0] * 1.25) * fr.F[0]
  // The farther one first.
  for (const i of [0, 1] as const) {
    let w = W[i]
    const near = i === 1
    const least = (near ? LAST : LEAST) * e.w * EYE
    if (w < least) continue
    // Outward: from the nose to the ear.
    const way = near ? -d : d
    let cx = X[i]
    let cy = Y[i]
    // Between what it may lie: inward the bridge, or enough face in front of it, and outward the outline.
    let inner: number
    let outer: number
    if (e.bump) {
      const [f, l, u, r] = e.bump
      const x = fr.o[0] + f * fr.F[0] + u * fr.U[0] + way * l * WIDE * s
      const y = fr.o[1] + f * fr.F[1] + u * fr.U[1] + slant(fr, s) * way * l * s
      // It lies in the round of its bump, up and down as well: each eye belongs to its own.
      const room = Math.max(0, r - 0.5 - tall / 2)
      cy = clamp(cy, y - room, y + room)
      const half = Math.sqrt(Math.max(0, r * r - (Math.abs(cy - y) + tall * 0.3) ** 2)) - 0.4
      inner = x - way * half
      outer = x + way * half
    } else {
      // From a place that is surely on the face.
      let from = near ? cx : ridge - d * 1.5
      const r = tall * 0.3
      for (let n = 0; near && n < 6 && reach(p, from, cy, r, d) < 1.5; n++) from -= d * 0.5
      outer = from + way * (reach(p, from, cy, r, way) - (near ? 1.2 : 1))
      inner = near ? (s > 0 ? ridge - d * 0.5 : 1e3 * d) : ridge + d * 0.5
      if (near && c > 0.4) {
        const front = from + d * (reach(p, from, cy, r, d) - mix(1.2, 1.9, clamp(w / (e.w * EYE), 0, 1)))
        if (d * front < d * inner) inner = front
      }
    }
    const room = (outer - inner) * way
    if (room < least) continue
    w = Math.min(w, room)
    cx = way * clamp(way * cx, way * inner + w / 2, way * outer - w / 2)
    cx = Math.round(cx * 4) / 4
    cy = Math.round(cy * 4) / 4 + (open > 0.4 && !k.face.glad ? k.gazeY * 0.75 : 0)
    // A narrow one is less tall, and the last of it fades.
    const h = tall * (0.62 + 0.38 * smooth(w / (e.w * EYE * 0.55)))
    const a = smooth((w - least) / (0.24 * e.w * EYE) + 0.66)
    const right = way > 0
    out.push({ x: cx - w / 2, y: cy - h / 2, w, h, side: near ? d : -d, right, a })
    const rx = w / 2
    const ry = h / 2
    const lash = Math.max(0.42, h * 0.07) * Math.min(1, 0.4 + w / h)
    if (k.face.glad || open < 0.3) {
      // A bow, up for joy, down for sleep.
      const d = k.face.glad ? -1 : 1
      const pts: number[] = []
      for (let i = 0; i <= 10; i++) {
        const a = (i / 10) * 2 - 1
        pts.push(cx + a * rx * 1.02, cy + ry * 0.22 + d * (1 - a * a) * ry * 0.42 * Math.min(1, w / (h * 0.62)))
      }
      p.pen(pts, 11, lash * 1.5, ink.K, 1, 0.5, a)
      continue
    }
    // A warm dark, and in it one soft round of colour, laid flat.
    const K = mix3(words[ink.K], words[ink.lid], 0.16)
    const c1 = mix3(words[ink.c], K, 0.1)
    const P = 2.1
    const inside = (X: number, Y: number) => (1 - Math.pow(Math.pow(Math.abs(X - cx) / rx, P) + Math.pow(Math.abs(Y - cy) / ry, P), 1 / P)) * Math.min(rx, ry)
    p.shapeBy(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (X, Y) => {
      const v = (Y - cy) / ry
      const u = (X - cx) / rx
      return mix3(K, c1, smoother((0.92 - Math.hypot(u, (v - 0.32) * 1.15)) / 0.5))
    }, a, 1, inside)
    // The upper lid is a stroke of the pen, a little longer at its outer end.
    const lid: number[] = []
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * (1.04 + (0.92 * i) / 12)
      const o = right ? i / 12 : 1 - i / 12
      lid.push(cx + Math.cos(a) * rx * (1.02 + 0.1 * o * o), cy + Math.sin(a) * ry * 1.0 - 0.02 * h + o * o * 0.02 * h)
    }
    p.pen(lid, 13, lash * 0.8, ink.K, 1, 0.6, 0.85 * a)
    // One small light, where the sky is. In a narrow eye it would be all there is of it, and look blind: there it goes out.
    const g = clamp((w / (e.w * EYE) - 0.46) / 0.14, 0, 1)
    if (g > 0) p.oval(cx - rx * 0.24 + k.gazeX * 0.25, cy - ry * 0.36, Math.min(rx * 0.42, Math.max(0.42, rx * 0.27)), Math.max(0.42, ry * 0.21), ink.W, 0.92 * a * g)
    if (open < 0.75) {
      // It hangs as skin does, lower in its middle and a little lower at the outer end: tired and kind, never cross.
      const low = cy - ry + h * (0.14 + (1 - clamp(open, 0.3, 0.75)) * 0.42)
      const deep = h * 0.17
      const edge = (u: number) => low + deep * (1 - u * u) + 0.06 * h * (right ? u : -u)
      p.shapeBy(cx - rx - 1, cy - ry - 1, cx + rx + 1, low + deep + 1, ink.lid, a, 1, (X, Y) => Math.min(inside(X, Y) + 0.4, edge((X - cx) / rx) - Y))
      const bow: number[] = []
      for (let i = 0; i <= 8; i++) bow.push(cx + (i / 4 - 1) * rx * 1.05, edge(i / 4 - 1))
      p.pen(bow, 9, lash * 0.9, ink.K, 1, 0.4, a)
    }
  }
  return out
}
const smoother = (t: number) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t))

/** Warmth under the outer corner of each eye: a soft round of the brush. */
export function cheeks(p: Paper, list: readonly Seen[], c: number, wide = 3, tall = 2, down = 1) {
  for (const s of list) {
    const x = s.right ? s.x + s.w * 0.82 : s.x + s.w * 0.18
    // On the far side there is less of it, as there is of the eye.
    const v = s.a * Math.min(1, 0.4 + (s.w / s.h) * 0.9)
    p.oval(x, s.y + s.h + tall * 0.42 + (down - 1) * 0.5, wide * 0.8 * v, tall * 0.7, c, 0.42 * s.a, 1, 0, 1.9)
  }
}

/**
 * A mouth by the pen. `x`, `y`: the middle of its lips, under the nose, world px and not whole. `w` is half of its width seen from
 * the front, `long` how far it runs back seen from the side, and `s` how large the face is (1 for a grown one). `fr` is
 * the frame of the head. As it turns the far half of the mouth goes round the muzzle, until only the near one is left. Of `ink`, `m` is the line, `d` the dark in it, `t` the tongue and `w` two small teeth. `two`: two bows that meet
 * under a nose.
 */
export function mouthBy(p: Paper, x: number, y: number, kind: string, w: number, long: number, s: number, ink: { m: number; d: number; t: number; w: number }, two: boolean, fr: Frame) {
  const r = Math.max(0.3, 0.27 * s)
  const turn = clamp(fr.F[0], -1, 1)
  const t = Math.abs(turn)
  /** 0 as from the front, 1 as from the side. */
  const q = aside(fr)
  long *= 1 - 0.75 * round(fr)
  // Seen from the side it runs back along the muzzle, up or down as the head is held; held aslant, it lies aslant.
  const lean = (fr.F[1] / Math.max(0.5, t)) * Math.sign(turn) * q * 0.8 + slant(fr, turned(fr).s) * (1 - q)
  const near = mix(w * (1 + 0.3 * t), long, q)
  const far = Math.max(0.3, w * (1 - 0.4 * t) * (1 - q))
  const L = turn < 0 ? far : near
  const R = turn < 0 ? near : far
  if (kind === 'o') {
    const at = x - Math.sign(turn) * long * 0.24 * q
    const d = y + mix(w * 0.35, long * 0.1, q)
    const rx = mix(w * 0.42, long * 0.16, q)
    const ry = mix(w * 0.5, long * 0.22, q)
    p.oval(at, d, rx + r, ry + r, ink.m)
    p.oval(at, d, rx, ry, ink.d)
    return
  }
  if (kind === 'open') {
    // From the side a wedge: closed at its corner under the eye, open in front.
    const h = mix(w * 0.98, long * 0.62, q)
    // Its teeth stay in the middle of what is seen of it.
    const mid = x + ((R - L) / 2) * 0.8
    const wide = mix(w, long, q)
    const deep = (X: number, Yy: number) => {
      const Y = Yy - (X - x) * lean
      const u = (X - x) / (X < x ? L : R)
      const v = 1 - u * u
      if (v <= 0) return -1
      const top = y - 0.12 * w * v + (two ? 0.22 * w * Math.max(0, 1 - Math.abs(u) * 2.6) * (1 - q) : 0)
      return Math.min(Y - top, y + h * Math.sqrt(v) - Y, (1 - Math.abs(u)) * w)
    }
    const box = [x - L - 1, y - 1 - Math.abs(lean) * near, x + R + 1, y + h + 1 + Math.abs(lean) * near] as const
    const tx = x - Math.sign(turn) * long * 0.3 * q
    p.shapeBy(...box, ink.m, 1, 1, (X, Y) => deep(X, Y) + r * 0.7)
    p.shapeBy(...box, ink.d, 1, 1, deep)
    p.shapeBy(...box, ink.t, 1, 1, (X, Y) => Math.min(deep(X, Y) - 0.1, (1 - hyp((X - tx) / (wide * mix(0.7, 0.5, q)), (Y - y - h * 1.02) / (h * 0.5))) * w * 0.5))
    if (two && q < 0.9) p.shapeBy(...box, ink.w, 1, 1, (X, Y) => Math.min(deep(X, Y), w * 0.34 * (1 - q) - Math.abs(X - mid), y + h * 0.34 - Y))
    return
  }
  const flat = kind === 'flat'
  const deep = mix(w * (flat ? 0.06 : two ? 0.46 : 0.34), long * (flat ? 0.03 : 0.16), q)
  const up = flat ? 0 : mix(w * 0.12, long * 0.14, q)
  for (let i = 0; i <= 12; i++) {
    const u = i / 6 - 1
    // Of the far half only so much as has not gone round the muzzle yet.
    const v = Math.abs(u) * (u < 0 === turn < 0 ? mix(1, far / near, q) : 1)
    // Two small bows that meet under the nose, or one long one.
    const b = two && !flat ? Math.sin(Math.PI * Math.min(1, v * mix(1.02, 1.15, q))) : mix(1 - v * v, Math.sin(Math.PI * Math.min(1, v * 1.15)), q)
    lip[i * 2] = x + u * (u < 0 ? L : R)
    lip[i * 2 + 1] = y + b * deep - v * v * up + (lip[i * 2] - x) * lean
  }
  p.pen(lip, 13, r, ink.m, 1, 0.45)
}
const lip = new Float64Array(26)

/** From where a face is seen, and whether it looks to the right: 0 front, 1 a little aside, 2 side, 3 away: then there is nothing to draw on it. */
export function faceView(fr: Frame): { view: 0 | 1 | 2 | 3; right: boolean } {
  const right = fr.F[0] >= 0
  const a = Math.abs(fr.F[0])
  if (turned(fr).psi > 1.9) return { view: 3, right }
  return { view: a < 0.2 ? 0 : a < 0.86 ? 1 : 2, right }
}
