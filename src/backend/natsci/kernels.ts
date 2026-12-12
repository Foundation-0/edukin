/**
 * Shared exact kernels for the natsci spine.
 *
 * Everything here is BigInt rational arithmetic. Transcendental values
 * (exp, ln, log10, pi) never appear as floats: they are enclosed in rational
 * intervals [lo, hi] whose correctness follows from alternating-series or
 * geometric-tail remainder bounds. A claim such as "parallel-flow
 * effectiveness stays below 1/2" is decided by comparing the whole interval,
 * so the verdict is exact even though the value itself is irrational.
 */

import { Q, bisqrt, type QLike } from '../aletheia/rational'

export { Q }
export type { QLike }

export const q = (x: QLike, den?: QLike): Q => Q.of(x, den)

// ---------------------------------------------------------------------------
// Rational intervals
// ---------------------------------------------------------------------------

export interface Interval {
  readonly lo: Q
  readonly hi: Q
}

export function interval(lo: QLike, hi: QLike): Interval {
  const l = Q.of(lo)
  const h = Q.of(hi)
  if (l.gt(h)) throw new RangeError('NATSCI_INTERVAL_INVERTED')
  return { lo: l, hi: h }
}

export const point = (x: QLike): Interval => interval(x, x)

export function iContains(a: Interval, x: QLike): boolean {
  const v = Q.of(x)
  return a.lo.le(v) && v.le(a.hi)
}

export function iWidth(a: Interval): Q {
  return a.hi.sub(a.lo)
}

/** True when every point of a is strictly below every point of b. */
export function iStrictlyBelow(a: Interval, b: Interval | QLike): boolean {
  const bl = isInterval(b) ? b.lo : Q.of(b)
  return a.hi.lt(bl)
}

export function iStrictlyAbove(a: Interval, b: Interval | QLike): boolean {
  const bh = isInterval(b) ? b.hi : Q.of(b)
  return a.lo.gt(bh)
}

export function iOverlaps(a: Interval, b: Interval): boolean {
  return a.lo.le(b.hi) && b.lo.le(a.hi)
}

function isInterval(x: unknown): x is Interval {
  return typeof x === 'object' && x !== null && 'lo' in x && 'hi' in x && !(x instanceof Q)
}

export function iAdd(a: Interval, b: Interval): Interval {
  return { lo: a.lo.add(b.lo), hi: a.hi.add(b.hi) }
}

export function iSub(a: Interval, b: Interval): Interval {
  return { lo: a.lo.sub(b.hi), hi: a.hi.sub(b.lo) }
}

export function iNeg(a: Interval): Interval {
  return { lo: a.hi.neg(), hi: a.lo.neg() }
}

export function iMul(a: Interval, b: Interval): Interval {
  const c = [a.lo.mul(b.lo), a.lo.mul(b.hi), a.hi.mul(b.lo), a.hi.mul(b.hi)]
  return { lo: Q.min(...c), hi: Q.max(...c) }
}

export function iScale(a: Interval, s: QLike): Interval {
  const k = Q.of(s)
  return k.sign() >= 0 ? { lo: a.lo.mul(k), hi: a.hi.mul(k) } : { lo: a.hi.mul(k), hi: a.lo.mul(k) }
}

export function iInv(a: Interval): Interval {
  if (a.lo.sign() <= 0 && a.hi.sign() >= 0) throw new RangeError('NATSCI_INTERVAL_INVERSE_STRADDLES_ZERO')
  return { lo: a.hi.inv(), hi: a.lo.inv() }
}

export function iDiv(a: Interval, b: Interval): Interval {
  return iMul(a, iInv(b))
}

/** Outward rounding to a dyadic grid keeps interval endpoints small. */
export function roundDown(x: Q, bits = 96): Q {
  const scale = 1n << BigInt(bits)
  const n = x.num * scale
  let f = n / x.den
  if (n % x.den !== 0n && n < 0n) f -= 1n
  return Q.frac(f, scale)
}

export function roundUp(x: Q, bits = 96): Q {
  return roundDown(x.neg(), bits).neg()
}

export function iRound(a: Interval, bits = 96): Interval {
  return { lo: roundDown(a.lo, bits), hi: roundUp(a.hi, bits) }
}

// ---------------------------------------------------------------------------
// exp, ln, log10 and pi enclosures
// ---------------------------------------------------------------------------

/** e^{-y} for 0 <= y <= 1/2 by the alternating Taylor series. */
function expNegSmall(y: Q, terms: number): Interval {
  let term = Q.ONE
  let sum = Q.ONE
  let lo = Q.ZERO
  let hi = Q.ONE
  for (let k = 1; k <= terms; k++) {
    term = term.mul(y).div(k).neg()
    sum = sum.add(term)
    if (k % 2 === 1) lo = sum
    else hi = sum
  }
  if (terms % 2 === 1) {
    term = term.mul(y).div(terms + 1).neg()
    hi = sum.add(term)
  } else {
    term = term.mul(y).div(terms + 1).neg()
    lo = sum.add(term)
  }
  return { lo: Q.max(lo, Q.ZERO), hi: Q.min(hi, Q.ONE) }
}

