/**
 * Exact rational and algebraic kernel for the Aletheia oracles.
 *
 * Every value here is a BigInt-backed rational in canonical form
 * (denominator > 0, gcd(num, den) = 1). Nothing in this file uses a float
 * tolerance. Floats enter only through the explicit, exact converters
 * `Q.fromFloatExact` (exact dyadic value of a double) and `Q.fromDecimal`
 * (exact decimal string), and leave only through `Q.toNumber` for display.
 */

import type { ExactRational } from '../types'

// ---------------------------------------------------------------------------
// Integer helpers
// ---------------------------------------------------------------------------

export function babs(a: bigint): bigint {
  return a < 0n ? -a : a
}

export function bgcd(a: bigint, b: bigint): bigint {
  a = babs(a)
  b = babs(b)
  while (b !== 0n) {
    const t = a % b
    a = b
    b = t
  }
  return a
}

/** Extended Euclid: returns [g, x, y] with a*x + b*y = g = gcd(a, b) >= 0. */
export function begcd(a: bigint, b: bigint): [bigint, bigint, bigint] {
  let [oldR, r] = [a, b]
  let [oldS, s] = [1n, 0n]
  let [oldT, t] = [0n, 1n]
  while (r !== 0n) {
    const q = oldR / r
    ;[oldR, r] = [r, oldR - q * r]
    ;[oldS, s] = [s, oldS - q * s]
    ;[oldT, t] = [t, oldT - q * t]
  }
  if (oldR < 0n) return [-oldR, -oldS, -oldT]
  return [oldR, oldS, oldT]
}

/** Least non-negative residue of a mod m (m > 0). */
export function bmod(a: bigint, m: bigint): bigint {
  if (m <= 0n) throw new RangeError('MOD_NONPOSITIVE_MODULUS')
  const r = a % m
  return r < 0n ? r + m : r
}

export function modPow(base: bigint, exp: bigint, m: bigint): bigint {
  if (exp < 0n) return modPow(modInv(base, m), -exp, m)
  if (m === 1n) return 0n
  let result = 1n
  let b = bmod(base, m)
  let e = exp
  while (e > 0n) {
    if (e & 1n) result = (result * b) % m
    b = (b * b) % m
    e >>= 1n
  }
  return result
}

export function modInv(a: bigint, m: bigint): bigint {
  const [g, x] = begcd(bmod(a, m), m)
  if (g !== 1n) throw new RangeError('MOD_INVERSE_DOES_NOT_EXIST')
  return bmod(x, m)
}

/** Exact integer square root: largest r with r*r <= n. */
export function bisqrt(n: bigint): bigint {
  if (n < 0n) throw new RangeError('ISQRT_NEGATIVE')
  if (n < 2n) return n
  // Seed above the root from the bit length, then Newton descends exactly.
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2) + 1)
  for (;;) {
    const y = (x + n / x) >> 1n
    if (y >= x) break
    x = y
  }
  while (x * x > n) x -= 1n
  while ((x + 1n) * (x + 1n) <= n) x += 1n
  return x
}

// ---------------------------------------------------------------------------
// BigRational
// ---------------------------------------------------------------------------

export type QLike = Q | ExactRational | bigint | number | string

/** Immutable exact rational number in canonical form (implements the shared ExactRational contract). */
export class Q implements ExactRational {
  readonly num: bigint
  readonly den: bigint

  private constructor(num: bigint, den: bigint) {
    this.num = num
    this.den = den
  }

  get numerator(): bigint {
    return this.num
  }
  get denominator(): bigint {
    return this.den
  }

  /** Canonicalise any structural ExactRational (e.g. from JSON hydration). */
  static fromExact(x: ExactRational): Q {
    return Q.frac(x.numerator, x.denominator)
  }

  /** Build a canonical rational from integer numerator and denominator. */
  static frac(num: bigint, den: bigint = 1n): Q {
    if (den === 0n) throw new RangeError('Q_ZERO_DENOMINATOR')
    if (den < 0n) {
      num = -num
      den = -den
    }
    const g = bgcd(num, den)
    if (g > 1n) {
      num /= g
      den /= g
    }
    if (num === 0n) den = 1n
    return new Q(num, den)
  }

  /**
   * Coerce to Q. Numbers must be safe integers: a non-integer float is
   * rejected rather than silently rounded (CS-11, grade exact math over Q).
   * Strings accept "a", "a/b", and exact decimals such as "-0.125" or "1e-3".
   */
  static of(x: QLike, den?: QLike): Q {
    const base = Q.coerce(x)
    if (den === undefined) return base
    return base.div(Q.coerce(den))
  }

