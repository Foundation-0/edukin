/**
 * Rock as it breaks: solid blocks with flat sides, painted to a small picture of their own that is kept.
 *
 * A `Block` is a bed or a piece of one: a many-sided thing with an outline at its foot and one at its top. A hard bed
 * stands as a cliff, a soft one leans back as a slope. Every flat side has one light. The picture of a whole hill is
 * worked out once for each way it stands and is then only laid on the paper (`lay`), so a hill that walks costs little.
 */
import { CP, SP, clamp } from './math'
import type { Frame, Paper, PartOpts } from './paper'

export interface Block {
  /** Height of its foot and of its top in the frame. */
  u0: number
  u1: number
  /** f, l pairs all round, at the foot and at the top: the same number of corners. */
  foot: Float64Array
  at: Float64Array
  n: number
}

/** One pixel of a block: on its top (`row` below 0) or on a side, `row` px under the edge of a side `deep` px high. */
export interface Bit {
  /** On the picture, from the origin of the frame. */
  x: number
  y: number
  row: number
  deep: number
  /** Px along the foot of the bed, so that it turns with it; on the top: where that is, f and l. */
  s: number
  f: number
  l: number
  /** Which flat side, and how far along it, 0 to 1. */
  side: number
  along: number
  /** The light on it, its ramp, and a fixed colour if it has one. */
  t: number
  ramp: number
  fix: number
}

/** The room a picture is made in, and where the origin of the frame is. */
const W = 112
const H = 104
const OX = 56
const OY = 76
const ramps = new Uint8Array(W * H)
const tones = new Float32Array(W * H)
const fixes = new Uint8Array(W * H)
const bit: Bit = { x: 0, y: 0, row: 0, deep: 1, s: 0, f: 0, l: 0, side: 0, along: 0, t: 0, ramp: 0, fix: 0 }

export interface Sheet {
  x: number
  y: number
  w: number
  h: number
  /** The ramp and one more; 0 is nothing. */
  ramp: Uint8Array
  tone: Float32Array
  fix: Uint8Array
  /** Its outline, x and y, in the frame. */
  line: Float64Array
  n: number
  /** The depth of its middle, and how that goes with y. */
  z: number
}

// The light of the valley: from the upper left, a little in front.
const LX = -0.4989
const LY = -0.6785
const LZ = 0.5388

export class Hill {
  private kept: { key: string; sheet: Sheet }[] = []
  constructor(private readonly most: number) {}

  /** The picture for this key: the one that is kept, or a new one from `make`. */
  sheet(key: string, make: (h: Hill) => void): Sheet {
    const at = this.kept.findIndex((k) => k.key === key)
    if (at >= 0) {
      const [hit] = this.kept.splice(at, 1)
      this.kept.push(hit)
      return hit.sheet
    }
    ramps.fill(0)
    make(this)
    const sheet = cut()
    if (this.kept.length >= this.most) this.kept.shift()
    this.kept.push({ key, sheet })
    return sheet
  }

