/**
 * Still water, a hand deep. A small field of heights that obeys the wave equation, at a fixed step and without dice.
 * Everything that is seen comes from its slopes: the mirror picture is read a little aside where the water leans, the
 * bottom shows where it is broken, and the light it throws on the dome is the same field once more, ray by ray.
 * It sleeps, and costs nothing, while it is still.
 */
import { A, canvas, clamp, sm, vn, type G } from './lib'
/** One cell is 3 long and 3 deep; seen from above at a slant, its depth is half as high in the picture. Thirty steps a second are enough for waves as wide as these. */
const DX = 3, DY = 1.5, STEP = 1 / 30, CELL = DX * A
/** Waves run 53 a second. In air-clear water a hand deep they would run at half of that: here they are a little quicker, so that a child sees the answer at once. */
const SPEED = 53
const REST = 0.9738, LATE = 0.945, C2 = (SPEED * STEP / DX) ** 2
interface Source { x: number; y: number; t: number; a: number; f: number; r: number }
export interface Pool { x0: number; y0: number; w: number; h: number; awake: number; touch(x: number, y: number, how?: 'drop' | 'finger' | 'quick' | 'step' | 'heart'): void; /** `most`: no more steps than so many at once. A slow phone would only fall further behind with each of them: there the rings run a little slower. */ turn(dt: number, most?: number): void; /** Paints it anew; `k` > 1: only one of k strips, the next one each time, so that no single picture costs much. `nets`: false where nobody lays them on the dome. */ paint(k?: number, nets?: boolean): void; put(g: G): void; nets(g: G, a: number): void; clearSeen(x: number, y: number): number; lean(x: number, y: number): number; calmness(x: number, y: number): number; show(x: number, y: number): void; still: boolean; /** For those whom moving things make ill: the rings do not travel, one still picture of them comes and goes. */ rest: boolean; top(): number; sum(): number }
const HOW = { drop: [8.6, 1.9, 9.5], finger: [8.2, 2.1, 9], quick: [2.6, 3, 7], step: [1.3, 4.2, 5], heart: [1.7, 4, 4], once: [7, 3.3, 5] } as const
/**
 * @param mirror what the resting water shows, `bottom` what lies under it: both w x h art px, from (x0, y0)
 * @param wetAt whether there is water
 * @param axis the line about which the dome is mirrored: a ray from the water at y meets the dome at 2 axis - y
 */