  private static coerce(x: QLike): Q {
    if (x instanceof Q) return x
    if (typeof x === 'bigint') return Q.frac(x, 1n)
    if (typeof x === 'number') {
      if (!Number.isSafeInteger(x)) throw new TypeError('Q_FLOAT_REJECTED: use Q.fromFloatExact or a decimal string')
      return Q.frac(BigInt(x), 1n)
    }
    if (typeof x === 'string') return Q.parse(x)
    if (typeof x === 'object' && x !== null && 'numerator' in x && 'denominator' in x) {
      return Q.frac(x.numerator, x.denominator)
    }
    throw new TypeError('Q_UNSUPPORTED_INPUT')
  }

  static parse(s: string): Q {
    const t = s.trim()
    const slash = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(t)
    if (slash) return Q.frac(BigInt(slash[1]), BigInt(slash[2]))
    return Q.fromDecimal(t)
  }

  /** Exact value of a decimal literal, e.g. "0.1" is exactly 1/10. */
  static fromDecimal(s: string): Q {
    const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(s.trim())
    if (!m || (m[2] === '' && (m[3] === undefined || m[3] === ''))) throw new SyntaxError(`Q_PARSE_ERROR: ${s}`)
    const sign = m[1] === '-' ? -1n : 1n
    const intPart = m[2] || '0'
    const fracPart = m[3] ?? ''
    const exp = m[4] ? Number.parseInt(m[4], 10) : 0
    let num = BigInt(intPart + fracPart) * sign
    let den = 10n ** BigInt(fracPart.length)
    if (exp > 0) num *= 10n ** BigInt(exp)
    if (exp < 0) den *= 10n ** BigInt(-exp)
    return Q.frac(num, den)
  }

  /** The exact dyadic rational equal to a finite IEEE-754 double. */
  static fromFloatExact(x: number): Q {
    if (!Number.isFinite(x)) throw new RangeError('Q_NONFINITE')
    if (x === 0) return Q.ZERO
    const buf = new DataView(new ArrayBuffer(8))
    buf.setFloat64(0, x)
    const bits = buf.getBigUint64(0)
    const sign = bits >> 63n ? -1n : 1n
    const expBits = Number((bits >> 52n) & 0x7ffn)
    const mant = bits & ((1n << 52n) - 1n)
    let m: bigint
    let e: number
    if (expBits === 0) {
      m = mant
      e = -1074
    } else {
      m = mant | (1n << 52n)
      e = expBits - 1075
    }
    return e >= 0 ? Q.frac(sign * m * (1n << BigInt(e)), 1n) : Q.frac(sign * m, 1n << BigInt(-e))
  }

  static readonly ZERO = new Q(0n, 1n)
  static readonly ONE = new Q(1n, 1n)
  static readonly TWO = new Q(2n, 1n)
  static readonly HALF = new Q(1n, 2n)
  static readonly MINUS_ONE = new Q(-1n, 1n)