  /**
   * One block, over all that was painted before it. `fr` places it, `lit` says how it looks to the light (the same frame
   * before it was seen from lower down).
   */
  block(b: Block, fr: Frame, lit: Frame, ramp: number, paint: (b: Bit) => void) {
    const { F, L, U } = fr
    const { n, foot, at, u0, u1 } = b
    const X = (p: Float64Array, i: number, u: number) => p[i * 2] * F[0] + p[i * 2 + 1] * L[0] + u * U[0]
    const Y = (p: Float64Array, i: number, u: number) => p[i * 2] * F[1] + p[i * 2 + 1] * L[1] + u * U[1]
    let round = 0
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const long = Math.hypot(foot[j * 2] - foot[i * 2], foot[j * 2 + 1] - foot[i * 2 + 1])
      const ax = X(at, i, u1)
      const ay = Y(at, i, u1)
      const bx = X(at, j, u1)
      const by = Y(at, j, u1)
      const cx = X(foot, j, u0)
      const cy = Y(foot, j, u0)
      const dx = X(foot, i, u0)
      const dy = Y(foot, i, u0)
      // Is this side turned to us?
      if ((cx - ax) * (dy - by) - (cy - ay) * (dx - bx) < -0.01) {
        const df = foot[j * 2] - foot[i * 2]
        const dl = foot[j * 2 + 1] - foot[i * 2 + 1]
        const ef = (at[i * 2] + at[j * 2] - foot[i * 2] - foot[j * 2]) / 2
        const el = (at[i * 2 + 1] + at[j * 2 + 1] - foot[i * 2 + 1] - foot[j * 2 + 1]) / 2
        const h = u1 - u0
        const light = shine(lit, dl * h, -df * h, df * el - dl * ef)
        const deep = Math.max(1, Math.round((h * -U[1])))
        bit.side = i
        bit.deep = deep
        const wall = (s: number, v: number) => {
          bit.row = Math.min(deep - 1, Math.max(0, Math.floor(v * deep)))
          bit.s = round + s * long
          bit.along = s
          bit.f = 0
          bit.l = 0
          bit.t = light
          bit.ramp = ramp
          bit.fix = 0
          paint(bit)
        }
        three(ax, ay, 0, 0, bx, by, 1, 0, cx, cy, 1, 1, wall)
        three(ax, ay, 0, 0, cx, cy, 1, 1, dx, dy, 0, 1, wall)
      }
      round += long
    }
    if (-U[1] <= 0 && U[2] <= 0) return
    const light = shine(lit, 0, 0, 1)
    bit.side = -1
    bit.deep = 1
    const top = (f: number, l: number) => {
      bit.row = -1
      bit.s = 0
      bit.f = f
      bit.l = l
      bit.t = light
      bit.ramp = ramp
      bit.fix = 0
      paint(bit)
    }
    for (let i = 1; i + 1 < n; i++) three(X(at, 0, u1), Y(at, 0, u1), at[0], at[1], X(at, i, u1), Y(at, i, u1), at[i * 2], at[i * 2 + 1], X(at, i + 1, u1), Y(at, i + 1, u1), at[i * 2 + 2], at[i * 2 + 3], top)
  }

  /** Whether a pixel is there, and one by hand: a ramp and its light, or a fixed colour. Only on what is there. */
  on = (x: number, y: number) => {
    const i = (y + OY) * W + x + OX
    return x > -OX && x < W - OX && y > -OY && y < H - OY && ramps[i] > 0
  }
  dot(x: number, y: number, ramp: number, t: number, fix = 0) {
    if (!this.on(x, y)) return
    const i = (y + OY) * W + x + OX
    ramps[i] = ramp + 1
    tones[i] = t
    fixes[i] = fix
  }
  bump(x: number, y: number, t: number) {
    if (this.on(x, y)) tones[(y + OY) * W + x + OX] += t
  }
}

/** How a flat side is lit, by the way it looks: its top light, its left sides fair, its right sides dark. */
function shine(fr: Frame, f: number, l: number, u: number): number {
  const { F, L, U } = fr
  const x = f * F[0] + l * L[0] + u * U[0]
  const y = f * F[1] + l * L[1] + u * U[1]
  const z = f * F[2] + l * L[2] + u * U[2]
  const n = Math.hypot(x, y, z) || 1
  return 0.42 + (0.55 * (x * LX + y * LY + z * LZ)) / n
}

/** Fills a triangle: every pixel whose middle is in it. `p` and `q` go evenly from corner to corner. */
function three(ax: number, ay: number, ap: number, aq: number, bx: number, by: number, bp: number, bq: number, cx: number, cy: number, cp: number, cq: number, put: (p: number, q: number) => void) {
  const all = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
  if (Math.abs(all) < 1e-6) return
  const k = 1 / all
  const x0 = Math.max(-OX + 1, Math.floor(Math.min(ax, bx, cx)))
  const x1 = Math.min(W - OX - 2, Math.ceil(Math.max(ax, bx, cx)))
  const y0 = Math.max(-OY + 1, Math.floor(Math.min(ay, by, cy)))
  const y1 = Math.min(H - OY - 2, Math.ceil(Math.max(ay, by, cy)))
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5
      const py = y + 0.5
      const a = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * k
      const b = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * k
      const c = 1 - a - b
      if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue
      bit.x = x
      bit.y = y
      put(a * ap + b * bp + c * cp, a * aq + b * bq + c * cq)
      const i = (y + OY) * W + x + OX
      ramps[i] = bit.ramp + 1
      tones[i] = bit.t
      fixes[i] = bit.fix
    }
}

