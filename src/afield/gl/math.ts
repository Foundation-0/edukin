// The little linear algebra a camera needs. Matrices are column-major, as WebGL reads them.
export type Vec3 = readonly [number, number, number]
export type Mat4 = Float32Array

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export function normalize(a: Vec3): Vec3 {
  const len = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / len, a[1] / len, a[2] / len]
}

/** A perspective view: `fovY` is the full vertical angle in radians. Depth runs from -1 (near) to 1 (far). */
export function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2),
    m = new Float32Array(16)
  m[0] = f / aspect
  m[5] = f
  m[10] = (far + near) / (near - far)
  m[11] = -1
  m[14] = (2 * far * near) / (near - far)
  return m
}

/** The camera's own axes: `right` and `up` across the screen, `forward` into it. */
export function basis(eye: Vec3, target: Vec3, up: Vec3 = [0, 1, 0]) {
  const forward = normalize(sub(target, eye)),
    right = normalize(cross(forward, up))
  return { right, up: cross(right, forward), forward }
}

export function lookAt(eye: Vec3, target: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  const { right: r, up: u, forward: f } = basis(eye, target, up),
    m = new Float32Array(16)
  m[0] = r[0]
  m[4] = r[1]
  m[8] = r[2]
  m[1] = u[0]
  m[5] = u[1]
  m[9] = u[2]
  m[2] = -f[0]
  m[6] = -f[1]
  m[10] = -f[2]
  m[12] = -dot(r, eye)
  m[13] = -dot(u, eye)
  m[14] = dot(f, eye)
  m[15] = 1
  return m
}

/** a times b: b is applied first. */
export function multiply(a: Mat4, b: Mat4): Mat4 {
  const m = new Float32Array(16)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
      m[c * 4 + r] = s
    }
  return m
}

/** Where a point lands: x and y from -1 to 1 across the screen, and `w` (positive in front of the camera). */
export function project(m: Mat4, p: Vec3) {
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]
  return {
    x: (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w,
    y: (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w,
    w,
  }
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const smooth = (t: number) => {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** The shortest way round from angle a to angle b, in radians. */
export function turn(a: number, b: number) {
  let d = (b - a) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return d
}