  add(o: QLike): Q {
    const b = Q.of(o)
    if (this.den === b.den) return Q.frac(this.num + b.num, this.den)
    return Q.frac(this.num * b.den + b.num * this.den, this.den * b.den)
  }
  sub(o: QLike): Q {
    const b = Q.of(o)
    if (this.den === b.den) return Q.frac(this.num - b.num, this.den)
    return Q.frac(this.num * b.den - b.num * this.den, this.den * b.den)
  }
  mul(o: QLike): Q {
    const b = Q.of(o)
    return Q.frac(this.num * b.num, this.den * b.den)
  }
  div(o: QLike): Q {
    const b = Q.of(o)
    if (b.num === 0n) throw new RangeError('Q_DIVISION_BY_ZERO')
    return Q.frac(this.num * b.den, this.den * b.num)
  }
  neg(): Q {
    return new Q(-this.num, this.den)
  }
  abs(): Q {
    return this.num < 0n ? this.neg() : this
  }
  inv(): Q {
    return Q.ONE.div(this)
  }
  /** Integer power, negative exponents allowed for nonzero bases. */
  pow(k: number | bigint): Q {
    if (typeof k === 'number' && !Number.isSafeInteger(k)) throw new TypeError('Q_POW_NONINTEGER_EXPONENT')
    const e = BigInt(k)
    if (e < 0n) return this.inv().pow(-e)
    return Q.frac(this.num ** e, this.den ** e)
  }
  sign(): -1 | 0 | 1 {
    return this.num < 0n ? -1 : this.num > 0n ? 1 : 0
  }
  cmp(o: QLike): -1 | 0 | 1 {
    const b = Q.of(o)
    const l = this.num * b.den
    const r = b.num * this.den
    return l < r ? -1 : l > r ? 1 : 0
  }
  eq(o: QLike): boolean {
    const b = Q.of(o)
    return this.num === b.num && this.den === b.den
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
  isZero(): boolean {
    return this.num === 0n
  }
  isInteger(): boolean {
    return this.den === 1n
  }
  floor(): bigint {
    const q = this.num / this.den
    return this.num < 0n && q * this.den !== this.num ? q - 1n : q
  }
  ceil(): bigint {
    return -this.neg().floor()
  }
  /** Approximate double, for display and reporting only. */
  toNumber(): number {
    // Scale to keep precision for huge numerators and denominators.
    const n = this.num
    const d = this.den
    const nb = babs(n).toString(2).length
    const db = d.toString(2).length
    const shift = Math.max(0, Math.max(nb, db) - 1000)
    if (shift === 0) return Number(n) / Number(d)
    return Number(n >> BigInt(shift)) / Number(d >> BigInt(shift))
  }
  toString(): string {
    return this.den === 1n ? this.num.toString() : `${this.num}/${this.den}`
  }
  toJSON(): string {
    return this.toString()
  }

  static min(...xs: Q[]): Q {
    if (xs.length === 0) throw new RangeError('Q_MIN_EMPTY')
    return xs.reduce((a, b) => (b.lt(a) ? b : a))
  }
  static max(...xs: Q[]): Q {
    if (xs.length === 0) throw new RangeError('Q_MAX_EMPTY')
    return xs.reduce((a, b) => (b.gt(a) ? b : a))
  }
  static sum(xs: readonly Q[]): Q {
    let s = Q.ZERO
    for (const x of xs) s = s.add(x)
    return s
  }
}

export const q = (x: QLike, den?: QLike): Q => Q.of(x, den)

export function isQ(x: unknown): x is Q {
  return x instanceof Q
}

// ---------------------------------------------------------------------------
// Vectors and matrices over Q
// ---------------------------------------------------------------------------

export type QVec = readonly Q[]
export type QMat = readonly (readonly Q[])[]

export function vec(xs: readonly QLike[]): Q[] {
  return xs.map((x) => Q.of(x))
}

export function mat(rows: readonly (readonly QLike[])[]): Q[][] {
  const width = rows.length ? rows[0].length : 0
  for (const r of rows) if (r.length !== width) throw new RangeError('MAT_RAGGED_ROWS')
  return rows.map((r) => r.map((x) => Q.of(x)))
}

export function shape(m: QMat): [number, number] {
  return [m.length, m.length ? m[0].length : 0]
}

export function zeros(r: number, c: number): Q[][] {
  return Array.from({ length: r }, () => Array.from({ length: c }, () => Q.ZERO))
}

export function identity(n: number): Q[][] {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? Q.ONE : Q.ZERO)))
}

export function diag(xs: readonly QLike[]): Q[][] {
  const v = vec(xs)
  return v.map((x, i) => v.map((_, j) => (i === j ? x : Q.ZERO)))
}

export function dot(a: QVec, b: QVec): Q {
  if (a.length !== b.length) throw new RangeError('DOT_LENGTH_MISMATCH')
  let s = Q.ZERO
  for (let i = 0; i < a.length; i++) s = s.add(a[i].mul(b[i]))
  return s
}

export function vadd(a: QVec, b: QVec): Q[] {
  if (a.length !== b.length) throw new RangeError('VADD_LENGTH_MISMATCH')
  return a.map((x, i) => x.add(b[i]))
}

export function vsub(a: QVec, b: QVec): Q[] {
  if (a.length !== b.length) throw new RangeError('VSUB_LENGTH_MISMATCH')
  return a.map((x, i) => x.sub(b[i]))
}

export function vscale(a: QVec, s: QLike): Q[] {
  const k = Q.of(s)
  return a.map((x) => x.mul(k))
}

export function veq(a: QVec, b: QVec): boolean {
  return a.length === b.length && a.every((x, i) => x.eq(b[i]))
}

export function isZeroVec(a: QVec): boolean {
  return a.every((x) => x.isZero())
}

export function transpose(m: QMat): Q[][] {
  const [r, c] = shape(m)
  return Array.from({ length: c }, (_, j) => Array.from({ length: r }, (_, i) => m[i][j]))
}

