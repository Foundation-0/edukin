// Exact arithmetic kernel for the canon: BigInt rationals, small dense
// matrices over Q, rational square-root enclosures and a seeded PRNG.
// Every `exact` probe in the canon routes its arithmetic through this file.
// Nothing here uses floating point except `toNumber` (reporting only) and
// the PRNG (which feeds `sampled` simulations, never `exact` verdicts).

const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a
  b = b < 0n ? -b : b
  while (b !== 0n) [a, b] = [b, a % b]
  return a
}

const toBig = (v: bigint | number): bigint => {
  if (typeof v === 'bigint') return v
  if (!Number.isInteger(v)) throw new RangeError(`Q: non-integer component ${v}; use Q.dec or Q.fromFloat`)
  return BigInt(v)
}

export type QLike = Q | bigint | number

export class Q {
  readonly n: bigint
  readonly d: bigint

  private constructor(n: bigint, d: bigint) {
    this.n = n
    this.d = d
  }

  get numerator(): bigint {
    return this.n
  }

  get denominator(): bigint {
    return this.d
  }

  static of(n: bigint | number, d: bigint | number = 1): Q {
    let nn = toBig(n)
    let dd = toBig(d)
    if (dd === 0n) throw new RangeError('Q: zero denominator')
    if (dd < 0n) {
      nn = -nn
      dd = -dd
    }
    const g = gcd(nn, dd)
    return g > 1n ? new Q(nn / g, dd / g) : new Q(nn, dd)
  }

  static from(v: QLike): Q {
    return v instanceof Q ? v : Q.of(v)
  }

  /** Exact decimal literal, e.g. Q.dec('3.4445') = 34445/10000. */
  static dec(s: string): Q {
    const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(s.trim())
    if (!m) throw new RangeError(`Q.dec: bad literal ${s}`)
    const frac = m[3] ?? ''
    const num = BigInt(m[2] + frac) * (m[1] === '-' ? -1n : 1n)
    return Q.of(num, 10n ** BigInt(frac.length))
  }

