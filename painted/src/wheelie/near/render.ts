/**
 * How Wheelie was painted (the pictures on the two sheets come from here): the same plates in the same light, and as fine as one likes. closer.ts asks for a square of a picture when the eye is near (piece.ts).
 * The brush: plates in the light of the place. Everything is first measured (how near, which way it looks, what it is made of), then painted in few quiet tones with broken borders.
 */
import { type V, type F, add, cross, dir, dot, mul, norm, pt, sub } from './m3'
import type { Mesh } from './mesh'
import { clamp, fbm, ramp, rgb, sm, vn } from '../../lib'
export const IVORY = 0, DARK = 1, METAL = 2, SOLAR = 3, SEAM = 4, LINE = 5, GOLD = 6, VISOR = 7, INK = 8, GILT = 9
export interface Item { m: Mesh; f: F; id: number; b?: string }
export interface Cam { at: V; yaw: number; pitch: number; /** px for one unit at the place looked at */ zoom: number; /** how far away the eye is, 0: endless */ far: number; w: number; h: number; cx: number; cy: number }
export interface Look { name: string; pal: Record<number, string[]>; sun: V; sunK: number; sky: number; bounce: string; rim: string; rimK: number; glow: number; line: string; gold: string; flat?: string }
export const DAY: Look = {
  name: 'day', sun: [-0.55, 0.68, 0.48], sunK: 0.74, sky: 0.36, bounce: '#7fb05a', rim: '#ffffff', rimK: 0.45, glow: 0.5, line: '#5fe6ec', gold: '#ffcf70',
  pal: { 0: ['#3d4a70', '#61759a', '#97acbd', '#cdd6d2', '#f2eedd', '#fffcf0'], 1: ['#141a2c', '#20283c', '#303a50', '#465064', '#69727f', '#9ba09f'], 2: ['#3a3444', '#5c5058', '#857468', '#b19a7e', '#dcc69c', '#fff3d2'], 3: ['#0e1c44', '#16305f', '#22487c', '#3b699b', '#7ba3bc', '#e6f1ea'], 4: ['#141a2a', '#1a2030', '#232938', '#2c3140', '#383c48', '#454850'], 7: ['#0a1224', '#101c32', '#182a44', '#28425e', '#5f8098', '#e4f2ee'], 8: ['#1b2450', '#293a6e', '#3a528c', '#5270a4', '#86a0bc', '#ccd8d8'], 9: ['#4a3a3c', '#7a5a44', '#a88050', '#d2a660', '#f0c878', '#ffe6a8'] } }