/** Rational enclosure of e^{x} for any rational x. */
export function expInterval(x: QLike, terms = 24, bits = 128): Interval {
  const v = Q.of(x)
  if (v.isZero()) return point(1)
  const neg = v.sign() < 0
  const a = v.abs()
  let k = 0
  let y = a
  while (y.gt(Q.HALF)) {
    y = y.div(2)
    k++
  }
  let e = iRound(expNegSmall(y, terms), bits)
  for (let i = 0; i < k; i++) e = iRound(iMul(e, e), bits)
  // e now encloses e^{-|x|}
  return neg ? e : iRound(iInv(e), bits)
}

/** ln(x) for x in [1/2, 2] via 2 atanh(z), z = (x-1)/(x+1), |z| <= 1/3. */
function lnNearOne(x: Q, terms: number): Interval {
  const z = x.sub(1).div(x.add(1))
  if (z.isZero()) return point(0)
  const z2 = z.mul(z)
  let pow = z
  let sum = Q.ZERO
  for (let n = 0; n < terms; n++) {
    sum = sum.add(pow.div(2 * n + 1))
    pow = pow.mul(z2)
  }
  // tail magnitude <= |z|^{2N+1} / ((2N+1)(1 - z^2)), same sign as z
  const tail = pow.abs().div(Q.of(2 * terms + 1).mul(Q.ONE.sub(z2)))
  const a = sum.mul(2)
  const t = tail.mul(2)
  return z.sign() > 0 ? { lo: a, hi: a.add(t) } : { lo: a.sub(t), hi: a }
}

let LN2_CACHE: Interval | null = null
export function ln2Interval(): Interval {
  if (!LN2_CACHE) LN2_CACHE = iRound(lnNearOne(Q.TWO, 60), 160)
  return LN2_CACHE
}

/** Rational enclosure of ln(x) for rational x > 0. */
export function lnInterval(x: QLike, terms = 40, bits = 128): Interval {
  let v = Q.of(x)
  if (v.sign() <= 0) throw new RangeError('NATSCI_LN_NONPOSITIVE')
  let k = 0
  while (v.gt(Q.TWO)) {
    v = v.div(2)
    k++
  }
  while (v.lt(Q.HALF)) {
    v = v.mul(2)
    k--
  }
  const base = lnNearOne(v, terms)
  return iRound(iAdd(base, iScale(ln2Interval(), k)), bits)
}

export function ln10Interval(): Interval {
  return lnInterval(10, 60, 160)
}

export function log10Interval(x: QLike): Interval {
  return iRound(iDiv(lnInterval(x, 60, 160), ln10Interval()), 128)
}

/** 10^{x} for rational x. */
export function pow10Interval(x: QLike): Interval {
  const lnTen = ln10Interval()
  const v = Q.of(x)
  const lo = expInterval(lnTen.lo.mul(v), 30, 160)
  const hi = expInterval(lnTen.hi.mul(v), 30, 160)
  return v.sign() >= 0 ? { lo: lo.lo, hi: hi.hi } : { lo: hi.lo, hi: lo.hi }
}

/**
 * pi from Machin's formula pi = 16 atan(1/5) - 4 atan(1/239), each atan an
 * alternating series with the next term as remainder bound.
 */
function atanInvInterval(m: bigint, terms: number): Interval {
  const x = Q.frac(1n, m)
  const x2 = x.mul(x)
  let pow = x
  let sum = Q.ZERO
  for (let n = 0; n < terms; n++) {
    const t = pow.div(2 * n + 1)
    sum = n % 2 === 0 ? sum.add(t) : sum.sub(t)
    pow = pow.mul(x2)
  }
  const next = pow.div(2 * terms + 1)
  return terms % 2 === 0 ? { lo: sum, hi: sum.add(next) } : { lo: sum.sub(next), hi: sum }
}

let PI_CACHE: Interval | null = null
export function piInterval(): Interval {
  if (!PI_CACHE) {
    const a = iScale(atanInvInterval(5n, 40), 16)
    const b = iScale(atanInvInterval(239n, 20), 4)
    PI_CACHE = iRound(iSub(a, b), 160)
  }
  return PI_CACHE
}

export function piSquaredInterval(): Interval {
  const p = piInterval()
  return iRound(iMul(p, p), 160)
}

// ---------------------------------------------------------------------------
// Exact square roots and Chebyshev cosines
// ---------------------------------------------------------------------------

const bisqrtFloor = bisqrt

/** Exact rational square root when it exists, else null. */
export function sqrtExact(x: QLike): Q | null {
  const v = Q.of(x)
  if (v.sign() < 0) return null
  const a = bisqrtFloor(v.num)
  const b = bisqrtFloor(v.den)
  return a * a === v.num && b * b === v.den ? Q.frac(a, b) : null
}