export function matmul(a: QMat, b: QMat): Q[][] {
  const [ar, ac] = shape(a)
  const [br, bc] = shape(b)
  if (ac !== br) throw new RangeError('MATMUL_SHAPE_MISMATCH')
  const out = zeros(ar, bc)
  for (let i = 0; i < ar; i++)
    for (let k = 0; k < ac; k++) {
      const aik = a[i][k]
      if (aik.isZero()) continue
      for (let j = 0; j < bc; j++) out[i][j] = out[i][j].add(aik.mul(b[k][j]))
    }
  return out
}

export function matvec(a: QMat, x: QVec): Q[] {
  const [, ac] = shape(a)
  if (ac !== x.length) throw new RangeError('MATVEC_SHAPE_MISMATCH')
  return a.map((row) => dot(row, x))
}

export function madd(a: QMat, b: QMat): Q[][] {
  if (a.length !== b.length) throw new RangeError('MADD_SHAPE_MISMATCH')
  return a.map((row, i) => vadd(row, b[i]))
}

export function msub(a: QMat, b: QMat): Q[][] {
  if (a.length !== b.length) throw new RangeError('MSUB_SHAPE_MISMATCH')
  return a.map((row, i) => vsub(row, b[i]))
}

export function mscale(a: QMat, s: QLike): Q[][] {
  return a.map((row) => vscale(row, s))
}

export function meq(a: QMat, b: QMat): boolean {
  return a.length === b.length && a.every((row, i) => veq(row, b[i]))
}

export function isSquare(m: QMat): boolean {
  return m.every((r) => r.length === m.length)
}

export function isSymmetric(m: QMat): boolean {
  if (!isSquare(m)) return false
  for (let i = 0; i < m.length; i++) for (let j = 0; j < i; j++) if (!m[i][j].eq(m[j][i])) return false
  return true
}

export function trace(m: QMat): Q {
  if (!isSquare(m)) throw new RangeError('TRACE_NOT_SQUARE')
  let s = Q.ZERO
  for (let i = 0; i < m.length; i++) s = s.add(m[i][i])
  return s
}

export function matpow(m: QMat, k: number): Q[][] {
  if (!isSquare(m)) throw new RangeError('MATPOW_NOT_SQUARE')
  if (!Number.isSafeInteger(k) || k < 0) throw new RangeError('MATPOW_BAD_EXPONENT')
  let result: Q[][] = identity(m.length)
  let base: Q[][] = m.map((r) => [...r])
  let e = k
  while (e > 0) {
    if (e & 1) result = matmul(result, base)
    base = matmul(base, base)
    e >>= 1
  }
  return result
}

/** Block slice m[r0..r1) x [c0..c1). */
export function block(m: QMat, r0: number, r1: number, c0: number, c1: number): Q[][] {
  return m.slice(r0, r1).map((row) => row.slice(c0, c1))
}

export interface RrefResult {
  rref: Q[][]
  pivots: number[]
  rank: number
  /** Product of row-swap signs and pivot scalings, used by `det`. */
  detFactor: Q
}

/** Exact reduced row echelon form over Q. */
export function rref(m: QMat): RrefResult {
  const a = m.map((r) => [...r])
  const [rows, cols] = shape(a)
  const pivots: number[] = []
  let detFactor = Q.ONE
  let r = 0
  for (let c = 0; c < cols && r < rows; c++) {
    let p = -1
    for (let i = r; i < rows; i++)
      if (!a[i][c].isZero()) {
        p = i
        break
      }
    if (p < 0) continue
    if (p !== r) {
      ;[a[p], a[r]] = [a[r], a[p]]
      detFactor = detFactor.neg()
    }
    const pv = a[r][c]
    detFactor = detFactor.mul(pv)
    a[r] = a[r].map((x) => x.div(pv))
    for (let i = 0; i < rows; i++) {
      if (i === r || a[i][c].isZero()) continue
      const f = a[i][c]
      a[i] = a[i].map((x, j) => x.sub(f.mul(a[r][j])))
    }
    pivots.push(c)
    r++
  }
  return { rref: a, pivots, rank: pivots.length, detFactor }
}

export function rank(m: QMat): number {
  return rref(m).rank
}

/** Exact determinant via Gaussian elimination over Q. */
export function det(m: QMat): Q {
  if (!isSquare(m)) throw new RangeError('DET_NOT_SQUARE')
  if (m.length === 0) return Q.ONE
  const { rank: rk, detFactor } = rref(m)
  return rk < m.length ? Q.ZERO : detFactor
}