export function makePool(x0: number, y0: number, W: number, H: number, mirror: Uint32Array, bottom: Uint32Array, wetAt: (x: number, y: number) => boolean, axis: number, light: (x: number, y: number) => number, open: [boolean, boolean] = [false, false]): Pool {
  const nx = Math.ceil(W / A / DX) + 3, ny = Math.ceil(H / A / DY) + 3, N = nx * ny, at = (i: number, j: number) => j * nx + i
  let h = new Float32Array(N); const v = new Float32Array(N), sx = new Float32Array(N), sy = new Float32Array(N), re = new Float32Array(N), wat = new Uint8Array(N), soft = new Float32Array(N), side = new Float32Array(N), cu = new Float32Array(N), ghosts: number[][] = [], src: Source[] = []
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = at(i, j), x = x0 + (i - 1) * DX, y = y0 + (j - 1) * DY; wat[q] = i > 0 && j > 0 && i < nx - 1 && j < ny - 1 && wetAt(x, y) ? 1 : 0; const e = Math.min(i, nx - 1 - i, ny - 1 - j); soft[q] = 1 - 0.09 * sm(9, 1, e); side[q] = (open[0] ? sm(2, 20, i) : 1) * (open[1] ? sm(2, 20, nx - 1 - i) : 1) }
  // The shore throws waves back: a dry cell beside water always stands as high as its wet neighbours.
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = at(i, j); if (wat[q]) continue; const n = [q - 1, q + 1, q - nx, q + nx].filter((p) => wat[p]); if (n.length) ghosts.push([q, ...n]) }
  const img = new ImageData(W, H), out = new Uint32Array(img.data.buffer), c = canvas(W, H), g0 = c.getContext('2d')!; out.set(mirror); g0.putImageData(img, 0, 0)
  // The light on the dome: a net of half a cell, only there where the beam is thrown back, and softer toward its rim.
  const base = new Float32Array(nx * ny); let i0 = nx, i1 = 0, j0 = ny, j1 = 0
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const b = light(x0 + (i - 1) * DX, 2 * axis - (y0 + (j - 1) * DY)); base[at(i, j)] = b; if (b > 0.02) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j) } }
  i0 = clamp(i0 - 1, 1, nx - 3); i1 = clamp(i1 + 1, i0 + 1, nx - 2); j0 = clamp(j0 - 1, 1, ny - 3); j1 = clamp(j1 + 1, j0 + 1, ny - 2)
  const lw = (i1 - i0) * 2 + 2, lh = j1 - j0 + 2, sumL = new Float32Array(lw * lh), li = new ImageData(lw, lh), lp = new Uint32Array(li.data.buffer), lc = canvas(lw, lh), lg = lc.getContext('2d')!, own = new Float32Array(lw * lh)
  // A net is never whole: here a mesh is bright, there it is torn.
  for (let j = 0, o = 0; j < lh; j++) for (let i = 0; i < lw; i++, o++) { const X = (i0 - 1) * DX + i * DY, Y = (j0 - 1 + j) * DY; own[o] = base[at(Math.min(nx - 1, i0 + (i >> 1)), Math.min(ny - 1, j0 + j))] * (0.12 + 0.88 * sm(0.36, 0.66, vn(X / 10, Y / 6, 4))) }
  let acc = 0, seen: { x: number; y: number; t: number } | null = null, fresh = true, slice = 0, casts = 0
  const rag = new Float32Array(N); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) rag[at(i, j)] = (vn((x0 + (i - 1) * DX) / 16, (y0 + (j - 1) * DY) / 8, 2) - 0.5) * 0.3
  const P: Pool = {
    x0, y0, w: W, h: H, awake: 0, still: true, rest: false,
    touch(x, y, how = 'finger') { if (P.rest) { if (how !== 'finger' && how !== 'drop') return; if (want < 1) { want = 29; if (!ready) { h.fill(0); v.fill(0) } } } const [a, f, r] = HOW[P.rest ? 'once' : how]; if (src.length > 14) src.shift(); src.push({ x, y, t: 0, a, f, r }); P.awake = 1; P.still = false },
    show(x, y) { seen = { x, y, t: 0 }; P.awake = 1; P.still = false },
    turn(dt, most = 3) {
      if (P.still) return; if (P.rest) { quietly(dt); return } acc = Math.min(acc + dt, STEP * most); let n = 0
      while (acc >= STEP) { acc -= STEP; n++; once(); if (P.still) break }
      if (n) { lay(n * STEP); stale = true }
    },
    paint(k = 1, nets = true) {
      if (!P.still) { if (P.rest ? !dirty : !stale && k < 2) return; stale = false } dirty = false
      if (P.still) { if (fresh) { out.set(mirror); g0.putImageData(img, 0, 0); lg.clearRect(0, 0, lw, lh); fresh = false } return }
      fresh = true; if (nets && (P.rest || casts++ % (k > 1 ? 5 : 2) === 0)) cast(); if (P.rest) k = 1; const K = 46 * A, K2 = 13 * A, cols = nx - 3, per = 1 / CELL; slice = (slice + 1) % k; const top = Math.floor((H * slice) / k), end = Math.floor((H * (slice + 1)) / k)
      for (let Y = top; Y < end; Y++) {
        const fy = Y / A / DY, j = fy | 0, b = fy - j, q0 = (j + 1) * nx + 1, o0 = Y * W
        for (let i = 0; i < cols; i++) {
          const q = q0 + i, x1 = i * CELL; if (x1 >= W) break
          const a0 = sx[q] + (sx[q + nx] - sx[q]) * b, a1 = sx[q + 1] + (sx[q + nx + 1] - sx[q + 1]) * b, b0 = sy[q] + (sy[q + nx] - sy[q]) * b, b1 = sy[q + 1] + (sy[q + nx + 1] - sy[q + 1]) * b, r0 = re[q] + (re[q + nx] - re[q]) * b, r1 = re[q + 1] + (re[q + nx + 1] - re[q + 1]) * b, n = x1 + CELL > W ? W - x1 : CELL
          // Less than half a pixel aside is not aside at all.
          if (a0 < EVEN && a0 > -EVEN && a1 < EVEN && a1 > -EVEN && b0 < EVEN && b0 > -EVEN && b1 < EVEN && b1 > -EVEN && r0 < 0.02 && r1 < 0.02) { for (let p = 0; p < n; p++) out[o0 + x1 + p] = mirror[o0 + x1 + p]; continue }
          const c0 = cu[q] + (cu[q + nx] - cu[q]) * b, c1 = cu[q + 1] + (cu[q + nx + 1] - cu[q + 1]) * b
          for (let p = 0; p < n; p++) {
            const u = p * per, a = a0 + (a1 - a0) * u, d = b0 + (b1 - b0) * u, r = r0 + (r1 - r0) * u, x = x1 + p
            let X = Math.floor(x + a * K + 0.5), Z = Math.floor(Y + d * K + 0.5); X = X < 0 ? -X : X >= W ? 2 * W - 2 - X : X; Z = Z < 0 ? -Z : Z >= H ? 2 * H - 2 - Z : Z; if (X < 0 || X >= W) X = x; if (Z < 0 || Z >= H) Z = Y
            const m = mirror[Z * W + X], e = d * 0.85 + a * 0.45; if (r <= 0.02 && e <= 0.03 && e >= -0.03) { out[o0 + x] = m; continue } let R = m & 255, G = (m >> 8) & 255, B = (m >> 16) & 255
            if (r > 0.02) { let bx = (x + a * K2) | 0, by = (Y + d * K2) | 0; bx = bx < 0 ? 0 : bx >= W ? W - 1 : bx; by = by < 0 ? 0 : by >= H ? H - 1 : by; const w = bottom[by * W + bx], s = r > 1 ? 1 : r, l = (c0 + (c1 - c0) * u) * s; R += ((w & 255) - R) * s; G += (((w >> 8) & 255) - G) * s; B += (((w >> 16) & 255) - B) * s; if (l > 0) { R += (255 - R) * l; G += (253 - G) * l; B += (238 - B) * l } }
            // A line of light runs where the water leans to the beam, a line of shade where it leans away.
            if (e > 0.03) { const s = (e - 0.03) / (0.1 + e); R += (255 - R) * s; G += (238 - G) * s; B += (190 - B) * s } else if (e < -0.03) { const s = (-0.03 - e) * 0.62 / (0.14 - e); R += (112 - R) * s; G += (58 - G) * s; B += (66 - B) * s }
            out[o0 + x] = (0xff000000 | (B << 16) | (G << 8) | R) >>> 0
          }
        }
      }
      g0.putImageData(img, 0, 0, 0, top, W, end - top)
    },
    put(g) { if (P.rest && !P.still) { under ??= (() => { const u = canvas(W, H); u.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(mirror.buffer as ArrayBuffer), W, H), 0, 0); return u })(); g.drawImage(under, x0, y0, W / A, H / A); g.globalAlpha = seem; g.drawImage(c, x0, y0, W / A, H / A); g.globalAlpha = 1 } else g.drawImage(c, x0, y0, W / A, H / A) },
    /** The net lies on the dome as the water lies below it, upside down: a ring out there is a ring up here. */
    nets(g, a) { if (P.still || a < 0.01) return; g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = a * (P.rest ? seem : 1); g.translate(0, 2 * axis); g.scale(1, -1); g.imageSmoothingEnabled = true; g.drawImage(lc, x0 + (i0 - 1) * DX, y0 + (j0 - 1) * DY, lw * DY, lh * DY); g.restore() },
    clearSeen: (x, y) => re[clampAt(x, y)] * (P.rest ? seem : 1), lean: (x, y) => (P.rest ? 0 : sx[clampAt(x, y)]), calmness: (x, y) => 1 - clamp(re[clampAt(x, y)] * 2.6) * (P.rest ? seem : 1), top: () => { let a = 0; for (let q = 0; q < N; q++) a = Math.max(a, Math.hypot(sx[q], sy[q])); return a }, sum: () => { let s = 0; for (let q = 0; q < N; q++) s = (s * 31 + Math.round(h[q] * 1e5)) | 0; return s },
  }
  /** Nothing leans enough to be seen any more: the mirror is whole. */
  const EVEN = 0.49 / (46 * A), flat = () => { for (let q = 0; q < N; q++) if (sx[q] > EVEN || sx[q] < -EVEN || sy[q] > EVEN || sy[q] < -EVEN || re[q] > 0.02) return false; return true }
  /** One step of the water. */
  const once = () => {
        // Where something fell in, the hollow swings up and down a few times: that makes the train of rings.
        for (let k = src.length - 1; k >= 0; k--) { const s = src[k]; s.t += STEP; const p = -s.a * Math.sin(s.t * s.f * 6.2832) * Math.exp(-s.t * s.f * 0.75) * STEP * s.f * 6.2; if (s.t * s.f > 4) { src.splice(k, 1); continue } const R = Math.ceil((s.r * 2.2) / DX), ci = Math.round((s.x - x0) / DX) + 1, cj = Math.round((s.y - y0) / DY) + 1; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = ci + i, b = cj + j; if (a < 1 || b < 1 || a >= nx - 1 || b >= ny - 1) continue; const q = b * nx + a; if (wat[q]) h[q] += p * Math.exp(-(i * i + j * j) * DX * DX / (s.r * s.r)) } }
        for (const n of ghosts) { let s = 0; for (let k = 1; k < n.length; k++) s += h[n[k]]; h[n[0]] = s / (n.length - 1) }
        // When it is nearly at rest it comes to rest soon, and the mirror is whole again.
        const thick = P.rest ? 0.024 : 0.055, rub = !P.rest && !src.length && P.awake < 1.2 ? LATE : REST; let e = 0; for (let j = 1; j < ny - 1; j++) for (let q = j * nx + 1, z = j * nx + nx - 1; q < z; q++) { if (!wat[q]) continue; const lap = h[q - 1] + h[q + 1] + h[q - nx] + h[q + nx] - 4 * h[q]; v[q] = (v[q] + C2 * lap) * rub * soft[q]; const a = v[q] < 0 ? -v[q] : v[q]; if (a > e) e = a }
        for (let q = nx; q < N - nx; q++) if (wat[q]) { h[q] = (h[q] + v[q]) * 0.9988 }
        // A breath of thickness, so that no single cell trembles by itself.
        for (let j = 1; j < ny - 1; j++) for (let q = j * nx + 1, z = j * nx + nx - 1; q < z; q++) if (wat[q]) v[q] += thick * (v[q - 1] + v[q + 1] + v[q - nx] + v[q + nx] - 4 * v[q])
        if (seen && !P.rest) { seen.t += STEP; if (seen.t > 9) seen = null }
        if (!(e < 90)) { h.fill(0); v.fill(0); src.length = 0; e = 0 }
        P.awake = Math.max(e * 3, P.awake * 0.97); if (!P.rest && P.awake < 0.2 && !src.length && !seen && flat()) { h.fill(0); v.fill(0); re.fill(0); sx.fill(0); sy.fill(0); P.still = true; P.awake = 0; fresh = true }
  }
  /** How it leans, and how broken the mirror is. */
  const lay = (dt: number) => {
      const k = 1 / (2 * DX), fall = Math.exp(-dt / 0.55)
      for (let j = 1; j < ny - 1; j++) for (let i = 1, q = j * nx + 1; i < nx - 1; i++, q++) { const a = (h[q + 1] - h[q - 1]) * k, b = (h[q + nx] - h[q - nx]) * k; sx[q] = a; sy[q] = b; let r = re[q] * fall; const l = 4 * h[q] - h[q + 1] - h[q - 1] - h[q + nx] - h[q - nx]; cu[q] = l > 0 ? (l * 1.1) / (0.5 + l * 1.1) : 0; const m = side[q] * Math.min(P.rest ? 0.5 : 0.34, (Math.abs(a) + Math.abs(b)) * (P.rest ? 1.7 : 1.1) - 0.14); if (m > r) r += (m - r) * 0.2
        re[q] = r }
      if (seen) { const s = seen; for (let j = 1; j < ny - 1; j++) { const y = y0 + (j - 1) * DY; for (let i = 1; i < nx - 1; i++) { const q = j * nx + i, x = x0 + (i - 1) * DX, d = Math.hypot(x - s.x, (y - s.y) * 2) / SPEED + rag[q], u = s.t - d - 0.12, r = side[q] * (P.rest ? 0.9 : 0.7 * (1 - sm(0.75, 2.1, u))) * sm(0, 0.4, u); if (r > re[q]) re[q] = r } } }
  }
  let want = 0, stale = false, ready = false, dirty = false, seem = 0, held = 0, under: HTMLCanvasElement | null = null
  /** A few steps at a time out of sight; then that one moment stands there, comes slowly and goes slowly. */
  const quietly = (dt: number) => {
    if (want > 0 && (seem <= 0 || ready)) { for (let k = 0; k < 5 && want > 0; k++) { once(); want-- } if (want < 1) { if (seen) seen.t = 2.7; re.fill(0); for (let k = 0; k < 14; k++) lay(0.0001); ready = dirty = true; held = 0; v.fill(0); src.length = 0 } return }
    held += dt; const go = held < 0.7 ? held / 0.7 : held < 2.6 ? 1 : 1 - (held - 2.6) / 1.5; seem = clamp(go)
    if (held > 4.1) { seen = null; ready = false; h.fill(0); v.fill(0); re.fill(0); sx.fill(0); sy.fill(0); P.still = true; P.awake = 0; fresh = true; src.length = 0; want = 0; seem = 0 }
  }
  const clampAt = (x: number, y: number) => at(clamp(Math.round((x - x0) / DX) + 1, 1, nx - 2), clamp(Math.round((y - y0) / DY) + 1, 1, ny - 2))
  /** Every ray that comes up from the water lands where its slope sends it. Where many land it is bright: these are the nets. */
  const cast = () => {
    // Steep water sends its rays aside, but never very far: so great waves too draw nets, and not fog.
    sumL.fill(0); const K = 66 / DY, lean = (v: number) => v / (1 + 8 * (v < 0 ? -v : v))
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const q = at(i, j); if (!wat[q]) continue; const a = lean(sx[q]), b = lean(sy[q]), a1 = lean(sx[q + 1]), b1 = lean(sy[q + 1])
      for (let k = 0; k < 2; k++) { const X = (i - i0) * 2 + k + (k ? (a + a1) / 2 : a) * K, Y = j - j0 + (k ? (b + b1) / 2 : b) * K, m = Math.floor(X), n = Math.floor(Y); if (m < 0 || n < 0 || m >= lw - 1 || n >= lh - 1) continue; const u = X - m, z = Y - n, o = n * lw + m; sumL[o] += (1 - u) * (1 - z); sumL[o + 1] += u * (1 - z); sumL[o + lw] += (1 - u) * z; sumL[o + lw + 1] += u * z } }
    for (let o = 0; o < lp.length; o++) { let s = own[o] > 0.02 ? sumL[o] - 1.12 : 0; s = s <= 0 ? 0 : (own[o] * s * 1.5) / (0.5 + s); lp[o] = s > 0.01 ? ((((s > 1 ? 1 : s) * 255) | 0) << 24) | 0x9cdcff : 0 }
    lg.putImageData(li, 0, 0)
  }
  return P
}
