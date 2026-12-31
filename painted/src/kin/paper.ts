/**
 * The painter: soft volumes to clean world pixels.
 *
 * A picture is a list of parts, painted from the farthest to the nearest. A part is made of balls, limbs and flat
 * shapes, already turned to the camera, that run together softly. For each of its pixels the painter knows how near the
 * surface is and which way it looks, so it can
 *   1. throw a soft shadow, down and to the right, on what is already there,
 *   2. put a line one pixel wide round the part where it passes in front of something,
 *   3. light the part from the upper left,
 *   4. let the design change any pixel (`tint`), knowing where on the body that pixel is.
 * At the end the light is cut into five hard tones, lonely pixels are swept up, and an outline in the colour of its own
 * material goes round the whole.
 *
 * Pictures are kept: if a frame asks for exactly what the last one showed, nothing is painted (`finish` says so).
 */
import { CP, SP } from './math'
import type { Palette } from './palette'
import { FINE } from './fine'

/** A place and three directions, as the camera sees them: x to the right, y down, z toward us. */
export interface Frame {
  o: [number, number, number]
  /** Forward, to its right, and up. */
  F: [number, number, number]
  L: [number, number, number]
  U: [number, number, number]
  /** The nod and the tilt it was drawn with last (`holdHead`). */
  tip?: [number, number]
  /** For a head: the way it is drawn, a step that holds on a little. */
  way?: number
  /** The whole pixel it was put on last (`wholeFrame`). */
  at?: [number, number]
}

/** One pixel of a part, for `tint`. Change `ramp`, `t` or `fix`. */
export interface Spot {
  /** On the paper, from the root of the kin (its middle is at + 0.5), and how near it is. */
  x: number
  y: number
  z: number
  /** Where that is in the frame of the part, and which way the surface looks there. */
  f: number
  l: number
  u: number
  nf: number
  nl: number
  nu: number
  /** How far along the limb or chain it is, 0 to 1. */
  along: number
  /** Height over the ground in the world, px. */
  up: number
  /** The light on it (about 0 to 1), the ramp it has, and a colour that is used as it is (0: none). */
  t: number
  ramp: number
  fix: number
}

export interface PartOpts {
  /** Order: what has more is painted later. Use the depth of its middle, and add what looks right. */
  z: number
  ramp: number
  /** The frame `tint` measures in. */
  frame?: Frame
  /** How softly its shapes run together, px. */
  k?: number
  /** Added to the light; how strong the light is; how much darker it gets toward its foot. */
  bias?: number
  gain?: number
  grad?: number
  /**
   * How much a large part as a whole is lit from its upper left to its lower right, on top of the light on its surface:
   * so that a broad side is not one flat tone. Left out: 0.13 for a part more than 10 px across, less for a smaller one.
   */
  broad?: number
  /** Draw no line where it passes in front of something. */
  bare?: boolean
  /** Draw that line in the ink of another ramp. */
  lineRamp?: number
  /** Always the soft line (the deepest tone and not the ink). */
  soft?: boolean
  /** How far its shadow falls on what is behind it, px (0: none), and how dark that is. */
  shade?: number
  dark?: number
  /** Thin things keep the pixels that stick out of them. */
  thin?: boolean
  /** It has no light and shade: one tone for all. */
  flat?: number
  /** It throws no shadow on the ground. */
  ghost?: boolean
  /** Only its balls do: for a coat with many locks, whose shadow would cost much and show little. */
  locks?: boolean
  /** Nothing below this row (px from the root). */
  floor?: number
  /** Parts with the same number (not 0) are one thing for `mine`: a head and the hair on it. */
  group?: number
  /** It gets no outline against the ground. */
  open?: boolean
  tint?: (s: Spot) => void
  /** Called when it is on the paper: for eyes, marks and lines on top of it. */
  after?: (p: Paper) => void
}

interface Part extends PartOpts {
  from: number
  to: number
  order: number
  key: number
}

const BALL = 0
const LIMB = 1
const FLAT = 2
// The corners of a flat piece on the ground, and where a row cuts its edges.
const flatX: number[] = []
const flatY: number[] = []
const cuts: number[] = []
/** Numbers for each shape. */
const N = 18

// Light from the upper left, a little in front.
const LX = -0.4989
const LY = -0.6785
const LZ = 0.5388

/** The line lies on the side of the shade; toward the light it thins and is gone. (dx, dy): the way to what it goes round. */
const strength = (dx: number, dy: number, m: number) => { const l = Math.hypot(dx, dy); if (l < 0.01) return 0.6; let v = ((0.55 * dx + 0.83 * dy) / l + 0.35) / 0.95; v = v < 0 ? 0 : v > 1 ? 1 : v; return (1 - 0.94 * v * v * (3 - 2 * v)) * Math.min(1, 0.5 + m * 0.14) }
/** Short strokes of a dry brush, laid once: they break the border between two tones. */
const HAIR = new Float32Array(128 * 128)
{
  const d = (x: number, y: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
  const n = (x: number, y: number, m: number) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a: number, b: number) => d(((a % m) + m) % m, ((b % m) + m) % m + m * 7); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v }
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const a = (x + y), b = (x - y); HAIR[y * 128 + x] = (n(a / 16, b / 4, 32) - 0.5) * 0.7 + (n(a / 8 + 5, b / 2, 64) - 0.5) * 0.5 }
}

const half = (x: number) => Math.round(x * 4) / 4
const fine = (x: number) => Math.round(x * 4) / 4

/**
 * What is needed only while one picture is painted. All papers of one size use the same: nothing in it is read again
 * later, and eight kin then need the room of one.
 */
class Scratch {
  readonly tone: Float32Array
  readonly lv: Uint8Array
  readonly hh: Float32Array
  readonly gx: Float32Array
  readonly gy: Float32Array
  readonly al: Float32Array
  readonly in_: Uint16Array
  readonly seen: Uint16Array
  readonly cov: Float32Array
  /** The nearest edge of a flat shape: its distance squared, and the way to it. */
  readonly best: Float32Array | Float64Array
  readonly ex: Float32Array | Float64Array
  readonly ey: Float32Array | Float64Array
  /** How many pixels of a mask there are in a row up to here, and the sum of their places. */
  readonly many: Int32Array
  readonly place: Int32Array
  /** From where to where the part at hand reaches in each row. */
  readonly lo = new Int16Array(8192)
  readonly hi = new Int16Array(8192)
  stamp = 0
  constructor(n: number) {
    this.tone = new Float32Array(n)
    this.lv = new Uint8Array(n)
    this.hh = new Float32Array(n)
    this.gx = new Float32Array(n)
    this.gy = new Float32Array(n)
    this.al = new Float32Array(n)
    this.in_ = new Uint16Array(n)
    this.seen = new Uint16Array(n)
    this.cov = new Float32Array(n)
    const Wide = n < LARGE ? Float64Array : Float32Array
    this.best = new Wide(n)
    this.ex = new Wide(n)
    this.ey = new Wide(n)
    this.many = new Int32Array(n)
    this.place = new Int32Array(n)
  }
}
const scratches = new Map<number, Scratch>()
/** From so many pixels on a sheet is one of the large ones, for whoever is seen from very near: they all share one scratch, however wide and high each of them is. */
const LARGE = 2e5, SHARED = 1.12e6
const scratchOf = (n: number) => {
  if (n >= LARGE) n = Math.max(n, SHARED)
  let s = scratches.get(n)
  if (!s) scratches.set(n, (s = new Scratch(n)))
  return s
}