/** Exact inverse, or null when singular. */
export function inverse(m: QMat): Q[][] | null {
  if (!isSquare(m)) throw new RangeError('INVERSE_NOT_SQUARE')
  const n = m.length
  const aug = m.map((row, i) => [...row, ...identity(n)[i]])
  const { rref: r, pivots } = rref(aug)
  for (let i = 0; i < n; i++) if (pivots[i] !== i) return null
  return r.map((row) => row.slice(n))
}

export type SolveResult =
  | { kind: 'unique'; x: Q[] }
  | { kind: 'infinite'; particular: Q[]; nullspace: Q[][] }
  | { kind: 'inconsistent' }

/** Exact solve of A x = b with full solution-set classification. */
export function solve(a: QMat, b: QVec): SolveResult {
  const [rows, cols] = shape(a)
  if (b.length !== rows) throw new RangeError('SOLVE_SHAPE_MISMATCH')
  const aug = a.map((row, i) => [...row, b[i]])
  const { rref: r, pivots } = rref(aug)
  if (pivots.includes(cols)) return { kind: 'inconsistent' }
  const x = Array.from({ length: cols }, () => Q.ZERO)
  pivots.forEach((c, i) => {
    x[c] = r[i][cols]
  })
  if (pivots.length === cols) return { kind: 'unique', x }
  return { kind: 'infinite', particular: x, nullspace: nullspace(a) }
}

/** Basis of the right nullspace {x : A x = 0} over Q. */
export function nullspace(a: QMat): Q[][] {
  const [, cols] = shape(a)
  const { rref: r, pivots } = rref(a)
  const free = Array.from({ length: cols }, (_, j) => j).filter((j) => !pivots.includes(j))
  return free.map((f) => {
    const v = Array.from({ length: cols }, () => Q.ZERO)
    v[f] = Q.ONE
    pivots.forEach((pc, i) => {
      v[pc] = r[i][f].neg()
    })
    return v
  })
}

/**
 * Schur complement S = D - C A^{-1} B of the leading k x k block A of a
 * square block matrix M = [[A, B], [C, D]]. Throws when A is singular.
 */
export function schurComplement(m: QMat, k: number): Q[][] {
  if (!isSquare(m)) throw new RangeError('SCHUR_NOT_SQUARE')
  const n = m.length
  if (k <= 0 || k >= n) throw new RangeError('SCHUR_BAD_SPLIT')
  return schurFromBlocks(block(m, 0, k, 0, k), block(m, 0, k, k, n), block(m, k, n, 0, k), block(m, k, n, k, n))
}

export function schurFromBlocks(a: QMat, b: QMat, c: QMat, d: QMat): Q[][] {
  const ai = inverse(a)
  if (!ai) throw new RangeError('SCHUR_SINGULAR_PIVOT_BLOCK')
  return msub(d, matmul(c, matmul(ai, b)))
}

// ---------------------------------------------------------------------------
// Exact inertia and definiteness certificates (no eigenvalues)
// ---------------------------------------------------------------------------

export interface Inertia {
  positive: number
  zero: number
  negative: number
}

export interface CongruenceCertificate {
  /** Invertible P with P M P^T = diag(d). */
  p: Q[][]
  d: Q[]
}

/**
 * Exact congruence diagonalisation of a symmetric rational matrix:
 * returns invertible P and diagonal entries d with P M P^T = diag(d).
 * By Sylvester's law of inertia the signs of d are the inertia of M.
 */
