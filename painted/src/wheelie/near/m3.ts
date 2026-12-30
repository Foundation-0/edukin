/** Small sums in three directions. x forward, y to its left, z up. A frame is where something is and how it is turned. */
export type V = [number, number, number]
export const v = (x = 0, y = 0, z = 0): V => [x, y, z]
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a: V) => Math.hypot(a[0], a[1], a[2])
export const norm = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const mixv = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export interface F { o: V; X: V; Y: V; Z: V }
export const world = (o: V = [0, 0, 0]): F => ({ o, X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] })
export const dir = (f: F, a: V): V => [a[0] * f.X[0] + a[1] * f.Y[0] + a[2] * f.Z[0], a[0] * f.X[1] + a[1] * f.Y[1] + a[2] * f.Z[1], a[0] * f.X[2] + a[1] * f.Y[2] + a[2] * f.Z[2]]
export const pt = (f: F, a: V): V => add(f.o, dir(f, a))
const spin = (a: V, b: V, t: number): [V, V] => { const c = Math.cos(t), s = Math.sin(t); return [add(mul(a, c), b, s), add(mul(b, c), a, -s)] }
/** Turned about its own axes. pitch: plus bows forward. yaw: plus to its left. roll: plus leans to its right. */
export const yaw = (f: F, t: number): F => { const [X, Y] = spin(f.X, f.Y, t); return { ...f, X, Y } }
export const pitch = (f: F, t: number): F => { const [Z, X] = spin(f.Z, f.X, t); return { ...f, X, Z } }
export const roll = (f: F, t: number): F => { const [Y, Z] = spin(f.Y, f.Z, t); return { ...f, Y, Z } }
export const move = (f: F, a: V): F => ({ ...f, o: pt(f, a) })
/** A bone from a to b: its Z runs along it, its X as near to `front` as it can. */
export const aim = (a: V, b: V, front: V): F => { const Z = norm(sub(b, a)), Y = norm(cross(Z, front)), X = cross(Y, Z); return { o: a, X, Y, Z } }
/** Knee or elbow between two ends. */
export const knee = (a: V, b: V, l1: number, l2: number, to: V): V => { const d = sub(b, a), D = Math.min(len(d), l1 + l2 - 1e-3), n = norm(d), x = (D * D + l1 * l1 - l2 * l2) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = norm(add(to, n, -dot(to, n))); return add(add(a, n, x), p, h) }