/** Rounds a drawn outline twice (each corner cut), but leaves what is meant to be a point. */
let ra = new Float64Array(512)
let rb = new Float64Array(512)
function rounded(p: ArrayLike<number>, n: number): [Float64Array, number] {
  for (let i = 0; i < n * 2; i++) ra[i] = p[i]
  for (let pass = 0; pass < 2; pass++) {
    let m = 0
    for (let i = 0; i < n; i++) {
      const a = ((i + n - 1) % n) * 2, b = i * 2, c = ((i + 1) % n) * 2
      const ux = ra[a] - ra[b], uy = ra[a + 1] - ra[b + 1], vx = ra[c] - ra[b], vy = ra[c + 1] - ra[b + 1]
      const cos = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1)
      if (cos > -0.1) { rb[m++] = ra[b]; rb[m++] = ra[b + 1]; continue }
      rb[m++] = ra[b] + ux * 0.25; rb[m++] = ra[b + 1] + uy * 0.25
      rb[m++] = ra[b] + vx * 0.25; rb[m++] = ra[b + 1] + vy * 0.25
    }
    n = m / 2
    const t = ra; ra = rb; rb = t
  }
  return [ra, n]
}

export class Paper {
  readonly n: number
  private readonly scratch: Scratch
  private readonly ramp: Uint8Array
  private readonly tone: Float32Array
  private readonly fix: Uint8Array
  /** 1: a line runs here. */
  private readonly line: Uint8Array
  /** How near what is there is; what part it is. */
  readonly depth: Float32Array
  private readonly who: Uint8Array
  /** The finished colour numbers, 0 for nothing. */
  readonly col: Uint8Array
  private readonly lv: Uint8Array
  // One part at a time.
  private readonly hh: Float32Array
  private readonly gx: Float32Array
  private readonly gy: Float32Array
  private readonly al: Float32Array
  /** The stamp of the part whose own pixel this is. */
  private readonly in_: Uint16Array
  private readonly seen: Uint16Array
  private readonly cov: Float32Array
  private stamp = 0
  now = 0
  /** Raster pixels for one world pixel, for one art pixel, and how wide a line is. */
  readonly S: number
  readonly SS: number
  readonly LW: number
  readonly W0: number
  readonly H0: number
  /** Drawn by hand on top: colour and how much of it. */
  readonly over: Uint32Array
  readonly overA: Float32Array
  private readonly lineCol: Uint32Array
  /** How strong the line is here: gone where the light falls, whole on the side of the shade. */
  private readonly la: Float32Array
  /** The round pen, row by row: how far up or down, and from where to where. */
  private readonly ring: [number, number, number][]

  private shapes = new Float64Array(N * 256)
  private nShapes = 0
  private points = new Float64Array(2048)
  private nPoints = 0
  private parts: Part[] = []
  private nParts = 0
  private order: Part[] = []
  private hash = 0
  private last = 0
  private fresh = true
  // What was painted: the box of the finished picture.
  x0 = 0
  y0 = 0
  x1 = 0
  y1 = 0
  // The box of the part at hand.
  private px0 = 0
  private py0 = 0
  private px1 = 0
  private py1 = 0
  // The same row by row: of the part at hand, and of the whole picture. Slanting things leave half of their box empty.
  private readonly lo: Int16Array
  private readonly hi: Int16Array
  readonly from: Int16Array
  readonly to: Int16Array
  private readonly spot: Spot = { x: 0, y: 0, z: 0, f: 0, l: 0, u: 0, nf: 0, nl: 0, nu: 0, along: 0, up: 0, t: 0, ramp: 0, fix: 0 }

  constructor(
    readonly pal: Palette,
    readonly w = 176 * FINE.art * FINE.ss,
    readonly h = 120 * FINE.art * FINE.ss,
    /** The pixel that is the ground under the kin. */
    readonly ox = 88 * FINE.art * FINE.ss,
    readonly oy = 92 * FINE.art * FINE.ss,
  ) {
    const n = (this.n = w * h)
    this.S = FINE.art * FINE.ss
    this.SS = FINE.ss
    this.art = new Uint32Array(n / (FINE.ss * FINE.ss))
    this.LW = FINE.line * this.S
    this.W0 = w / FINE.ss
    this.H0 = h / FINE.ss
    this.over = new Uint32Array(n)
    this.overA = new Float32Array(n)
    this.lineCol = new Uint32Array(n)
    this.la = new Float32Array(n)
    // Where a line looks for its part: a round pen, a little heavier below and to the right, where the light does not come.
    this.ring = []
    const R = this.LW
    const d = R * 0.22
    for (let y = -Math.ceil(R + 1); y <= R + 1; y++) { let a = 99, b = -99; for (let x = -Math.ceil(R + 1); x <= R + 1; x++) if ((x + d) * (x + d) + (y + d) * (y + d) <= (R + 0.1) * (R + 0.1)) { a = Math.min(a, x); b = x } if (b >= a) this.ring.push([y, a, b]) }
    this.ramp = new Uint8Array(n)
    const s = (this.scratch = scratchOf(n))
    this.tone = s.tone
    this.fix = new Uint8Array(n)
    this.line = new Uint8Array(n)
    this.depth = new Float32Array(n).fill(-1e4)
    this.who = new Uint8Array(n)
    this.col = new Uint8Array(n)
    this.lv = s.lv
    this.hh = s.hh
    this.gx = s.gx
    this.gy = s.gy
    this.al = s.al
    this.in_ = s.in_
    this.seen = s.seen
    this.cov = s.cov
    this.lo = s.lo
    this.hi = s.hi
    this.from = new Int16Array(h).fill(w)
    this.to = new Int16Array(h)
  }

  // ---- asking for shapes ------------------------------------------------------------------------------------------
  begin() {
    this.art.fill(0)
    this.nShapes = 0
    this.nPoints = 0
    this.nParts = 0
    this.hash = 0x811c9dc5
  }
  /** Anything a `tint` or an `after` reads must be told here, or a change of it will not be seen. */
  key(v: number) {
    this.hash = Math.imul(this.hash ^ Math.round(v * 64), 0x01000193)
    this.hash ^= this.hash >>> 13
  }

  /** Begin a part. All shapes after this belong to it. */
  part(o: PartOpts) {
    const p = o as Part
    p.from = p.to = this.nShapes
    p.order = this.nParts
    this.parts[this.nParts++] = p
    this.key(o.z)
    this.key(o.ramp)
    this.key((o.bias ?? 0) * 8)
    if (o.flat !== undefined) this.key(o.flat)
    if (o.floor !== undefined) this.key(o.floor)
    return p
  }

  private shape(kind: number): number {
    if ((this.nShapes + 1) * N > this.shapes.length) {
      const more = new Float64Array(this.shapes.length * 2)
      more.set(this.shapes)
      this.shapes = more
    }
    const at = this.nShapes++ * N
    this.shapes[at] = kind
    this.parts[this.nParts - 1].to = this.nShapes
    return at
  }

  /** A ball with three radii, at a place of a frame. */
  ball(fr: Frame, f: number, l: number, u: number, rf: number, rl = rf, ru = rf) {
    const { o, F, L, U } = fr
    const at = this.shape(BALL)
    const s = this.shapes
    const S = this.S
    const x = half((o[0] + f * F[0] + l * L[0] + u * U[0]) * S)
    const y = half((o[1] + f * F[1] + l * L[1] + u * U[1]) * S)
    const z = half((o[2] + f * F[2] + l * L[2] + u * U[2]) * S)
    rf = fine(rf * S)
    rl = fine(rl * S)
    ru = fine(ru * S)
    const a = rf * rf
    const b = rl * rl
    const c = ru * ru
    // The ball seen flat is an oval; Q holds its shape, and how its depth goes with x and y.
    const xx = a * F[0] * F[0] + b * L[0] * L[0] + c * U[0] * U[0]
    const xy = a * F[0] * F[1] + b * L[0] * L[1] + c * U[0] * U[1]
    const yy = a * F[1] * F[1] + b * L[1] * L[1] + c * U[1] * U[1]
    const xz = a * F[0] * F[2] + b * L[0] * L[2] + c * U[0] * U[2]
    const yz = a * F[1] * F[2] + b * L[1] * L[2] + c * U[1] * U[2]
    const zz = a * F[2] * F[2] + b * L[2] * L[2] + c * U[2] * U[2]
    const det = 1 / Math.max(1e-6, xx * yy - xy * xy)
    const pxx = yy * det
    const pxy = -xy * det
    const pyy = xx * det
    const sx = xz * pxx + yz * pxy
    const sy = xz * pxy + yz * pyy
    s[at + 1] = x
    s[at + 2] = y
    s[at + 3] = z
    s[at + 4] = pxx
    s[at + 5] = pxy
    s[at + 6] = pyy
    s[at + 7] = sx
    s[at + 8] = sy
    s[at + 9] = Math.sqrt(Math.max(0.04, zz - xz * sx - yz * sy))
    s[at + 10] = Math.sqrt(xx)
    s[at + 11] = Math.sqrt(yy)
    s[at + 12] = xx
    s[at + 13] = xy
    s[at + 14] = yy
    s[at + 15] = xz
    s[at + 16] = yz
    s[at + 17] = zz
    this.key(x)
    this.key(y)
    this.key(z)
    this.key(s[at + 9])
    this.key(s[at + 10])
    this.key(s[at + 11])
    this.key(xy)
    this.key(sx * 4)
  }