export function congruenceDiagonalize(m: QMat): CongruenceCertificate {
  if (!isSymmetric(m)) throw new RangeError('INERTIA_NOT_SYMMETRIC')
  const n = m.length
  const a = m.map((r) => [...r])
  const p = identity(n)
  const rowOp = (target: number, src: number, f: Q): void => {
    // row_target += f * row_src, then the same on columns (congruence).
    a[target] = a[target].map((x, j) => x.add(f.mul(a[src][j])))
    for (let i = 0; i < n; i++) a[i][target] = a[i][target].add(f.mul(a[i][src]))
    p[target] = p[target].map((x, j) => x.add(f.mul(p[src][j])))
  }
  const swap = (i: number, j: number): void => {
    if (i === j) return
    ;[a[i], a[j]] = [a[j], a[i]]
    for (let r = 0; r < n; r++) [a[r][i], a[r][j]] = [a[r][j], a[r][i]]
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  for (let k = 0; k < n; k++) {
    let piv = -1
    for (let i = k; i < n; i++)
      if (!a[i][i].isZero()) {
        piv = i
        break
      }
    if (piv < 0) {
      // All remaining diagonal entries vanish: look for an off-diagonal entry.
      let found: [number, number] | null = null
      for (let i = k; i < n && !found; i++)
        for (let j = i + 1; j < n; j++)
          if (!a[i][j].isZero()) {
            found = [i, j]
            break
          }
      if (!found) break // remaining block is identically zero
      const [i, j] = found
      rowOp(i, j, Q.ONE) // new a_ii = 2 a_ij + a_jj = 2 a_ij != 0
      piv = i
    }
    swap(k, piv)
    const pv = a[k][k]
    for (let i = k + 1; i < n; i++) {
      if (a[i][k].isZero()) continue
      rowOp(i, k, a[i][k].div(pv).neg())
    }
  }
  return { p, d: a.map((r, i) => r[i]) }
}

/** Verify P M P^T = diag(d) and det P != 0, recomputed from scratch (R7). */
export function checkCongruenceCertificate(m: QMat, cert: CongruenceCertificate): boolean {
  if (!isSymmetric(m) || cert.p.length !== m.length || cert.d.length !== m.length) return false
  if (det(cert.p).isZero()) return false
  return meq(matmul(matmul(cert.p, m), transpose(cert.p)), diag(cert.d))
}

export function inertia(m: QMat): Inertia {
  const { d } = congruenceDiagonalize(m)
  let positive = 0
  let zero = 0
  let negative = 0
  for (const x of d) {
    const s = x.sign()
    if (s > 0) positive++
    else if (s < 0) negative++
    else zero++
  }
  return { positive, zero, negative }
}

export function isPositiveDefinite(m: QMat): boolean {
  if (!isSymmetric(m)) return false
  return m.length === 0 || inertia(m).positive === m.length
}

export function isPositiveSemidefinite(m: QMat): boolean {
  if (!isSymmetric(m)) return false
  return inertia(m).negative === 0
}

export interface LdlCertificate {
  /** Unit lower-triangular L. */
  l: Q[][]
  /** Diagonal of D. */
  d: Q[]
}

/**
 * Exact LDL^T factorisation without pivoting. Returns null when a leading
 * principal minor vanishes (use `congruenceDiagonalize` in that case).
 * For symmetric M: M is positive definite iff the factorisation exists and
 * every d_i > 0.
 */
export function ldlt(m: QMat): LdlCertificate | null {
  if (!isSymmetric(m)) throw new RangeError('LDLT_NOT_SYMMETRIC')
  const n = m.length
  const l = identity(n)
  const d: Q[] = []
  for (let j = 0; j < n; j++) {
    let dj = m[j][j]
    for (let k = 0; k < j; k++) dj = dj.sub(l[j][k].mul(l[j][k]).mul(d[k]))
    if (dj.isZero()) return null
    d.push(dj)
    for (let i = j + 1; i < n; i++) {
      let s = m[i][j]
      for (let k = 0; k < j; k++) s = s.sub(l[i][k].mul(l[j][k]).mul(d[k]))
      l[i][j] = s.div(dj)
    }
  }
  return { l, d }
}

/** Verify a claimed LDL^T certificate by exact recomputation (R7). */
export function checkLdlCertificate(m: QMat, cert: LdlCertificate): boolean {
  const n = m.length
  if (!isSymmetric(m) || cert.l.length !== n || cert.d.length !== n) return false
  for (let i = 0; i < n; i++) {
    if (cert.l[i].length !== n || !cert.l[i][i].eq(Q.ONE)) return false
    for (let j = i + 1; j < n; j++) if (!cert.l[i][j].isZero()) return false
  }
  return meq(matmul(matmul(cert.l, diag(cert.d)), transpose(cert.l)), m)
}

/** Verify an LDL^T positive-definiteness certificate: exact factorisation and d_i > 0. */
export function checkPositiveDefiniteCertificate(m: QMat, cert: LdlCertificate): boolean {
  return checkLdlCertificate(m, cert) && cert.d.every((x) => x.sign() > 0)
}

/**
 * Number of eigenvalues of symmetric M strictly below t, counted exactly
 * as the negative inertia of M - t I (no eigenvalue computation).
 */
export function eigenCountBelow(m: QMat, t: QLike): number {
  const tq = Q.of(t)
  return inertia(msub(m, mscale(identity(m.length), tq))).negative
}

/** True iff every eigenvalue of symmetric M lies strictly inside (lo, hi). */
export function eigenvaluesStrictlyWithin(m: QMat, lo: QLike, hi: QLike): boolean {
  const n = m.length
  const above = msub(m, mscale(identity(n), lo))
  const below = msub(mscale(identity(n), hi), m)
  return isPositiveDefinite(above) && isPositiveDefinite(below)
}

// ---------------------------------------------------------------------------
// Polynomials over Q (coefficients in ascending order: c0 + c1 x + ...)
// ---------------------------------------------------------------------------

export type QPoly = readonly Q[]

export function polyTrim(p: QPoly): Q[] {
  const out = [...p]
  while (out.length > 1 && out[out.length - 1].isZero()) out.pop()
  return out.length ? out : [Q.ZERO]
}

export function polyDegree(p: QPoly): number {
  const t = polyTrim(p)
  return t.length === 1 && t[0].isZero() ? -1 : t.length - 1
}

export function polyEval(p: QPoly, x: QLike): Q {
  const xq = Q.of(x)
  let acc = Q.ZERO
  for (let i = p.length - 1; i >= 0; i--) acc = acc.mul(xq).add(p[i])
  return acc
}

export function polyAdd(a: QPoly, b: QPoly): Q[] {
  const n = Math.max(a.length, b.length)
  return polyTrim(Array.from({ length: n }, (_, i) => (a[i] ?? Q.ZERO).add(b[i] ?? Q.ZERO)))
}

export function polyScale(a: QPoly, s: QLike): Q[] {
  return polyTrim(a.map((x) => x.mul(s)))
}

export function polyMul(a: QPoly, b: QPoly): Q[] {
  const out = Array.from({ length: a.length + b.length - 1 }, () => Q.ZERO)
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] = out[i + j].add(x.mul(y)))))
  return polyTrim(out)
}