function bigNthRootFloor(n: bigint, k: number): bigint {
  if (n < 2n) return n
  let lo = 0n
  let hi = 1n << BigInt(Math.ceil(n.toString(2).length / k) + 1)
  const kk = BigInt(k)
  while (lo < hi) {
    const mid = (lo + hi + 1n) >> 1n
    if (mid ** kk <= n) lo = mid
    else hi = mid - 1n
  }
  return lo
}

/** Exact x^(p/q) for rational x > 0 when x is a perfect q-th power, else null. */
export function ratPowExact(x: QLike, exponent: QLike): Q | null {
  const v = Q.of(x)
  const e = Q.of(exponent)
  if (v.sign() <= 0) return null
  const qd = Number(e.den)
  const a = bigNthRootFloor(v.num, qd)
  const b = bigNthRootFloor(v.den, qd)
  if (a ** e.den !== v.num || b ** e.den !== v.den) return null
  return Q.frac(a, b).pow(e.num)
}

/** Rational enclosure of sqrt(x) by integer square roots on a 2^bits grid. */
export function sqrtInterval(x: QLike, bits = 96): Interval {
  const v = Q.of(x)
  const ex = sqrtExact(v)
  if (ex) return point(ex)
  const s = 1n << BigInt(2 * bits)
  const scaled = (v.num * s) / v.den
  const r = bisqrtFloor(scaled)
  const scale = 1n << BigInt(bits)
  return { lo: Q.frac(r, scale), hi: Q.frac(r + 1n, scale) }
}

/** cos(m phi) from c = cos(phi) by the Chebyshev recurrence T_m(c). */
export function chebyshevT(m: number, c: QLike): Q {
  const x = Q.of(c)
  if (m === 0) return Q.ONE
  let a = Q.ONE
  let b = x
  for (let k = 1; k < m; k++) {
    const n = x.mul(b).mul(2).sub(a)
    a = b
    b = n
  }
  return b
}

// ---------------------------------------------------------------------------
// 2x2 exact matrices
// ---------------------------------------------------------------------------

export type M2 = readonly [Q, Q, Q, Q] // row-major [a, b, c, d]
export type V2 = readonly [Q, Q]

export function m2(a: QLike, b: QLike, c: QLike, d: QLike): M2 {
  return [Q.of(a), Q.of(b), Q.of(c), Q.of(d)]
}

export function m2mul(x: M2, y: M2): M2 {
  return [
    x[0].mul(y[0]).add(x[1].mul(y[2])),
    x[0].mul(y[1]).add(x[1].mul(y[3])),
    x[2].mul(y[0]).add(x[3].mul(y[2])),
    x[2].mul(y[1]).add(x[3].mul(y[3])),
  ]
}

export function m2vec(x: M2, v: V2): V2 {
  return [x[0].mul(v[0]).add(x[1].mul(v[1])), x[2].mul(v[0]).add(x[3].mul(v[1]))]
}

export function m2det(x: M2): Q {
  return x[0].mul(x[3]).sub(x[1].mul(x[2]))
}

export function m2trace(x: M2): Q {
  return x[0].add(x[3])
}

export function m2eq(x: M2, y: M2): boolean {
  return x.every((v, i) => v.eq(y[i]))
}

export function v2eq(x: V2, y: V2): boolean {
  return x[0].eq(y[0]) && x[1].eq(y[1])
}

export const M2_IDENTITY: M2 = m2(1, 0, 0, 1)

// ---------------------------------------------------------------------------
// Deterministic seeded sampling (for `sampled` probes with matched nulls)
// ---------------------------------------------------------------------------

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Uniform rational in [lo, hi] on a grid of `steps` cells; exact, seeded. */
export function randomRational(rng: () => number, lo: QLike, hi: QLike, steps = 1000): Q {
  const l = Q.of(lo)
  const h = Q.of(hi)
  const k = Math.floor(rng() * (steps + 1))
  return l.add(h.sub(l).mul(Q.frac(BigInt(k), BigInt(steps))))
}

/** Plain result shape returned by every exact certificate in this spine. */
export interface CertResult {
  readonly id: string
  readonly holds: boolean
  readonly oracle: 'exact' | 'sampled' | 'anchor' | 'transfer'
  readonly claim: string
  readonly values: Readonly<Record<string, string>>
}

export function cert(
  id: string,
  oracle: CertResult['oracle'],
  claim: string,
  holds: boolean,
  values: Record<string, Q | Interval | string | number | boolean>,
): CertResult {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(values)) {
    if (v instanceof Q) out[k] = v.toString()
    else if (isInterval(v)) out[k] = `[${v.lo.toNumber()}, ${v.hi.toNumber()}]`
    else out[k] = String(v)
  }
  return { id, holds, oracle, claim, values: out }
}