  /**
   * A limb between two places on the paper, as thick at each end as its radius says. `a0`, `a1`: how far along the
   * whole chain its ends are.
   */
  limb(x0: number, y0: number, z0: number, r0: number, x1: number, y1: number, z1: number, r1: number, a0 = 0, a1 = 1) {
    const at = this.shape(LIMB)
    const s = this.shapes
    const S = this.S
    s[at + 1] = half(x0 * S)
    s[at + 2] = half(y0 * S)
    s[at + 3] = half(z0 * S)
    s[at + 4] = fine(r0 * S)
    s[at + 5] = half(x1 * S)
    s[at + 6] = half(y1 * S)
    s[at + 7] = half(z1 * S)
    s[at + 8] = fine(r1 * S)
    s[at + 9] = a0
    s[at + 10] = a1
    for (let i = 1; i < 9; i++) this.key(s[at + i])
  }
  /** A limb between two places of a frame. */
  bone(fr: Frame, f0: number, l0: number, u0: number, r0: number, f1: number, l1: number, u1: number, r1: number, a0 = 0, a1 = 1) {
    const { o, F, L, U } = fr
    this.limb(
      o[0] + f0 * F[0] + l0 * L[0] + u0 * U[0], o[1] + f0 * F[1] + l0 * L[1] + u0 * U[1], o[2] + f0 * F[2] + l0 * L[2] + u0 * U[2], r0,
      o[0] + f1 * F[0] + l1 * L[0] + u1 * U[0], o[1] + f1 * F[1] + l1 * L[1] + u1 * U[1], o[2] + f1 * F[2] + l1 * L[2] + u1 * U[2], r1, a0, a1,
    )
  }
  /** A smooth tube through places on the paper: x, y, z, r for each. It is cut into `cuts` pieces between two of them. */
  tube(c: ArrayLike<number>, n: number, cuts = 3) {
    cuts *= 2
    const g = (i: number, a: number) => c[(i < 0 ? 0 : i >= n ? n - 1 : i) * 4 + a]
    let x = c[0]
    let y = c[1]
    let z = c[2]
    let r = c[3]
    const all = (n - 1) * cuts
    for (let i = 0; i + 1 < n; i++)
      for (let j = 1; j <= cuts; j++) {
        const t = j / cuts
        const at = (a: number) => {
          const p0 = g(i - 1, a)
          const p1 = g(i, a)
          const p2 = g(i + 1, a)
          const p3 = g(i + 2, a)
          return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
        }
        const nx = at(0)
        const ny = at(1)
        const nz = at(2)
        const nr = Math.max(0.3, at(3))
        this.limb(x, y, z, r, nx, ny, nz, nr, (i * cuts + j - 1) / all, (i * cuts + j) / all)
        x = nx
        y = ny
        z = nz
        r = nr
      }
  }
  /**
   * A flat closed shape on the paper: x, y pairs. It is rounded `round` px in from its edge, and lies at depth `z`,
   * which may slope (`zx`, `zy`).
   */
  flat(raw: ArrayLike<number>, m: number, z: number, round = 2, zx = 0, zy = 0) {
    const [pts, n] = rounded(raw, m)
    const at = this.shape(FLAT)
    const s = this.shapes
    s[at + 1] = this.nPoints
    s[at + 2] = n
    const S = this.S
    s[at + 3] = half(z * S)
    s[at + 4] = round * S
    s[at + 5] = zx
    s[at + 6] = zy
    if (this.nPoints + n * 2 > this.points.length) {
      const more = new Float64Array(this.points.length * 2 + n * 2)
      more.set(this.points)
      this.points = more
    }
    let a = 1e9
    let b = 1e9
    let c = -1e9
    let d = -1e9
    for (let i = 0; i < n; i++) {
      const x = Math.round(pts[i * 2] * S * 4) / 4
      const y = Math.round(pts[i * 2 + 1] * S * 4) / 4
      this.points[this.nPoints++] = x
      this.points[this.nPoints++] = y
      this.key(x)
      this.key(y)
      if (x < a) a = x
      if (x > c) c = x
      if (y < b) b = y
      if (y > d) d = y
    }
    s[at + 7] = a
    s[at + 8] = b
    s[at + 9] = c
    s[at + 10] = d
    // Its slope and middle, so that shapes that slope are lit as they lie.
    s[at + 11] = (a + c) / 2
    s[at + 12] = (b + d) / 2
    this.key(z)
  }

  // ---- painting ---------------------------------------------------------------------------------------------------
  /** Paints what was asked for. False if it is exactly the last picture, which is then still there. */
  finish(force = false): boolean {
    if (this.hash === this.last && !this.fresh && !force) return false
    this.last = this.hash
    this.fresh = false
    const { w } = this
    for (let y = this.y0; y < this.y1; y++) {
      const a = y * w + this.from[y]
      const b = y * w + this.to[y]
      this.from[y] = w
      this.to[y] = 0
      if (b <= a) continue
      this.ramp.fill(0, a, b)
      this.fix.fill(0, a, b)
      this.line.fill(0, a, b)
      this.who.fill(0, a, b)
      this.col.fill(0, a, b)
      this.depth.fill(-1e4, a, b)
      this.overA.fill(0, a, b)
    }
    this.x0 = w
    this.y0 = this.h
    this.x1 = this.y1 = 0
    const list = this.order
    list.length = 0
    for (let i = 0; i < this.nParts; i++) {
      const p = this.parts[i]
      let j = i
      list.push(p)
      while (j > 0 && list[j - 1].z > p.z) {
        list[j] = list[j - 1]
        j--
      }
      list[j] = p
    }
    for (let i = 0; i < list.length; i++) this.paint(list[i], i + 1)
    this.colour(list)
    return true
  }

  /** The part has something in this row, from x0 to before x1. */
  private touch(x0: number, y: number, x1: number) {
    if (x0 < this.px0) this.px0 = x0
    if (y < this.py0) this.py0 = y
    if (x1 > this.px1) this.px1 = x1
    if (y + 1 > this.py1) this.py1 = y + 1
    if (x0 < this.lo[y]) this.lo[y] = x0
    if (x1 > this.hi[y]) this.hi[y] = x1
  }

  /** One value of height joins what the part has there already, softly. */
  private join(i: number, v: number, gx: number, gy: number, a: number, k: number) {
    const { seen, hh, stamp } = this
    if (seen[i] !== stamp) {
      seen[i] = stamp
      hh[i] = v
      this.gx[i] = gx
      this.gy[i] = gy
      this.al[i] = a
      return
    }
    const h = hh[i]
    const d = v - h
    if (d > k) {
      hh[i] = v
      this.gx[i] = gx
      this.gy[i] = gy
      this.al[i] = a
    } else if (d > -k) {
      const t = 0.5 + d / (2 * k)
      hh[i] = (d > 0 ? v : h) + ((k - Math.abs(d)) * (k - Math.abs(d))) / (4 * k)
      this.gx[i] += (gx - this.gx[i]) * t
      this.gy[i] += (gy - this.gy[i]) * t
      if (d > 0) this.al[i] = a
    }
  }