/** How near the mirrored sun a cell must look to shine. */
export const GL = [0.905, 0.985]
/** A channel through which nothing runs: a groove of dark graphite. */
const IDLE = [30, 30, 48]
export interface Buf { w: number; h: number; z: Float32Array; n: Float32Array; id: Uint16Array; mat: Uint8Array; e: Float32Array }
export type Eye = { r: V; u: V; b: V; c: Cam; s: number }
const eye = (c: Cam, s: number): Eye => { const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), b: V = [cy * cp, sy * cp, sp], r: V = [-sy, cy, 0]; return { b, r, u: cross(b, r), c, s } }
/** Where a place is in the picture; the third number is how near. */
export const see = (e: Eye, p: V): V => { const d = sub(p, e.c.at), z = dot(d, e.b), k = (e.c.far ? e.c.far / (e.c.far - z) : 1) * e.c.zoom * e.s; return [e.c.cx * e.s + dot(d, e.r) * k, e.c.cy * e.s - dot(d, e.u) * k, z] }
export const project = (c: Cam, p: V) => see(eye(c, 1), p)
function raster(items: Item[], e: Eye, w: number, h: number, only = false): Buf {
  const N = w * h, B: Buf = { w, h, z: new Float32Array(N).fill(-1e9), n: only ? new Float32Array(0) : new Float32Array(N * 3), id: new Uint16Array(N), mat: new Uint8Array(N), e: only ? new Float32Array(0) : new Float32Array(N) }
  for (const { m, f, id } of items) {
    if (only && m.soft) continue
    const V = m.p.length / 3, S = new Float32Array(V * 3), M = new Float32Array(V * 3), bias = (m.bias ?? 0) * 1.5
    // How the plate stands to the eye is reckoned once for all its points: there are more than a hundred thousand of them.
    const turn = (d: V) => [dot(f.X, d), dot(f.Y, d), dot(f.Z, d)], [rx, ry, rz] = turn(e.r), [ux, uy, uz] = turn(e.u), [vx, vy, vz] = turn(e.b), o0 = sub(f.o, e.c.at), ro = dot(o0, e.r), uo = dot(o0, e.u), vo = dot(o0, e.b), zs = e.c.zoom * e.s, X0 = e.c.cx * e.s, Y0 = e.c.cy * e.s, far = e.c.far
    for (let i = 0; i < V * 3; i += 3) { const a = m.p[i], b = m.p[i + 1], c = m.p[i + 2], z = vo + a * vx + b * vy + c * vz, k = far ? (far / (far - z)) * zs : zs; S[i] = X0 + (ro + a * rx + b * ry + c * rz) * k; S[i + 1] = Y0 - (uo + a * ux + b * uy + c * uz) * k; S[i + 2] = z
      if (!only) { const p = m.n[i], q = m.n[i + 1], n = m.n[i + 2]; M[i] = p * rx + q * ry + n * rz; M[i + 1] = p * ux + q * uy + n * uz; M[i + 2] = p * vx + q * vy + n * vz } }
    for (let q = 0; q < m.i.length; q += 3) {
      const a = m.i[q], b = m.i[q + 1], c = m.i[q + 2], ay = S[a * 3 + 1], by = S[b * 3 + 1], cy = S[c * 3 + 1], y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); if (y0 > y1) continue
      const ax = S[a * 3], bx = S[b * 3], cx = S[c * 3], x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)); if (x0 > x1) continue
      const D = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(D) < 1e-9) continue
      const za = S[a * 3 + 2], zb = S[b * 3 + 2], zc = S[c * 3 + 2]
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, u = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / D, t = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / D; if (u < -1e-4 || t < -1e-4 || u + t > 1.0001) continue
        const s = 1 - u - t, z = s * za + u * zb + t * zc + bias, k = y * w + x; if (z <= B.z[k]) continue
        B.z[k] = z; B.id[k] = id; B.mat[k] = m.mat; if (only) continue
        for (let j = 0; j < 3; j++) B.n[k * 3 + j] = s * M[a * 3 + j] + u * M[b * 3 + j] + t * M[c * 3 + j]
        B.e[k] = m.t ? s * m.t[a] + u * m.t[b] + t * m.t[c] : 0
      } } }
  return B
}
/** wires: how bright each wire is at a place along it (0..1), by the id of the item. */
export function paint(items: Item[], c: Cam, L: Look, wires: (it: Item, t: number) => number, o: { ss?: number; sz?: number; black?: boolean; clay?: boolean; line?: number; grain?: number; /** what is alike is painted once */ quick?: boolean; unit?: number; /** where its own light falls on it: place, reach, colour, strength */ lamps?: { at: V; r: number; c: string; k: number }[] } = {}): Uint8ClampedArray {
  const ss = o.ss ?? 2, w = Math.round(c.w * ss), h = Math.round(c.h * ss), e = eye(c, ss), B = raster(items, e, w, h)
  const byId: Item[] = []; for (const i of items) byId[i.id] = i
  const px = c.zoom * ss, acc = new Float32Array(c.w * c.h * 4)
  // The sun looks at it too: what it cannot see lies in shade.
  const sunV = norm(L.sun), sw = norm(add(add(mul(e.r, sunV[0]), e.u, sunV[1]), e.b, sunV[2])), SZ = o.sz ?? 1500, se: Eye = (() => { const r = norm(cross([0, 0, 1], sw)), z = SZ / 170; return { r, u: cross(sw, r), b: sw, c: { ...c, far: 0, zoom: z, cx: SZ / 2, cy: SZ / 2 }, s: 1 } })()
  const sh = o.black ? null : raster(items, se, SZ, SZ, true)
  const dark = (p: V, n: V) => { const q = see(se, add(p, n, 0.35)); let a = 0, k = 0; for (let j = -1.5; j <= 1.5; j++) for (let i = -1.5; i <= 1.5; i++) { const X = Math.floor(q[0] + i * 2.6 * SZ / 1500), Y = Math.floor(q[1] + j * 2.6 * SZ / 1500); if (X < 0 || Y < 0 || X >= SZ || Y >= SZ) continue; k++; if (sh!.z[Y * SZ + X] > q[2] + 0.45) a++ } return k ? a / k : 0 }
  const NEAR14 = Array.from({ length: 14 }, (_, j) => { const g = j * 2.39996, r = Math.sqrt((j + 0.6) / 14) * 5.2; return [Math.cos(g) * r * px, Math.sin(g) * r * px, Math.cos(g) * r, -Math.sin(g) * r] }).flat()
  const occ = (x: number, y: number, z: number, n0: number, n1: number, n2: number) => { let a = 0; for (let j = 0; j < 56; j += 4) { const X = Math.round(x + NEAR14[j]), Y = Math.round(y + NEAR14[j + 1]); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const zz = B.z[Y * w + X]; if (zz < -1e8) continue; const dz = zz - z; if (dz > 9 || dz < -9) continue; const dx = NEAR14[j + 2], dy = NEAR14[j + 3], l = Math.sqrt(dx * dx + dy * dy + dz * dz), q = (dx * n0 + dy * n1 + dz * n2) / l; if (q > 0.12 && l < 9) a += (q - 0.12) * (1 - l / 9) } return clamp(1 - a / 14 * 2.3) }
  const LUT: Record<number, number[][]> = {}; for (const k in L.pal) LUT[k] = Array.from({ length: 256 }, (_, i) => { const n = 5, t = (i / 255) * n, a = Math.min(4, Math.floor(t)), f = t - a; return rgb(ramp(L.pal[k], (a + sm(0.18, 0.82, f)) / 5)) })
  const sunV0 = sw, warm = rgb(L.name === 'day' ? '#cfe6ea' : '#f2a368'), line = rgb(L.line), gold = rgb(L.gold), rim = rgb(L.rim), bo = rgb(L.bounce), S1 = 1 / (ss * ss)
  // In the middle of a plate the four small points of a point are alike: one of them is painted for all. At every edge and every line each is painted for itself.
  const quick = !!o.quick && ss === 2, D1 = Math.max(1, Math.round((o.line ?? 0.16) * px)) + 1, even = (x: number, y: number) => { const k = y * w + x, z = B.z[k], id = B.id[k], mat = B.mat[k]; if (mat === LINE || mat === GOLD || x < D1 || y < D1 || x >= w - D1 - 1 || y >= h - D1 - 1) return false
    for (const n of [k + 1, k + w, k + w + 1]) if (B.id[n] !== id || B.mat[n] !== mat || Math.abs(B.z[n] - z) > 0.4) return false; for (const n of [k + D1, k - D1, k + D1 * w, k - D1 * w]) if (B.z[n] > z + 0.4) return false; return true }, alike = quick ? new Uint8Array(w) : null
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, z = B.z[k]; if (alike && !(y & 1) && !(x & 1)) alike[x] = +(z > -1e8 && even(x, y)); if (z < -1e8) continue
    const four = alike ? alike[x & ~1] : 0; if (four && (x & 1 || y & 1)) continue; const S2 = four ? 1 : S1
    const O = (Math.floor(y / ss) * c.w + Math.floor(x / ss)), mat = B.mat[k]; let R = 0, G = 0, Bl = 0
    if (!o.black) {
      let n0 = B.n[k * 3], n1 = B.n[k * 3 + 1], n2 = B.n[k * 3 + 2]; const nl = Math.hypot(n0, n1, n2) || 1; n0 /= nl; n1 /= nl; n2 /= nl; if (n2 < 0 && mat !== LINE) { n0 = -n0; n1 = -n1; n2 = -n2 }
      if (mat === LINE || mat === GOLD) { const v = clamp(wires(byId[B.id[k]], B.e[k]) * (mat === GOLD ? 0.42 + 0.7 * n2 ** 2 : 1), 0, 1.6), C = mat === GOLD || /^(ring|bead|leaf)$/.test(byId[B.id[k]].m.wire ?? '') ? gold : line, W = mat === GOLD ? clamp(v * 1.1 - 0.6) * 0.75 : clamp(v * 0.85 - 0.25) * 0.8, off = 0.16
        for (let j = 0; j < 3; j++) { const q = mat === GOLD ? C[j] * (off + (1 - off) * Math.min(1, v)) : IDLE[j] + (C[j] - IDLE[j]) * Math.min(1, v) ** 0.8; const a = q + (255 - q) * W; if (j === 0) R = a; else if (j === 1) G = a; else Bl = a } }
      else {
        const kk = 1 / ((e.c.far ? e.c.far / (e.c.far - z) : 1) * px), p = add(add(add(c.at, e.b, z), e.r, (x + 0.5 - c.cx * ss) * kk), e.u, -(y + 0.5 - c.cy * ss) * kk), nW = add(add(mul(e.r, n0), e.u, n1), e.b, n2)
        const nd = n0 * sunV[0] + n1 * sunV[1] + n2 * sunV[2], s = nd > 0 ? (1 - dark(p, nW)) : 0, ao = occ(x, y, z, n0, n1, n2), key = Math.max(0, nd) * s
        let t = key * L.sunK * (0.55 + 0.45 * ao) + (0.12 + L.sky * (0.5 + 0.5 * nW[2]) + 0.1 * n2) * (0.25 + 0.75 * ao)
        if (mat === DARK || mat === SEAM) t *= 0.86
        // A matt sheen; glass has a small clear one.
        const hx = sunV[0], hy = sunV[1], hz = sunV[2] + 1, hl = Math.hypot(hx, hy, hz), sp = Math.max(0, (n0 * hx + n1 * hy + n2 * hz) / hl); if (s > 0.01) t += s * (mat === VISOR || mat === SOLAR ? 0.7 * sm(0.94, 0.995, sp) : mat === METAL || mat === GILT ? 0.4 * sp ** 16 : 0.12 * sp ** 9)
        if (mat === VISOR || mat === SOLAR) t = t * (mat === SOLAR ? 0.5 : 0.72) + (mat === SOLAR ? 0.12 : 0.32) * sm(0.55, 1, n1 * 0.9 + 0.35 * (1 - n2)) * ao
        const g = (o.grain ?? 1); if (g && mat !== SOLAR) { const uu = p[0] * 0.7 + p[1] * 0.45, vv = p[2]; t += g * ((fbm(uu * 0.9 + 40, vv * 0.32 + 9, 1) - 0.5) * 0.10 + (vn(uu * 5 + 7, vv * 1.1 + 3, 3) - 0.5) * 0.035) }
        const C = LUT[mat][Math.round(clamp(t) * 255)]; R = C[0]; G = C[1]; Bl = C[2]
        if (mat === SOLAR || mat === VISOR) { const V0 = norm(sub(add(c.at, e.b, c.far || 4000), p)), q = 2 * dot(V0, nW), rf = add(mul(nW, q), V0, -1), d = dot(rf, sunV0), a = (mat === SOLAR ? 0.6 * sm(GL[0], GL[1], d) : 0.42 * sm(0.72, 0.98, d)) * (0.35 + 0.65 * ao) * (nd > 0 ? 0.4 + 0.6 * s : 0.4); const aa = a * 0.55; R += (warm[0] - R) * aa + warm[0] * a * 0.42; G += (warm[1] - G) * aa + warm[1] * a * 0.36; Bl += (warm[2] - Bl) * aa + warm[2] * a * 0.36 }
        // Light thrown back by the grass from below, and the warm edge against the sky.
        const up = clamp(-nW[2]) * (mat === DARK || mat === SEAM ? 0.12 : 0.3) * ao * (1 - key); R += (bo[0] - R) * up; G += (bo[1] - G) * up; Bl += (bo[2] - Bl) * up
        const fr = sm(0.55, 0.95, 1 - n2) * clamp(n0 * 0.55 + n1 * 0.62 + 0.1) * L.rimK * (0.3 + 0.7 * ao) * (mat === SEAM ? 0 : mat === DARK ? 0.45 : 0.8); R += (rim[0] - R) * fr; G += (rim[1] - G) * fr; Bl += (rim[2] - Bl) * fr
        if (o.lamps) for (const l of o.lamps) { const d = sub(l.at, p), D = Math.hypot(...d), q = (0.25 + 0.75 * Math.max(0, dot(d, nW) / D)) * l.k * Math.max(0, 1 - D / l.r) ** 2 * (mat === DARK || mat === SEAM ? 0.22 : 1); if (q > 0.004) { const C = rgb(l.c); R += (C[0] - R * 0.35) * q; G += (C[1] - G * 0.35) * q; Bl += (C[2] - Bl * 0.35) * q } }
        // A thin line of its own dark colour where one plate ends before another; it is lost on the lit side.
        const d = Math.max(1, Math.round((o.line ?? 0.16) * px)); let ed = 0; for (const [i, j] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const zz = B.z[Y * w + X]; if (zz > z + 0.5 || (zz < -1e8 && false)) ed = Math.max(ed, 1) }
        if (ed) { const q = 0.62 * (1 - 0.35 * clamp(key)), D = LUT[mat === IVORY || mat === METAL || mat === GILT ? DARK : SEAM][40]; R += (D[0] - R) * q; G += (D[1] - G) * q; Bl += (D[2] - Bl) * q }
      } }
    R = Math.min(R, 255); G = Math.min(G, 255); Bl = Math.min(Bl, 255); acc[O * 4] += R * S2; acc[O * 4 + 1] += G * S2; acc[O * 4 + 2] += Bl * S2; acc[O * 4 + 3] += S2
  }
  const out = new Uint8ClampedArray(c.w * c.h * 4)
  for (let i = 0; i < c.w * c.h; i++) { const a = acc[i * 4 + 3]; if (a > 0) { out[i * 4] = acc[i * 4] / a; out[i * 4 + 1] = acc[i * 4 + 1] / a; out[i * 4 + 2] = acc[i * 4 + 2] / a; out[i * 4 + 3] = a * 255 } }
  return out
}

/** At play size: warm pale plates, the light high and nearly from before, so that a mirrored picture is lit alike. */
export const PLAY: Look = { ...DAY, sun: [-0.3, 0.74, 0.6], sunK: 0.8, sky: 0.3, rimK: 0.3, glow: 0.6, pal: { ...DAY.pal, 0: ['#4a4c70', '#7f86a0', '#b9b8b6', '#e4dbc6', '#fbf1d9', '#fffaec'], 1: ['#141a2c', '#1d2539', '#2a3349', '#3b455c', '#5a6272', '#8b919a'], 3: ['#0c1c4c', '#123072', '#1c4696', '#2e66b4', '#6a9cd0', '#dcecf2'], 9: ['#5a4636', '#8f6a3e', '#c4944c', '#ecbe62', '#ffdc86', '#fff0bc'] } }