  /** The exact dyadic rational value of a finite IEEE-754 double. */
  static fromFloat(x: number): Q {
    if (!Number.isFinite(x)) throw new RangeError('Q.fromFloat: non-finite')
    if (x === 0) return Q.ZERO
    const buf = new DataView(new ArrayBuffer(8))
    buf.setFloat64(0, x)
    const hi = buf.getUint32(0)
    const lo = buf.getUint32(4)
    const sign = hi >>> 31 ? -1n : 1n
    const exp = (hi >>> 20) & 0x7ff
    let mant = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo)
    let e: number
    if (exp === 0) e = -1074
    else {
      mant |= 1n << 52n
      e = exp - 1075
    }
    return e >= 0 ? Q.of(sign * mant * (1n << BigInt(e))) : Q.of(sign * mant, 1n << BigInt(-e))
  }

  static readonly ZERO = new Q(0n, 1n)
  static readonly ONE = new Q(1n, 1n)
  static readonly TWO = new Q(2n, 1n)
  static readonly HALF = new Q(1n, 2n)

  add(o: QLike): Q {
    const b = Q.from(o)
    return Q.of(this.n * b.d + b.n * this.d, this.d * b.d)
  }
  sub(o: QLike): Q {
    const b = Q.from(o)
    return Q.of(this.n * b.d - b.n * this.d, this.d * b.d)
  }
  mul(o: QLike): Q {
    const b = Q.from(o)
    return Q.of(this.n * b.n, this.d * b.d)
  }
  div(o: QLike): Q {
    const b = Q.from(o)
    if (b.n === 0n) throw new RangeError('Q: division by zero')
    return Q.of(this.n * b.d, this.d * b.n)
  }
  neg(): Q {
    return new Q(-this.n, this.d)
  }
  abs(): Q {
    return this.n < 0n ? this.neg() : this
  }
  inv(): Q {
    return Q.ONE.div(this)
  }
  pow(k: number): Q {
    if (!Number.isInteger(k)) throw new RangeError('Q.pow: integer exponent only')
    if (k < 0) return this.inv().pow(-k)
    return Q.of(this.n ** BigInt(k), this.d ** BigInt(k))
  }
  cmp(o: QLike): number {
    const b = Q.from(o)
    const l = this.n * b.d
    const r = b.n * this.d
    return l < r ? -1 : l > r ? 1 : 0
  }
  eq(o: QLike): boolean {
    const b = Q.from(o)
    return this.n === b.n && this.d === b.d
  }
  lt(o: QLike): boolean {
    return this.cmp(o) < 0
  }
  le(o: QLike): boolean {
    return this.cmp(o) <= 0
  }
  gt(o: QLike): boolean {
    return this.cmp(o) > 0
  }
  ge(o: QLike): boolean {
    return this.cmp(o) >= 0
  }
  sign(): number {
    return this.n < 0n ? -1 : this.n > 0n ? 1 : 0
  }
  isZero(): boolean {
    return this.n === 0n
  }
  isInteger(): boolean {
    return this.d === 1n
  }
  floor(): bigint {
    const q = this.n / this.d
    return this.n < 0n && q * this.d !== this.n ? q - 1n : q
  }
  ceil(): bigint {
    return -this.neg().floor()
  }
  /** Approximate value for reports; never used in exact verdicts. */
  toNumber(): number {
    const scale = 1n << 64n
    const sign = this.n < 0n ? -1 : 1
    const n = this.n < 0n ? -this.n : this.n
    const ip = n / this.d
    const fp = ((n % this.d) * scale) / this.d
    return sign * (Number(ip) + Number(fp) / 2 ** 64)
  }
  toString(): string {
    return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}`
  }
  toJSON(): string {
    return this.toString()
  }

  static min(...xs: Q[]): Q {
    return xs.reduce((a, b) => (b.lt(a) ? b : a))
  }
  static max(...xs: Q[]): Q {
    return xs.reduce((a, b) => (b.gt(a) ? b : a))
  }
  static sum(xs: QLike[]): Q {
    return xs.reduce<Q>((a, b) => a.add(b), Q.ZERO)
  }
  static parse(s: string): Q {
    const [a, b] = s.split('/')
    return Q.of(BigInt(a), b === undefined ? 1n : BigInt(b))
  }
}

export const q = (n: bigint | number, d: bigint | number = 1): Q => Q.of(n, d)

// ---------------------------------------------------------------------------
// Vectors and matrices over Q
// ---------------------------------------------------------------------------

export type Vec = Q[]
export type Mat = Q[][]

export const vec = (xs: QLike[]): Vec => xs.map(Q.from)
export const mat = (rows: QLike[][]): Mat => rows.map((r) => r.map(Q.from))
export const zeros = (r: number, c: number): Mat => Array.from({ length: r }, () => Array.from({ length: c }, () => Q.ZERO))
export const eye = (n: number): Mat => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? Q.ONE : Q.ZERO)))
export const diag = (xs: QLike[]): Mat => {
  const m = zeros(xs.length, xs.length)
  xs.forEach((x, i) => (m[i][i] = Q.from(x)))
  return m
}

export const dot = (a: Vec, b: Vec): Q => {
  if (a.length !== b.length) throw new RangeError('dot: length mismatch')
  return a.reduce((s, x, i) => s.add(x.mul(b[i])), Q.ZERO)
}
export const vadd = (a: Vec, b: Vec): Vec => a.map((x, i) => x.add(b[i]))
export const vsub = (a: Vec, b: Vec): Vec => a.map((x, i) => x.sub(b[i]))
export const vscale = (a: Vec, s: QLike): Vec => a.map((x) => x.mul(s))
export const norm2 = (a: Vec): Q => dot(a, a)
export const veq = (a: Vec, b: Vec): boolean => a.length === b.length && a.every((x, i) => x.eq(b[i]))

export const transpose = (m: Mat): Mat => (m.length === 0 ? [] : m[0].map((_, j) => m.map((r) => r[j])))
export const matMul = (a: Mat, b: Mat): Mat => {
  if (a[0].length !== b.length) throw new RangeError('matMul: shape mismatch')
  return a.map((r) => b[0].map((_, j) => r.reduce((s, x, k) => s.add(x.mul(b[k][j])), Q.ZERO)))
}
export const matVec = (a: Mat, v: Vec): Vec => a.map((r) => dot(r, v))
export const madd = (a: Mat, b: Mat): Mat => a.map((r, i) => r.map((x, j) => x.add(b[i][j])))
export const msub = (a: Mat, b: Mat): Mat => a.map((r, i) => r.map((x, j) => x.sub(b[i][j])))
export const mscale = (a: Mat, s: QLike): Mat => a.map((r) => r.map((x) => x.mul(s)))
export const meq = (a: Mat, b: Mat): boolean => a.length === b.length && a.every((r, i) => veq(r, b[i]))
export const trace = (a: Mat): Q => Q.sum(a.map((r, i) => r[i]))
export const frob2 = (a: Mat): Q => Q.sum(a.flatMap((r) => r.map((x) => x.mul(x))))
export const isSymmetric = (a: Mat): boolean => a.every((r, i) => r.every((x, j) => x.eq(a[j][i])))
export const matPow = (a: Mat, k: number): Mat => {
  let out = eye(a.length)
  for (let i = 0; i < k; i++) out = matMul(out, a)
  return out
}

/** Exact determinant by Gaussian elimination over Q. */
export function det(a: Mat): Q {
  const n = a.length
  const m = a.map((r) => r.slice())
  let d = Q.ONE
  for (let c = 0; c < n; c++) {
    let p = c
    while (p < n && m[p][c].isZero()) p++
    if (p === n) return Q.ZERO
    if (p !== c) {
      ;[m[p], m[c]] = [m[c], m[p]]
      d = d.neg()
    }
    d = d.mul(m[c][c])
    for (let r = c + 1; r < n; r++) {
      if (m[r][c].isZero()) continue
      const f = m[r][c].div(m[c][c])
      for (let k = c; k < n; k++) m[r][k] = m[r][k].sub(f.mul(m[c][k]))
    }
  }
  return d
}

/** Exact inverse by Gauss-Jordan; throws on a singular matrix. */
export function inverse(a: Mat): Mat {
  const n = a.length
  const m = a.map((r, i) => [...r, ...eye(n)[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    while (p < n && m[p][c].isZero()) p++
    if (p === n) throw new RangeError('inverse: singular matrix')
    ;[m[p], m[c]] = [m[c], m[p]]
    const pv = m[c][c]
    m[c] = m[c].map((x) => x.div(pv))
    for (let r = 0; r < n; r++) {
      if (r === c || m[r][c].isZero()) continue
      const f = m[r][c]
      m[r] = m[r].map((x, k) => x.sub(f.mul(m[c][k])))
    }
  }
  return m.map((r) => r.slice(n))
}

export const solve = (a: Mat, b: Vec): Vec => matVec(inverse(a), b)

/** Pivots of the symmetric LDL^T factorisation (no pivoting). */
export function ldlPivots(a: Mat): Q[] | null {
  const n = a.length
  const m = a.map((r) => r.slice())
  const piv: Q[] = []
  for (let c = 0; c < n; c++) {
    const p = m[c][c]
    piv.push(p)
    if (p.isZero()) {
      for (let r = c + 1; r < n; r++) if (!m[r][c].isZero()) return null
      continue
    }
    for (let r = c + 1; r < n; r++) {
      const f = m[r][c].div(p)
      for (let k = c; k < n; k++) m[r][k] = m[r][k].sub(f.mul(m[c][k]))
    }
  }
  return piv
}

/** Exact positive-definiteness: symmetric and all LDL pivots > 0 (Sylvester). */
export const isPD = (a: Mat): boolean => {
  if (!isSymmetric(a)) return false
  const p = ldlPivots(a)
  return p !== null && p.every((x) => x.sign() > 0)
}

/** Exact PSD test via all principal minors >= 0 (fine for n <= 8). */
export function isPSD(a: Mat): boolean {
  if (!isSymmetric(a)) return false
  const n = a.length
  for (let mask = 1; mask < 1 << n; mask++) {
    const idx = [...Array(n).keys()].filter((i) => mask & (1 << i))
    if (det(idx.map((i) => idx.map((j) => a[i][j]))).sign() < 0) return false
  }
  return true
}

/** Characteristic polynomial coefficients (monic, highest first) by Faddeev-LeVerrier. */
export function charPoly(a: Mat): Q[] {
  const n = a.length
  const coeffs: Q[] = [Q.ONE]
  let mk = zeros(n, n)
  for (let k = 1; k <= n; k++) {
    mk = madd(matMul(a, mk), mscale(eye(n), coeffs[k - 1]))
    const ck = trace(matMul(a, mk)).div(-k)
    coeffs.push(ck)
  }
  return coeffs
}

export const polyEval = (coeffs: Q[], x: QLike): Q => coeffs.reduce<Q>((acc, c) => acc.mul(x).add(c), Q.ZERO)

/** Block split at index k: M = [[A, B], [C, D]], returns D - C A^{-1} B. */
export function schurComplement(m: Mat, k: number): Mat {
  const a = m.slice(0, k).map((r) => r.slice(0, k))
  const b = m.slice(0, k).map((r) => r.slice(k))
  const c = m.slice(k).map((r) => r.slice(0, k))
  const d = m.slice(k).map((r) => r.slice(k))
  return msub(d, matMul(matMul(c, inverse(a)), b))
}

export const kron = (a: Mat, b: Mat): Mat =>
  a.flatMap((ar) => b.map((br) => ar.flatMap((x) => br.map((y) => x.mul(y)))))

/** Column-major vectorisation, so vec(A X B) = (B^T kron A) vec(X). */
export const vecCol = (m: Mat): Vec => m[0].flatMap((_, j) => m.map((r) => r[j]))

/** Rational rotation from half-angle tangent t: cos = (1-t^2)/(1+t^2), sin = 2t/(1+t^2). */
export function rationalRotation(t: QLike): Mat {
  const tt = Q.from(t)
  const den = Q.ONE.add(tt.mul(tt))
  const c = Q.ONE.sub(tt.mul(tt)).div(den)
  const s = tt.mul(2).div(den)
  return [
    [c, s.neg()],
    [s, c],
  ]
}

export const isOrthogonal = (m: Mat): boolean => meq(matMul(transpose(m), m), eye(m.length))

/**
 * Exact rational enclosure lo <= sqrt(x) <= hi with hi - lo <= tol, by
 * bisection on squares. Returns lo = hi when x is a perfect rational square.
 */
export function sqrtBounds(x: QLike, tol: QLike = q(1, 1_000_000)): { lo: Q; hi: Q } {
  const v = Q.from(x)
  if (v.sign() < 0) throw new RangeError('sqrtBounds: negative input')
  const rn = isqrt(v.n)
  const rd = isqrt(v.d)
  if (rn * rn === v.n && rd * rd === v.d) {
    const r = Q.of(rn, rd)
    return { lo: r, hi: r }
  }
  let lo = Q.ZERO
  let hi = Q.max(Q.ONE, v)
  const t = Q.from(tol)
  while (hi.sub(lo).gt(t)) {
    const mid = lo.add(hi).div(2)
    if (mid.mul(mid).le(v)) lo = mid
    else hi = mid
  }
  return { lo, hi }
}

export function isqrt(n: bigint): bigint {
  if (n < 0n) throw new RangeError('isqrt: negative')
  if (n < 2n) return n
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1)
  for (;;) {
    const y = (x + n / x) >> 1n
    if (y >= x) return x
    x = y
  }
}

/** Exact floor(log2(x)) for x > 0. */
export function floorLog2(x: Q): number {
  if (x.sign() <= 0) throw new RangeError('floorLog2: non-positive')
  let e = x.n.toString(2).length - x.d.toString(2).length
  const p = (k: number) => (k >= 0 ? Q.of(1n << BigInt(k)) : Q.of(1n, 1n << BigInt(-k)))
  while (p(e).gt(x)) e--
  while (p(e + 1).le(x)) e++
  return e
}

export const pow2 = (k: number): Q => (k >= 0 ? Q.of(1n << BigInt(k)) : Q.of(1n, 1n << BigInt(-k)))

/** Round to nearest integer, ties to even. */
export function roundHalfEven(x: Q): bigint {
  const f = x.floor()
  const r = x.sub(Q.of(f))
  const c = r.cmp(Q.HALF)
  if (c < 0) return f
  if (c > 0) return f + 1n
  return f % 2n === 0n ? f : f + 1n
}

// ---------------------------------------------------------------------------
// Seeded randomness for `sampled` probes (never used by `exact` verdicts)
// ---------------------------------------------------------------------------

export type Rng = () => number

/** mulberry32: small, fast, reproducible 32-bit PRNG. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function gaussian(rng: Rng): number {
  let u = rng()
  while (u <= 0) u = rng()
  const v = rng()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/** Random rational in [-bound, bound] with denominator den (exact inputs for sampled-exact sweeps). */
export const randomRational = (rng: Rng, bound: number, den: number): Q =>
  Q.of(Math.floor((rng() * 2 - 1) * bound * den), den)

export function shuffle<T>(xs: readonly T[], rng: Rng): T[] {
  const out = xs.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