  private raster(p: Part) {
    const { shapes: s, w, h, ox, oy, in_, stamp, seen, hh, gx, gy, al } = this
    const k = Math.max(0.01, (p.k ?? 3) * this.S)
    const many = p.to - p.from > 1 && k > 0.5 * this.S
    const floor = p.floor !== undefined ? Math.min(h - 2, Math.round(p.floor * this.S) + oy) : h - 2
    for (let q = p.from; q < p.to; q++) {
      const at = q * N
      const kind = s[at]
      if (kind === BALL) {
        const cx = s[at + 1] + ox - 0.5
        const cy = s[at + 2] + oy - 0.5
        const cz = s[at + 3]
        const a = s[at + 4]
        const b = s[at + 5]
        const c = s[at + 6]
        const sx = s[at + 7]
        const sy = s[at + 8]
        const deep = s[at + 9]
        const far = many ? 1 + Math.min(0.3, k / (2 * s[at + 11])) : 1
        const far2 = far * far
        const yb = Math.max(2, Math.ceil(cy - s[at + 11] * far))
        const ye = Math.min(floor - 1, Math.floor(cy + s[at + 11] * far))
        for (let y = yb; y <= ye; y++) {
          const dy = y - cy
          // Where this row cuts the oval.
          const m = (-b * dy) / a
          const disc = (far2 - (c - (b * b) / a) * dy * dy) / a
          if (disc < 0) continue
          const r = Math.sqrt(disc)
          const xb = Math.max(2, Math.ceil(cx + m - r))
          const xe = Math.min(w - 3, Math.floor(cx + m + r))
          if (xe < xb) continue
          this.touch(xb, y, xe + 1)
          let i = y * w + xb
          for (let x = xb; x <= xe; x++, i++) {
            // The same sums as in `join`, written out: this is where most of the time goes.
            const dx = x - cx
            const px = a * dx + b * dy
            const py = b * dx + c * dy
            const u2 = px * dx + py * dy
            let v = cz + sx * dx + sy * dy
            let g = 0
            if (u2 <= 1) {
              const e = Math.sqrt(1 - u2)
              g = deep / (e > 0.16 ? e : 0.16)
              v += deep * e
              in_[i] = stamp
            } else {
              const u = Math.sqrt(u2)
              g = (deep * 1.6) / u
              v -= deep * (u - 1) * 1.6
            }
            if (seen[i] !== stamp) {
              seen[i] = stamp
              hh[i] = v
              gx[i] = sx - px * g
              gy[i] = sy - py * g
              al[i] = 0
              continue
            }
            const was = hh[i]
            const d = v - was
            if (d <= -k) continue
            if (d > k) {
              hh[i] = v
              gx[i] = sx - px * g
              gy[i] = sy - py * g
              al[i] = 0
              continue
            }
            const t = 0.5 + d / (2 * k)
            const o = k - (d > 0 ? d : -d)
            hh[i] = (d > 0 ? v : was) + (o * o) / (4 * k)
            gx[i] += (sx - px * g - gx[i]) * t
            gy[i] += (sy - py * g - gy[i]) * t
            if (d > 0) al[i] = 0
          }
        }
      } else if (kind === LIMB) {
        const ax = s[at + 1] + ox - 0.5
        const ay = s[at + 2] + oy - 0.5
        const az = s[at + 3]
        const ar = s[at + 4]
        const bx = s[at + 5] + ox - 0.5
        const by = s[at + 6] + oy - 0.5
        const bz = s[at + 7]
        const br = s[at + 8]
        const a0 = s[at + 9]
        const a1 = s[at + 10]
        const vx = bx - ax
        const vy = by - ay
        const l2 = vx * vx + vy * vy || 1e-6
        const far = many ? 1 + Math.min(0.3, k / (ar + br)) : 1
        const yb = Math.max(2, Math.ceil(Math.min(ay - ar * far, by - br * far)))
        const ye = Math.min(floor - 1, Math.floor(Math.max(ay + ar * far, by + br * far)))
        const xb = Math.max(2, Math.ceil(Math.min(ax - ar * far, bx - br * far)))
        const xe = Math.min(w - 3, Math.floor(Math.max(ax + ar * far, bx + br * far)))
        if (xe < xb || ye < yb) continue
        // Along a row only what is near its line can be on it.
        const lean = vy ? vx / vy : 0
        const wide = Math.abs(vy) > 0.2 ? (Math.max(ar, br) * far * Math.sqrt(l2)) / Math.abs(vy) + 1 : 1e4
        for (let y = yb; y <= ye; y++) {
          const mid = ax + (y - ay) * lean
          const from = wide > 1e3 ? xb : Math.max(xb, Math.floor(mid - wide))
          const to = wide > 1e3 ? xe : Math.min(xe, Math.ceil(mid + wide))
          if (to < from) continue
          this.touch(from, y, to + 1)
          for (let x = from, i = y * w + from; x <= to; x++, i++) {
            let t = ((x - ax) * vx + (y - ay) * vy) / l2
            t = t < 0 ? 0 : t > 1 ? 1 : t
            const dx = x - ax - vx * t
            const dy = y - ay - vy * t
            const r = ar + (br - ar) * t
            const d2 = dx * dx + dy * dy
            const lim = r * far
            if (d2 > lim * lim) continue
            const z = az + (bz - az) * t
            if (d2 <= r * r) {
              const e = Math.sqrt(r * r - d2)
              const g = 1 / Math.max(e, 0.16 * r)
              this.join(i, z + e, -dx * g, -dy * g, a0 + (a1 - a0) * t, k)
              in_[i] = stamp
            } else {
              const d = Math.sqrt(d2)
              this.join(i, z - (d - r) * 1.6, (-dx * 1.6) / d, (-dy * 1.6) / d, a0 + (a1 - a0) * t, k)
            }
          }
        }
      } else this.rasterFlat(at, k, floor)
    }
  }