/** Cuts out what was painted, and finds the line round it. */
function cut(): Sheet {
  let x0 = W
  let y0 = H
  let x1 = 0
  let y1 = 0
  for (let y = 0; y < H; y++)
    for (let x = 0, i = y * W; x < W; x++, i++)
      if (ramps[i]) {
        if (x < x0) x0 = x
        if (x + 1 > x1) x1 = x + 1
        if (y < y0) y0 = y
        y1 = y + 1
      }
  if (x1 <= x0) return { x: 0, y: 0, w: 0, h: 0, ramp: new Uint8Array(0), tone: new Float32Array(0), fix: new Uint8Array(0), line: new Float64Array(0), n: 0, z: 0 }
  const w = x1 - x0
  const h = y1 - y0
  const ramp = new Uint8Array(w * h)
  const tone = new Float32Array(w * h)
  const fix = new Uint8Array(w * h)
  const left: number[] = []
  const right: number[] = []
  for (let y = 0; y < h; y++) {
    let a = -1
    let b = -1
    let last = 0
    const from = (y + y0) * W + x0
    for (let x = 0; x < w; x++)
      if (ramps[from + x]) {
        if (a < 0) a = x
        b = x + 1
      }
    if (a < 0) {
      a = left[left.length - 1] ?? 0
      b = a + 1
    }
    for (let x = a; x < b; x++) {
      // A hole between two crags takes what is beside it.
      if (ramps[from + x]) last = from + x
      ramp[y * w + x] = ramps[last] || 1
      tone[y * w + x] = tones[last]
      fix[y * w + x] = fixes[last]
    }
    left.push(a)
    right.push(b)
  }
  // Down the right side and up the left one, corner by corner.
  const line: number[] = []
  const X = x0 - OX
  const Y = y0 - OY
  for (let y = 0; y < h; y++) {
    if (!y || right[y] !== right[y - 1]) line.push(right[y] + X, y + Y)
    if (y === h - 1 || right[y] !== right[y + 1]) line.push(right[y] + X, y + 1 + Y)
  }
  for (let y = h - 1; y >= 0; y--) {
    if (y === h - 1 || left[y] !== left[y + 1]) line.push(left[y] + X, y + 1 + Y)
    if (!y || left[y] !== left[y - 1]) line.push(left[y] + X, y + Y)
  }
  return { x: X, y: Y, w, h, ramp, tone, fix, line: Float64Array.from(line), n: line.length / 2, z: 0 }
}

const moved: number[] = []
/** Lays a picture on the paper as one part, its frame at `o`. `reach`: how far its front is before its middle, px on the ground. */
export function lay(paper: Paper, s: Sheet, o: readonly [number, number, number], reach: number, opts: Omit<PartOpts, 'tint'>) {
  if (!s.n) return
  const [ox, oy, oz] = [Math.round(o[0]), Math.round(o[1]), o[2]]
  moved.length = 0
  for (let i = 0; i < s.n; i++) moved.push(s.line[i * 2] + ox, s.line[i * 2 + 1] + oy)
  const { x, y, w, h, ramp, tone, fix } = s
  paper.part({ k: 0.4, thin: true, ghost: true, ...opts, tint: (p) => {
    const i = clamp(p.y - oy - y, 0, h - 1) * w + clamp(p.x - ox - x, 0, w - 1)
    if (!ramp[i]) return
    p.ramp = ramp[i] - 1
    p.t = tone[i]
    p.fix = fix[i]
  } })
  // It lies as deep as its front, for the water line.
  const slope = -SP / CP
  paper.flat(moved, s.n, oz + reach * CP + slope * (oy + y + h / 2 - (o[1] + reach * SP)), 1, 0, slope)
}