export function polyDerivative(p: QPoly): Q[] {
  if (p.length <= 1) return [Q.ZERO]
  return polyTrim(p.slice(1).map((c, i) => c.mul(i + 1)))
}

/** Evaluate a polynomial at a square matrix (Horner). */
export function polyEvalMatrix(p: QPoly, m: QMat): Q[][] {
  const n = m.length
  let acc = zeros(n, n)
  for (let i = p.length - 1; i >= 0; i--) acc = madd(matmul(acc, m), mscale(identity(n), p[i]))
  return acc
}

/**
 * Characteristic polynomial det(x I - M) by Faddeev-LeVerrier, exact over Q.
 * Returned ascending; the leading coefficient is 1.
 */
export function charPoly(m: QMat): Q[] {
  if (!isSquare(m)) throw new RangeError('CHARPOLY_NOT_SQUARE')
  const n = m.length
  const c: Q[] = Array.from({ length: n + 1 }, () => Q.ZERO)
  c[n] = Q.ONE
  let mk = zeros(n, n)
  for (let k = 1; k <= n; k++) {
    mk = madd(matmul(m, mk), mscale(identity(n), c[n - k + 1]))
    c[n - k] = trace(matmul(m, mk)).div(-k)
  }
  return c
}

/**
 * Schur-Cohn test: true iff every root of p lies strictly inside the unit
 * disk. Exact over Q. Uses the transform q(z) = (a_n p(z) - a_0 p*(z)) / z,
 * which preserves the count of roots inside the disk when |a_0| < |a_n|.
 */
export function schurCohnStable(p: QPoly): boolean {
  let cur = polyTrim(p)
  if (polyDegree(cur) < 0) throw new RangeError('SCHUR_COHN_ZERO_POLY')
  while (cur.length > 1) {
    const n = cur.length - 1
    const a0 = cur[0]
    const an = cur[n]
    if (a0.abs().ge(an.abs())) return false
    const next: Q[] = []
    for (let i = 1; i <= n; i++) next.push(an.mul(cur[i]).sub(a0.mul(cur[n - i])))
    cur = polyTrim(next)
    if (cur.length !== n) return false // degree dropped: a root reached the circle
  }
  return true
}

/** Exact test that the spectral radius of M is strictly below r > 0. */
export function spectralRadiusBelow(m: QMat, r: QLike = 1): boolean {
  const rq = Q.of(r)
  if (rq.sign() <= 0) throw new RangeError('SPECTRAL_RADIUS_BOUND_NONPOSITIVE')
  return schurCohnStable(charPoly(mscale(m, rq.inv())))
}