  private readonly cross = new Float64Array(16)
  private rasterFlat(at: number, k: number, floor: number) {
    const { shapes: s, points: pt, w, ox, oy, cov, cross } = this
    const from = s[at + 1]
    const n = s[at + 2]
    const R = Math.max(0.5, s[at + 4])
    const xb = Math.max(2, Math.floor(s[at + 7] + ox))
    const xe = Math.min(w - 3, Math.ceil(s[at + 9] + ox))
    const yb = Math.max(2, Math.floor(s[at + 8] + oy))
    const ye = Math.min(floor - 1, Math.ceil(s[at + 10] + oy))
    if (xe < xb || ye < yb) return
    for (let y = yb; y <= ye; y++) {
      cov.fill(0, y * w + xb, y * w + xe + 1)
      let x0 = xe + 1
      let x1 = xb
      for (let q = 0; q < 4; q++) {
        const row = y + (q + 0.5) / 4 - oy
        let m = 0
        let ax = pt[from + n * 2 - 2]
        let ay = pt[from + n * 2 - 1]
        for (let i = 0; i < n; i++) {
          const bx = pt[from + i * 2]
          const by = pt[from + i * 2 + 1]
          if (ay > row !== by > row && m < 16) {
            const x = ax + ((row - ay) * (bx - ax)) / (by - ay)
            let j = m++
            while (j > 0 && cross[j - 1] > x) {
              cross[j] = cross[j - 1]
              j--
            }
            cross[j] = x
          }
          ax = bx
          ay = by
        }
        for (let j = 0; j + 1 < m; j += 2) {
          const a = cross[j] + ox
          const b = cross[j + 1] + ox
          const from = Math.max(xb, Math.floor(a))
          const to = Math.min(xe, Math.floor(b))
          if (from < x0) x0 = from
          if (to + 1 > x1) x1 = to + 1
          for (let x = from; x <= to; x++) cov[y * w + x] += Math.max(0, Math.min(b, x + 1) - Math.max(a, x))
        }
      }
      if (x1 > x0) this.touch(x0, y, x1)
    }
    // The nearest edge says how round it is at a pixel, and which way it falls. Farther in than `R` from every edge it
    // is level, so each edge is only asked about the pixels near it.
    const { best, ex, ey } = this.scratch
    const R2 = R * R
    for (let y = yb; y <= ye; y++) best.fill(R2, y * w + xb, y * w + xe + 1)
    let ax = pt[from + n * 2 - 2]
    let ay = pt[from + n * 2 - 1]
    for (let j = 0; j < n; j++) {
      const bx = pt[from + j * 2]
      const by = pt[from + j * 2 + 1]
      const vx = bx - ax
      const vy = by - ay
      const l2 = vx * vx + vy * vy || 1e-6
      const x0 = Math.max(xb, Math.floor((ax < bx ? ax : bx) - R + ox - 0.5))
      const x1 = Math.min(xe, Math.ceil((ax > bx ? ax : bx) + R + ox - 0.5))
      const y0 = Math.max(yb, Math.floor((ay < by ? ay : by) - R + oy - 0.5))
      const y1 = Math.min(ye, Math.ceil((ay > by ? ay : by) + R + oy - 0.5))
      // Along a row, the strip of pixels that are near the line it lies on.
      const lean = vy ? vx / vy : 0
      const wide = Math.abs(vy) > 1e-6 ? (R * Math.sqrt(l2)) / Math.abs(vy) + 1 : 1e9
      for (let y = y0; y <= y1; y++) {
        const py = y + 0.5 - oy
        const mid = ax + (py - ay) * lean + ox - 0.5
        const from = wide > 1e8 ? x0 : Math.max(x0, Math.floor(mid - wide))
        const to = wide > 1e8 ? x1 : Math.min(x1, Math.ceil(mid + wide))
        for (let x = from, i = y * w + from; x <= to; x++, i++) {
          if (cov[i] < 1.9) continue
          const px = x + 0.5 - ox
          let t = ((px - ax) * vx + (py - ay) * vy) / l2
          t = t < 0 ? 0 : t > 1 ? 1 : t
          const dx = px - ax - vx * t
          const dy = py - ay - vy * t
          const d = dx * dx + dy * dy
          if (d < best[i]) {
            best[i] = d
            ex[i] = dx
            ey[i] = dy
          }
        }
      }
      ax = bx
      ay = by
    }
    const zx = s[at + 5]
    const zy = s[at + 6]
    const { in_, stamp } = this
    for (let y = yb; y <= ye; y++) {
      const row = s[at + 3] + zy * (y + 0.5 - oy - s[at + 12])
      for (let x = xb, i = y * w + xb; x <= xe; x++, i++) {
        if (cov[i] < 1.9) continue
        const level = row + zx * (x + 0.5 - ox - s[at + 11])
        in_[i] = stamp
        if (best[i] >= R2) {
          this.join(i, level + R, zx, zy, 0, k)
          continue
        }
        const d = Math.sqrt(best[i])
        const u = 1 - d / R
        const e = Math.sqrt(1 - u * u)
        const g = d > 0.01 ? u / Math.max(e, 0.16) / d : 0
        this.join(i, level + R * e, zx + ex[i] * g, zy + ey[i] * g, 0, k)
      }
    }
  }

  private paint(p: Part, id: number) {
    this.now = id
    if (p.to > p.from) {
      const s = this.scratch
      s.stamp = (s.stamp + 1) & 0xffff
      if (!s.stamp) {
        this.seen.fill(0)
        this.in_.fill(0)
        s.stamp = 1
      }
      this.stamp = s.stamp
      this.px0 = this.w
      this.py0 = this.h
      this.px1 = this.py1 = 0
      this.lo.fill(this.w, 0, this.h)
      this.hi.fill(0, 0, this.h)
      this.raster(p)
      if (this.px1 > this.px0) this.lay(p, id)
    }
    p.after?.(this)
  }

  private lay(p: Part, id: number) {
    const { w, seen, in_, stamp, ramp, tone, fix, line, depth, who, hh, gx, gy, al, ox, oy, px0, py0, px1, py1 } = this
    const { lo, hi } = this
    // What stands out by one pixel goes, and a hole of one is filled.
    if (!p.thin)
      for (let y = py0; y < py1; y++)
        for (let x = lo[y], i = y * w + x, e = hi[y]; x < e; x++, i++) {
          if (seen[i] !== stamp) continue
          const n = (in_[i - 1] === stamp ? 1 : 0) + (in_[i + 1] === stamp ? 1 : 0) + (in_[i - w] === stamp ? 1 : 0) + (in_[i + w] === stamp ? 1 : 0)
          if (in_[i] === stamp) {
            if (n < 2) in_[i] = 0
          } else if (n === 4) in_[i] = stamp
        }
    const S = this.S
    const shade = Math.round((p.shade ?? 2) * S)
    const dark = (p.dark ?? 0.22) * 1.05
    const pal = this.pal
    const lr = p.lineRamp ?? p.ramp
    const ink = pal.of(lr, 0)
    const soft = pal.of(lr, 1)
    const line1 = !p.bare
    const { ring, overA, la } = this
    const lw = Math.ceil(this.LW) + 1
    const w1 = FINE.soft * S
    const { many, place } = this.scratch
    if (line1) for (let y = py0; y < py1; y++) for (let x = lo[y], i = y * w + x, e = hi[y], n = 0, q = 0; x < e; x++, i++) { if (in_[i] === stamp) { n++; q += x } many[i] = n; place[i] = q }
    const back = Array.from({ length: shade + 1 }, (_, q) => q * w + Math.round(q * 0.6))
    if (shade || line1)
      for (let y = Math.max(shade, py0 - lw); y < py1 + Math.max(lw, shade); y++) {
        let x0 = this.w
        let x1 = 0
        for (let q = -lw; q <= Math.max(lw, shade); q++) {
          const v = y - q
          if (v < 0 || !hi[v]) continue
          const sh = q > 0 ? Math.round(q * 0.6) : 0
          if (lo[v] - lw < x0) x0 = lo[v] - lw
          if (hi[v] + Math.max(lw, sh) > x1) x1 = hi[v] + Math.max(lw, sh)
        }
        x0 = Math.max(lw, x0)
        x1 = Math.min(w - lw, x1)
        for (let x = x0, i = y * w + x; x < x1; x++, i++) {
          if (!ramp[i] || in_[i] === stamp) continue
          if (shade) for (let q = 1; q <= shade; q += 1)
            if (in_[i - back[q]] === stamp) {
              // Soft at its far end.
              tone[i] -= q > shade - w1 ? (dark * (shade - q + 1)) / (w1 + 1) : dark
              break
            }
          if (line1) {
            let dx = 0, dy = 0, m = 0
            for (let q = 0; q < ring.length; q++) {
              const row = ring[q], v = y + row[0], a = Math.max(lo[v], x + row[1]), b = Math.min(hi[v] - 1, x + row[2])
              if (b < a) continue
              const e = v * w + b, f = v * w + a - 1, first = a === lo[v], n = many[e] - (first ? 0 : many[f])
              if (n) { m += n; dy += n * row[0]; dx += place[e] - (first ? 0 : place[f]) - n * x }
            }
            if (m) {
              // Fur over the same fur is only a fold: it has the faintest line.
              la[i] = strength(dx, dy, m) * (ramp[i] === p.ramp + 1 ? 0.3 : p.soft ? 0.6 : 0.8)
              line[i] = 1
              overA[i] = 0
              fix[i] = p.soft ? soft : ink
              who[i] = id
            }
          }
        }
      }
    // Its own pixels.
    const { flat } = p
    const bias = 0.32 + (p.bias ?? 0)
    const gain = 0.62 * (p.gain ?? 1)
    const grad = p.grad ?? 0
    const tall = 1 / Math.max(1, py1 - py0 - 1)
    // The large light over the whole of it, across its shorter side.
    const across = Math.min(px1 - px0, py1 - py0)
    const broad = flat !== undefined ? 0 : (p.broad ?? 0.13 * Math.min(1, Math.max(0, (across / S - 5) / 6)))
    const bx = (-0.8 * broad) / (px1 - px0)
    const by = (-1.7 * broad) / (py1 - py0)
    const bc = -bx * (px0 + px1 - 1) * 0.5
    const { tint, frame } = p
    const s = this.spot
    for (let y = py0; y < py1; y++) {
      const down = grad * ((y - py0) * tall - 0.5) - by * (y - (py0 + py1 - 1) * 0.5) - bc
      const x0 = lo[y]
      const x1 = hi[y]
      if (x1 <= x0) continue
      if (x0 < this.from[y]) this.from[y] = x0
      if (x1 > this.to[y]) this.to[y] = x1
      for (let x = x0, i = y * w + x0; x < x1; x++, i++) {
        if (in_[i] !== stamp) continue
        const a = gx[i]
        const b = gy[i]
        const n = 1 / Math.sqrt(a * a + b * b + 1)
        let t = flat !== undefined ? flat - down : (-a * LX - b * LY + LZ) * n * gain + bias - down + bx * x
        let r = p.ramp
        let f = 0
        if (tint) {
          const X = (x - ox + 0.5) / S
          const Y = (y - oy + 0.5) / S
          const Z = hh[i] / S
          s.x = X - 0.5
          s.y = Y - 0.5
          s.z = Z
          s.along = al[i]
          s.up = -Y * CP + Z * SP
          s.t = t
          s.ramp = r
          s.fix = 0
          if (frame) {
            const { o, F, L, U } = frame
            const dx = X - o[0]
            const dy = Y - o[1]
            const dz = Z - o[2]
            s.f = dx * F[0] + dy * F[1] + dz * F[2]
            s.l = dx * L[0] + dy * L[1] + dz * L[2]
            s.u = dx * U[0] + dy * U[1] + dz * U[2]
            s.nf = (-a * F[0] - b * F[1] + F[2]) * n
            s.nl = (-a * L[0] - b * L[1] + L[2]) * n
            s.nu = (-a * U[0] - b * U[1] + U[2]) * n
          }
          tint(s)
          t = s.t
          r = s.ramp
          f = s.fix
        }
        ramp[i] = r + 1
        tone[i] = t
        fix[i] = f
        line[i] = 0
        overA[i] = 0
        depth[i] = hh[i]
        who[i] = id
      }
    }
    if (px0 < this.x0) this.x0 = px0
    if (py0 < this.y0) this.y0 = py0
    if (px1 > this.x1) this.x1 = px1
    if (py1 > this.y1) this.y1 = py1
  }

  // ---- by hand, from `after` --------------------------------------------------------------------------------------
  /**
   * One pixel of a colour. Only on what is there, unless `free`: then it is a pixel of its own, with no outline, and `z`
   * says how near it is (left out: over the middle of the kin). In water that decides whether it is seen through it.
   */
  dot(x: number, y: number, c: number, free = false, z = 0) {
    const { S } = this
    this.oval(x + 0.5, y + 0.5, 0.56, 0.56, c, 1, free ? 0 : 2, z)
  }
  /** The word of a colour number. */
  private word(c: number) {
    return this.pal.words[c]
  }
  private ink(i: number, c: number, a: number) {
    const { over, overA } = this
    const b = overA[i]
    if (a >= 0.999 || b === 0) {
      over[i] = c
      overA[i] = Math.max(a, b)
      return
    }
    const n = a + b * (1 - a)
    const f = a / n
    const o = over[i]
    const ch = (s: number) => Math.round(((o >> s) & 255) * (1 - f) + ((c >> s) & 255) * f) << s
    over[i] = (ch(0) | ch(8) | ch(16) | 0xff000000) >>> 0
    overA[i] = n
  }
  private free(i: number, x: number, y: number, z: number) {
    this.line[i] = 2
    this.depth[i] = z * this.S
    if (x < this.x0) this.x0 = x
    if (y < this.y0) this.y0 = y
    if (x + 1 > this.x1) this.x1 = x + 1
    if (y + 1 > this.y1) this.y1 = y + 1
    if (x < this.from[y]) this.from[y] = x
    if (x + 1 > this.to[y]) this.to[y] = x + 1
  }
  /** Raster pixel i belongs to the part painted last, or its group. */
  own(i: number) {
    const id = this.who[i]
    if (!id || !this.ramp[i] || this.line[i]) return false
    if (id === this.now) return true
    const g = this.order[this.now - 1].group
    return !!g && this.order[id - 1].group === g
  }
  /**
   * A shape by hand: `d(x, y)` in world px says how far inside (above 0) a place is, in world px. Its edge is one art
   * pixel soft. `on`: 0 also free in the air, 1 only on the part painted last (and its group), 2 on anything there.
   */
  shapeBy(x0: number, y0: number, x1: number, y1: number, c: number | ((x: number, y: number) => number), a: number, on: 0 | 1 | 2, d: (x: number, y: number) => number, z = 0, feather = 0.25) {
    const { S, ox, oy, w, h } = this
    // From very near the edge of a stroke stays an edge: it is never softer than about two pixels.
    feather = Math.min(feather, 1.7 / S)
    const X0 = Math.max(2, Math.floor(x0 * S) + ox - 1)
    const X1 = Math.min(w - 3, Math.ceil(x1 * S) + ox + 1)
    const Y0 = Math.max(2, Math.floor(y0 * S) + oy - 1)
    const Y1 = Math.min(h - 3, Math.ceil(y1 * S) + oy + 1)
    for (let y = Y0; y <= Y1; y++)
      for (let x = X0, i = y * w + X0; x <= X1; x++, i++) {
        if (on === 1 ? !this.own(i) : on === 2 && !this.ramp[i]) continue
        const wx = (x - ox + 0.5) / S
        const wy = (y - oy + 0.5) / S
        const v = d(wx, wy) / feather + 0.5
        if (v <= 0) continue
        if (!this.ramp[i]) this.free(i, x, y, z)
        const col = typeof c === 'number' ? this.word(c) : c(wx, wy)
        this.ink(i, col, Math.min(1, v) * a)
      }
  }
  oval(cx: number, cy: number, rx: number, ry: number, c: number | ((x: number, y: number) => number), a = 1, on: 0 | 1 | 2 = 1, z = 0, feather = 0.25) {
    const r = Math.min(rx, ry)
    this.shapeBy(cx - rx - feather, cy - ry - feather, cx + rx + feather, cy + ry + feather, c, a, on, (x, y) => (1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) * r, z, feather)
  }
  /** A pen line through places x, y, ..., thick in the middle and thin at its ends if `taper`. */
  pen(pts: ArrayLike<number>, n: number, r: number, c: number, on: 0 | 1 | 2 = 1, taper = 0, a = 1, z = 0) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
    for (let i = 0; i < n; i++) {
      x0 = Math.min(x0, pts[i * 2]); x1 = Math.max(x1, pts[i * 2]); y0 = Math.min(y0, pts[i * 2 + 1]); y1 = Math.max(y1, pts[i * 2 + 1])
    }
    this.shapeBy(x0 - r - 1, y0 - r - 1, x1 + r + 1, y1 + r + 1, c, a, on, (x, y) => {
      let best = -9
      for (let i = 0; i + 1 < n; i++) {
        const ax = pts[i * 2], ay = pts[i * 2 + 1], vx = pts[i * 2 + 2] - ax, vy = pts[i * 2 + 3] - ay
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1e-6)))
        const al = (i + t) / (n - 1)
        const rr = r * (1 - taper * Math.pow(Math.abs(al * 2 - 1), 2))
        const d = rr - Math.hypot(x - ax - vx * t, y - ay - vy * t)
        if (d > best) best = d
      }
      return best
    }, z)
  }
  private at(x: number, y: number) {
    return Math.floor((y + 0.5) * this.S + this.oy) * this.w + Math.floor((x + 0.5) * this.S + this.ox)
  }
  mine(x: number, y: number): boolean {
    const i = this.at(x, y)
    if (i < 0 || i >= this.n) return false
    const id = this.who[i]
    if (!id || !this.ramp[i]) return false
    if (id === this.now) return true
    const g = this.order[this.now - 1].group
    return !!g && this.order[id - 1].group === g
  }
  on(x: number, y: number): boolean {
    const i = this.at(x, y)
    return i >= 0 && i < this.n && this.ramp[i] > 0
  }
  depthAt(x: number, y: number) {
    return this.depth[this.at(x, y)] / this.S
  }
  /** A little more or less light on a round spot (not on lines). */
  bump(x: number, y: number, b: number, r = 0.6) {
    const { S, ox, oy, w } = this
    const cx = (x + 0.5) * S + ox, cy = (y + 0.5) * S + oy, R = r * S
    for (let j = Math.floor(cy - R); j <= cy + R; j++) for (let q = Math.floor(cx - R); q <= cx + R; q++) {
      const i = j * w + q
      const e = Math.hypot(q + 0.5 - cx, j + 0.5 - cy) / R
      if (e < 1 && this.ramp[i] && !this.line[i]) this.tone[i] += b * Math.min(1, (1 - e) * 2)
    }
  }
  /** A row of pixels from one place to another. */
  streak(x0: number, y0: number, x1: number, y1: number, put: (x: number, y: number, t: number) => void) {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
    for (let i = 0; i <= n; i++) put(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), i / n)
  }

  /** A thread one pixel thick from one place of the paper to another, free in the air or in front of what is there. */
  thread(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number) {
    this.pen([x0 + 0.5, y0 + 0.5, x1 + 0.5, y1 + 0.5], 2, 0.4, c, 0, 0, 1, z0)
  }

  /** Has the figure come to the edge of its sheet? Then something of it may be missing. */
  spills() { const m = Math.ceil(this.LW) + 2; return this.x1 > this.x0 && (this.x0 < m || this.y0 < m || this.x1 > this.w - m || this.y1 > this.h - m) }

  // ---- light to colours -------------------------------------------------------------------------------------------
  /** The finished picture at the art size, ABGR, not multiplied. */
  readonly art: Uint32Array
  private colour(list: Part[]) {
    const { w, h, ramp, tone, fix, line, pal, who, depth, over, overA, lineCol, la, ring, SS, ox, oy } = this
    const lw = Math.ceil(this.LW) + 1
    const x0 = (this.x0 = Math.max(lw, this.x0 - lw))
    const y0 = (this.y0 = Math.max(lw, this.y0 - lw))
    const x1 = (this.x1 = Math.min(w - lw, this.x1 + lw))
    const y1 = (this.y1 = Math.min(h - lw, this.y1 + lw))
    const { from, to } = this
    const f0 = this.lo
    const t0 = this.hi
    for (let y = y0; y < y1; y++) {
      let a = w
      let b = 0
      for (let q = -lw; q <= lw; q++) {
        if (from[y + q] < a) a = from[y + q]
        if (to[y + q] > b) b = to[y + q]
      }
      f0[y] = Math.max(x0, a - lw)
      t0[y] = Math.min(x1, b + lw)
    }
    for (let y = y0; y < y1; y++) { from[y] = f0[y]; to[y] = Math.max(t0[y], 0) }
    const words = pal.words
    const R = pal.ramps
    const sw = FINE.band
    const st = (a: number, x: number) => (x <= a - sw ? 0 : x >= a + sw ? 1 : ((x = (x - a + sw) / (2 * sw)), x * x * (3 - 2 * x)))
    const mix2 = (p: number, q: number, f: number) => { const ch = (s: number) => Math.round(((p >> s) & 255) * (1 - f) + ((q >> s) & 255) * f) << s; return (ch(0) | ch(8) | ch(16) | 0xff000000) >>> 0 }
    lineCol.fill(0, Math.max(0, y0 - SS - 2) * w, Math.min(h, y1 + SS + 2) * w)
    const { many, place } = this.scratch, held = (j: number) => ramp[j] && !(who[j] && list[who[j] - 1].open)
    for (let y = y0; y < y1; y++) for (let x = from[y], i = y * w + x, e = to[y], n = 0, q = 0; x < e; x++, i++) { if (held(i)) { n++; q += x } many[i] = n; place[i] = q }
    for (let y = y0; y < y1; y++)
      for (let i = y * w + from[y], e = y * w + to[y]; i < e; i++) {
        let c = 0
        if (fix[i] && line[i] !== 1) c = words[fix[i]]
        else if (ramp[i]) {
          const x = i - y * w, t = tone[i] + HAIR[(((y - oy) & 127) << 7) | ((x - ox) & 127)] * FINE.hair
          // Three quiet tones and a breath of slope. The border between two of them is broken, as a dry brush leaves it.
          let v = 1.3 + st(0.27, t) + st(0.5, t) + 0.75 * st(0.82, t) + (t - 0.55) * FINE.slope
          v = v < 1 ? 1 : v > 4.3 ? 4.3 : v
          const a = v | 0
          const f = v - a
          const base = (ramp[i] - 1) * 6
          c = f < 0.01 ? words[R[base + a]] : mix2(words[R[base + a]], words[R[base + a + 1]], f)
          if (line[i] === 1) { const k = fix[i]; let q = words[k]; for (let r = 0; r < R.length; r += 6) if (R[r] === k) { q = mix2(q, words[R[r + 1]], 0.6); break } c = mix2(c, q, la[i]) }
        } else {
          // The outline: a dark tone of what it goes round, never its ink alone.
          if (line[i] !== 2) {
            let dx = 0, dy = 0, m = 0, g = -1
            const x = i - y * w
            for (let q = 0; q < ring.length; q++) {
              const row = ring[q], v = y + row[0]
              if (v < y0 || v >= y1) continue
              const a = Math.max(from[v], x + row[1]), b = Math.min(to[v] - 1, x + row[2])
              if (b < a) continue
              const e = v * w + b, f = v * w + a - 1, first = a === from[v], n = many[e] - (first ? 0 : many[f])
              if (!n) continue
              m += n; dy += n * row[0]; dx += place[e] - (first ? 0 : place[f]) - n * x
              if (g < 0) for (g = f + 1; !held(g); g++);
            }
            if (m) {
              const k = strength(dx, dy, m), b = (ramp[g] - 1) * 6
              depth[i] = depth[g]
              if (!overA[i]) { lineCol[i] = ((mix2(words[R[b]], words[R[b + 1]], 0.62) & 0xffffff) | (Math.round(235 * k) << 24)) >>> 0; continue }
              c = mix2(words[R[b]], words[R[b + 1]], 0.62)
            }
          }
          if (overA[i] && line[i] === 2 && !c) {
            lineCol[i] = ((over[i] & 0xffffff) | (Math.round(overA[i] * 255) << 24)) >>> 0
            continue
          }
        }
        const a = overA[i]
        if (a && c) {
          const o = over[i]
          const ch = (s: number) => Math.round(((c >> s) & 255) * (1 - a) + ((o >> s) & 255) * a) << s
          c = (ch(0) | ch(8) | ch(16) | 0xff000000) >>> 0
        }
        lineCol[i] = c
      }
    // Down to the art size: each art pixel is the mean of what lies under it, so edges are clean and smooth.
    const { art } = this
    const W = w / SS
    if (SS === 1) {
      // Everything is laid wet: each pixel takes a little from those beside it, most at its outer edge, least in the eyes.
      const K = [1, 2, 1, 2, 4, 2, 1, 2, 1], O = [-w - 1, -w, -w + 1, -1, 0, 1, w - 1, w, w + 1]
      for (let y = y0 - 1; y <= y1; y++) for (let i = y * w + Math.max(1, (y >= y0 && y < y1 ? from[y] : x0) - 1), e = y * w + Math.min(w - 1, (y >= y0 && y < y1 ? to[y] : x1) + 1); i < e; i++) {
        let r = 0, g = 0, b = 0, a = 0, edge = false
        for (let q = 0; q < 9; q++) { const c = lineCol[i + O[q]], al = c >>> 24; if (al < 250) edge = true; if (!al) continue; const k = K[q] * al; a += k; r += (c & 255) * k; g += ((c >> 8) & 255) * k; b += ((c >> 16) & 255) * k }
        if (!a) continue
        const c = lineCol[i], al = c >>> 24, m = edge ? FINE.melt : overA[i] > 0.5 ? FINE.melt * 0.35 : FINE.melt * 0.7
        // Own share and the share of the neighbours, both weighed by how much is there.
        const p = al * (1 - m), q = (a / 16) * m, n = p + q
        const ch = (own: number, sum: number) => Math.round((own * p + (sum / a) * q) / n)
        art[i] = ((Math.round(n) << 24) | (ch((c >> 16) & 255, b) << 16) | (ch((c >> 8) & 255, g) << 8) | ch(c & 255, r)) >>> 0
      }
      return
    }
    art.fill(0)
    const n = SS * SS
    for (let y = (y0 / SS) | 0; y * SS < y1; y++)
      for (let x = (x0 / SS) | 0; x * SS < x1; x++) {
        let r = 0, g = 0, b = 0, a = 0
        for (let j = 0; j < SS; j++) for (let i = (y * SS + j) * w + x * SS, e = i + SS; i < e; i++) {
          const c = lineCol[i]
          const q = c >>> 24
          if (!q) continue
          a += q
          r += (c & 255) * q
          g += ((c >> 8) & 255) * q
          b += ((c >> 16) & 255) * q
        }
        if (a) art[y * W + x] = ((Math.round(a / n) << 24) | (Math.round(b / a) << 16) | (Math.round(g / a) << 8) | Math.round(r / a)) >>> 0
      }
  }

  // ---- the shadow on the ground -----------------------------------------------------------------------------------
  /**
   * The shadow of the true pose. `kx`, `ky`: how far a point one px high throws its shadow east and down the map (0, 0:
   * what lies right under it), `lift` how high the root is over the ground. Fills `out` (`w` by `h`, the root at `ox`, `oy`) with 1
   * and makes `box` (x0, y0, x1, y1) hold it.
   */
  shadow(out: Uint8Array, w: number, h: number, ox: number, oy: number, kx: number, ky: number, lift: number, box: number[], near = false) {
    const s = this.shapes
    // From what the camera sees (x, y, z) to the ground (X, Y): height is -y CP + z SP, depth on the ground y SP + z CP.
    const xy = -kx * CP
    const xz = kx * SP
    const yy = SP * SP - ky * CP
    const yz = SP * CP + ky * SP
    const px = kx * lift
    const py = ky * lift
    const oval = (cx: number, cy: number, a: number, b: number, d: number, up: number) => {
      // Of the shape X = (cx, cy), covariance a b d.
      if (near) {
        // By how far its underside is over the ground.
        const low = up - Math.sqrt(d) / SP
        // What is higher does not darken the ground. Under the middle of the body `shadowOf` lays a patch.
        if (low > (a < 25 ? 4 : 5)) return
        // Off the ground the whole of it draws together. High up only a small round patch is left (`shadowOf`).
        const all = 1 - lift / 34
        if (all < 0.55) return
        cx = ox + (cx - ox) * all
        cy = oy + (cy - oy) * all
        const q = (1 - low * 0.03) * all
        a *= q * q
        b *= q * q
        d *= q * q
      }
      const det = a * d - b * b
      if (det < 0.02) return
      const ex = Math.sqrt(a)
      const ey = Math.sqrt(d)
      for (let y = Math.max(0, Math.ceil(cy - ey - 0.5)); y <= Math.min(h - 1, cy + ey - 0.5); y++) {
        const Y = y + 0.5 - cy
        const m = (b * Y) / d
        const r = Math.sqrt(Math.max(0, (det / d) * (1 - (Y * Y) / d)))
        const from = Math.max(0, Math.ceil(cx + m - r - 0.5))
        const to = Math.min(w, Math.floor(cx + m + r - 0.5) + 1)
        if (to <= from) continue
        for (let i = y * w + from, e = y * w + to; i < e; i++) out[i] = 1
        if (from < box[0]) box[0] = from
        if (to > box[2]) box[2] = to
        if (y < box[1]) box[1] = y
        if (y >= box[3]) box[3] = y + 1
      }
    }
    const disc = (x: number, y: number, z: number, r: number) =>
      oval(ox + x + xy * y + xz * z + px, oy + yy * y + yz * z + py, r * r * (1 + xy * xy + xz * xz), r * r * (xy * yy + xz * yz), r * r * (yy * yy + yz * yz), -y * CP + z * SP)
    for (let i = 0; i < this.nParts; i++) {
      const p = this.parts[i]
      if (p.ghost) continue
      for (let q = p.from; q < p.to; q++) {
        const at = q * N
        if (s[at] === BALL) {
          const xx = s[at + 12]
          const qxy = s[at + 13]
          const qyy = s[at + 14]
          const qxz = s[at + 15]
          const qyz = s[at + 16]
          const zz = s[at + 17]
          const a = xx + 2 * xy * qxy + 2 * xz * qxz + xy * xy * qyy + 2 * xy * xz * qyz + xz * xz * zz
          const d = yy * yy * qyy + 2 * yy * yz * qyz + yz * yz * zz
          const b = yy * qxy + yz * qxz + xy * yy * qyy + (xy * yz + xz * yy) * qyz + xz * yz * zz
          oval(ox + s[at + 1] + xy * s[at + 2] + xz * s[at + 3] + px, oy + yy * s[at + 2] + yz * s[at + 3] + py, a, b, d, -s[at + 2] * CP + s[at + 3] * SP)
        } else if (p.locks || (near && (s[at] === FLAT || s[at + 4] < 1.6))) {
          continue
        } else if (s[at] === LIMB) {
          const long = Math.hypot(s[at + 5] - s[at + 1], s[at + 6] - s[at + 2], s[at + 7] - s[at + 3])
          const n = Math.max(1, Math.ceil(long / Math.max(1.2, s[at + 4] + s[at + 8])))
          for (let j = 0; j <= n; j++) {
            const t = j / n
            disc(s[at + 1] + (s[at + 5] - s[at + 1]) * t, s[at + 2] + (s[at + 6] - s[at + 2]) * t, s[at + 3] + (s[at + 7] - s[at + 3]) * t, Math.max(0.9, s[at + 4] + (s[at + 8] - s[at + 4]) * t))
          }
        } else {
          // A flat piece: its own outline, laid on the ground and filled.
          const n = s[at + 2]
          let top = h
          let end = 0
          for (let j = 0; j < n; j++) {
            const x = this.points[s[at + 1] + j * 2]
            const y = this.points[s[at + 1] + j * 2 + 1]
            const z = s[at + 3] + s[at + 5] * (x - s[at + 11]) + s[at + 6] * (y - s[at + 12])
            flatX[j] = ox + x + xy * y + xz * z + px
            flatY[j] = oy + yy * y + yz * z + py
            top = Math.min(top, flatY[j])
            end = Math.max(end, flatY[j])
            disc(x, y, z, 1.2)
          }
          for (let y = Math.max(0, Math.ceil(top - 0.5)); y <= Math.min(h - 1, end - 0.5); y++) {
            cuts.length = 0
            for (let j = 0, i = n - 1; j < n; i = j++) if (flatY[j] > y + 0.5 !== flatY[i] > y + 0.5) cuts.push(flatX[j] + ((y + 0.5 - flatY[j]) * (flatX[i] - flatX[j])) / (flatY[i] - flatY[j]))
            cuts.sort((p, q) => p - q)
            for (let c = 0; c + 1 < cuts.length; c += 2) {
              const from = Math.max(0, Math.ceil(cuts[c] - 0.5))
              const to = Math.min(w, Math.floor(cuts[c + 1] - 0.5) + 1)
              if (to <= from) continue
              for (let i = y * w + from, e = y * w + to; i < e; i++) out[i] = 1
              if (from < box[0]) box[0] = from
              if (to > box[2]) box[2] = to
              if (y < box[1]) box[1] = y
              if (y >= box[3]) box[3] = y + 1
            }
          }
        }
      }
    }
  }
}

/** A sheet of its own size, in steps of the world: width, height, and where the ground under the figure lies. Finer pictures fit into the same memory then. */
export type Box = [w: number, h: number, ox: number, oy: number]
export const snug = (pal: Palette, box?: Box) => { const k = FINE.art * FINE.ss; return box ? new Paper(pal, ...(box.map((v) => Math.round(v * k)) as Box)) : new Paper(pal) }