/** Number of distinct real roots of p in the half-open interval (lo, hi], by Sturm's theorem on the square-free part of p. */
export function sturmRootCount(p: QPoly, lo: QLike, hi: QLike): number {
  const loQ = Q.of(lo)
  const hiQ = Q.of(hi)
  if (loQ.gt(hiQ)) throw new RangeError('STURM_INVERTED_INTERVAL')
  const pt = polyTrim(p)
  const deg = polyDegree(pt)
  if (deg < 0) throw new RangeError('STURM_ZERO_POLY')
  if (deg === 0 || loQ.eq(hiQ)) return 0

  // Square-free reduction pSf = pt / gcd(pt, pt') removes multiple-root common zeros at endpoints.
  const g = polyGcd(pt, polyDerivative(pt))
  const [pSf] = polyDivMod(pt, g)
  const seq: Q[][] = [pSf, polyDerivative(pSf)]
  while (polyDegree(seq[seq.length - 1]) > 0) {
    const r = polyRem(seq[seq.length - 2], seq[seq.length - 1])
    if (polyDegree(r) < 0) break
    seq.push(polyScale(r, -1))
  }
  const changes = (x: Q): number => {
    let count = 0
    let prev = 0
    for (const s of seq) {
      const v = polyEval(s, x).sign()
      if (v === 0) continue
      if (prev !== 0 && v !== prev) count++
      prev = v
    }
    return count
  }
  return changes(loQ) - changes(hiQ)
}

/** Exact polynomial Euclidean division over Q: returns [quotient, remainder] with a = q * b + r. */
export function polyDivMod(a: QPoly, b: QPoly): [Q[], Q[]] {
  const bt = polyTrim(b)
  const db = polyDegree(bt)
  if (db < 0) throw new RangeError('POLY_DIVISION_BY_ZERO')
  let r = polyTrim(a)
  const da = polyDegree(r)
  if (da < db) return [[Q.ZERO], r]
  const qCoeffs = Array.from({ length: da - db + 1 }, () => Q.ZERO)
  while (polyDegree(r) >= db) {
    const dr = polyDegree(r)
    const f = r[dr].div(bt[db])
    qCoeffs[dr - db] = f
    const sub = Array.from({ length: dr + 1 }, () => Q.ZERO)
    for (let i = 0; i <= db; i++) sub[i + dr - db] = bt[i].mul(f)
    r = polyTrim(r.map((x, i) => x.sub(sub[i])))
    if (r.length === 1 && r[0].isZero()) break
  }
  return [polyTrim(qCoeffs), r]
}

export function polyRem(a: QPoly, b: QPoly): Q[] {
  return polyDivMod(a, b)[1]
}

/** Monic greatest common divisor of two polynomials over Q. */
export function polyGcd(a: QPoly, b: QPoly): Q[] {
  let u = polyTrim(a)
  let v = polyTrim(b)
  while (polyDegree(v) >= 0) {
    const r = polyRem(u, v)
    u = v
    v = r
  }
  const du = polyDegree(u)
  if (du < 0) return [Q.ZERO]
  return polyScale(u, u[du].inv())
}

// ---------------------------------------------------------------------------
// Exact dimensional analysis
// ---------------------------------------------------------------------------

/** SI base dimensions, in this fixed order. */
export const BASE_DIMENSIONS = ['M', 'L', 'T', 'I', 'Theta', 'N', 'J'] as const
export type BaseDimension = (typeof BASE_DIMENSIONS)[number]

/** Exponent vector over the seven SI base dimensions, exact rational exponents. */
export type DimVector = readonly Q[]

export function dim(exps: Partial<Record<BaseDimension, QLike>>): Q[] {
  return BASE_DIMENSIONS.map((b) => Q.of(exps[b] ?? 0))
}

export const DIMENSIONLESS: DimVector = dim({})

export function dimMul(a: DimVector, b: DimVector): Q[] {
  return vadd(a, b)
}

export function dimDiv(a: DimVector, b: DimVector): Q[] {
  return vsub(a, b)
}

export function dimPow(a: DimVector, k: QLike): Q[] {
  return vscale(a, k)
}

export function dimEq(a: DimVector, b: DimVector): boolean {
  return veq(a, b)
}

export function isDimensionless(a: DimVector): boolean {
  return isZeroVec(a)
}

/**
 * Buckingham-pi basis: exponent vectors k (one per variable) with
 * sum_i k_i dim(v_i) = 0, i.e. the nullspace of the dimension matrix.
 */
export function buckinghamPi(variables: readonly DimVector[]): Q[][] {
  if (variables.length === 0) return []
  return nullspace(transpose(variables))
}

export function formatDim(a: DimVector): string {
  const parts = BASE_DIMENSIONS.map((b, i) => (a[i].isZero() ? '' : a[i].eq(1) ? b : `${b}^${a[i]}`)).filter(Boolean)
  return parts.length ? parts.join(' ') : '1'
}
