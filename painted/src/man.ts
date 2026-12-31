/**
 * Professor A, drawn in the kin engine, as the explorer is: the same volumes, light, line and matt paint.
 *
 *   const him = makeProfessor()            one painter; give it `looks.keeper` or another look for the other designs
 *   const paper = him({ yaw, rig, t })     paints him; the ground under him is at (paper.ox, paper.oy) of paper.art
 *   rigOf('stand' | 'walk' | ..., time)    a pose, see acts.ts
 *   newMan(), stepMan(m, dt, wish)         him as somebody who lives: he goes from pose to pose by himself, see acts.ts
 *
 * yaw: 0 looks east, PI / 2 to us, -PI / 2 away. All lengths are world px (he is 62 tall, the child 38, a young kin 34).
 */
import { snug, type Box, type Frame, type Paper, type Spot } from './kin/paper'
import { Palette } from './kin/palette'
import { aimFrame, frame, setFrame } from './kin/body'
import { joint, clamp, mix } from './kin/math'
import { place } from './kin/strand'

export type V3 = [number, number, number]
/** One hand: where the wrist is (forward, to his right, up, from the ground under him), where the elbow points, where the fingers and the palm look, how open it is. */
export interface Hand { at: V3; el: V3; dir: V3; palm: V3; open: number }
/** One foot: its ankle, toes up (radians), turned out, and where the knee points. */
export interface Foot { at: V3; pitch: number; out: number; knee: V3 }
export interface Face { /** 0 shut, 1 open */ lid: number; /** -1 drawn down, 1 lifted */ brow: number; /** one brow higher */ wry: number; /** -1 sad, 0 calm, 1 glad */ smile: number; /** 0 shut, 1 laughing */ mouth: number; gx: number; gy: number }
/** Everything that can move on him, as plain numbers, so that one pose melts into another. Lean and look: forward and up are plus. */
export interface Rig {
  hip: V3; turn: number; roll: number
  lean: number; bend: number; side: number; twist: number; shrug: number
  head: V3; neck: number
  hands: [Hand, Hand]; feet: [Foot, Foot]
  face: Face
  /** What hangs loose, pushed forward and to his right. */
  sway: [number, number]
  /** 1: the skirts lie on a seat. */
  seat: number
}
export type Held = 'jar' | 'lens' | 'spool' | 'clock' | 'bare' | 'ribbon' | 'pin' | 'hat' | null
export interface Pose { yaw: number; rig: Rig; t?: number; wind?: number; hold?: Held; /** he sits on his own three legged stool */ stool?: boolean; /** only his bare arms and what they hold, to lay over a table */ arms?: boolean; plain?: boolean; /** his hat is on */ hat?: boolean; /** and is tied on with string, 0 to 1 */ string?: number; /** and the air pulls at it, 0 to 1 */ brim?: number; /** seeds in his beard, 0 to 1 */ fluff?: number }

/** What he wears. */
export interface Look { kind: 'waistcoat' | 'jumper' | 'coat'; cloth: string[]; lining: string[]; shirt: string[]; legs: string[]; boots: string[]; mend: string[]; hem: number; flare: number; hair: number }
export const looks: Record<'walker' | 'heron' | 'keeper', Look> = {
  walker: { kind: 'waistcoat', cloth: ['#331a1c', '#56302a', '#77463a', '#96604c', '#b5806a', '#d3a792'], lining: ['#4a2c1c', '#7d4f2c', '#976438', '#b57f4c', '#cf9f6a', '#e6c494'], shirt: ['#5c4540', '#b39a88', '#d3bda0', '#ecdcbc', '#f9eed6', '#fffaec'], legs: ['#20222f', '#363c4c', '#4a5362', '#626d79', '#808b90', '#a5adaa'], boots: ['#38201c', '#5a3628', '#7a4d34', '#9a6943', '#b98759', '#d5a97c'], mend: ['#33483f', '#587263', '#75907b', '#93ab90', '#b2c4a6', '#d5dfc4'], hem: 8.5, flare: 0.7, hair: 0.66 },
  heron: { kind: 'jumper', cloth: ['#4a2c14', '#8a5a26', '#ab7630', '#cb9540', '#e2b45e', '#f4d28a'], lining: ['#4a2c14', '#8a5a26', '#ab7630', '#cb9540', '#e2b45e', '#f4d28a'], shirt: ['#5c4540', '#b39a88', '#d3bda0', '#ecdcbc', '#f9eed6', '#fffaec'], legs: ['#26202c', '#40384a', '#564c5e', '#706474', '#8f838e', '#b2a8ae'], boots: ['#2c1c20', '#4c3230', '#69473e', '#876050', '#a57f6a', '#c6a48c'], mend: ['#22383c', '#3a6a68', '#4f8a80', '#6aa898', '#92c6b2', '#c2e2cc'], hem: 0, flare: 0, hair: 1.15 },
  keeper: { kind: 'coat', cloth: ['#182c30', '#28494a', '#375f5a', '#4d7a6e', '#6d998a', '#9cbca8'], lining: ['#4a1c20', '#7c3030', '#9c443c', '#ba5e4c', '#d58468', '#eab094'], shirt: ['#5c4540', '#b39a88', '#d3bda0', '#ecdcbc', '#f9eed6', '#fffaec'], legs: ['#2c2224', '#4b3c3a', '#64524c', '#807064', '#a09080', '#c2b4a0'], boots: ['#2c1c20', '#4c3230', '#69473e', '#876050', '#a57f6a', '#c6a48c'], mend: ['#6a3414', '#b0682c', '#cf8a38', '#e6a84c', '#f5c674', '#ffe2a4'], hem: 20, flare: 3.4, hair: 0.7 },
}
const pal = (l: Look) => {
  const p = new Palette()
  return { p, cloth: p.ramp(...l.cloth), lining: p.ramp(...l.lining), shirt: p.ramp(...l.shirt), legs: p.ramp(...l.legs), boots: p.ramp(...l.boots), mend: p.ramp(...l.mend),
    skin: p.ramp('#4c2428', '#8b4c37', '#aa6642', '#c98653', '#dea26c', '#efbf8c'), hair: p.ramp('#15121c', '#1b1822', '#241f2a', '#312a35', '#463c47', '#665a62'),
    leather: p.ramp('#33191a', '#5c3326', '#7d4b33', '#9e6844', '#bd885b', '#d9ab7c'), paper: p.ramp('#6a5444', '#b39a80', '#d6c3a0', '#ecdcba', '#f8efd8', '#fffaec'), felt: p.ramp('#23223c', '#343556', '#474a70', '#62678c', '#858aa8', '#b0b4c8'), brass: p.ramp('#5a3818', '#8f6126', '#b88638', '#d8aa52', '#f0cc7c', '#ffe9b0'), glass: p.ramp('#3a6a78', '#7ab0b4', '#a0ccc8', '#c2e2da', '#dcf2e8', '#f4fff8'), wood: p.ramp('#4e2c20', '#7c5034', '#9a6a44', '#b98a5a', '#d3a97a', '#ead0a2'),
    ink: p.color('#241a24'), iris: p.color('#7a4526'), stub: p.ramp('#1d161e', '#33232a', '#4a3233', '#64463c', '#7d5a48', '#967056'), white: p.color('#f3e6d4'), shine: p.color('#fffaf0'), lip: p.color('#a4584a'), dark: p.color('#521f28'), tooth: p.color('#fff8ea'), blush: p.color('#c8644c'), tired: p.color('#9a5a44'), thread: p.color('#f4d9a2'), fluff: p.color('#fffdf4'), seed: p.color('#b9a58c') }
}
/** Lengths of his bones, px. */
export const THIGH = 14.4, SHIN = 14.2, UPPER = 10.2, FORE = 9.2, ANKLE = 2.5
const q3 = (): V3 => [0, 0, 0]
/** A place on him as the camera sees it. */
const at = (fr: Frame, v: ArrayLike<number>, o: number[] = q3()) => { place(fr, v[0], v[1], v[2], o); return o }
const along = (fr: Frame, v: ArrayLike<number>): V3 => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [0, 1, 2].map((i) => (v[0] * fr.F[i] + v[1] * fr.L[i] + v[2] * fr.U[i]) / n) as V3 }
const add = (a: ArrayLike<number>, b: ArrayLike<number>, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const lerp3 = (a: ArrayLike<number>, b: ArrayLike<number>, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

/** `box`: a smaller sheet, as in child.ts, so that he can be painted finer. */
export function makeProfessor(look: Look = looks.walker, box?: Box) {
  const ink = pal(look)
  const paper = snug(ink.p, box)
  const jumper = look.kind === 'jumper', coat = look.kind === 'coat'
  return (o: Pose) => {
    const r = o.rig, t = o.t ?? 0, p = paper, wind = o.wind ?? 0.6
    const root = frame(), hips = frame(), chest = frame(), head = frame(), ft = [frame(), frame()]
    aimFrame(root, o.yaw); setFrame(root, 0, 0, 0)
    const put = (fr: Frame, v: ArrayLike<number>) => at(root, v, fr.o)
    // The spine: the small of the back takes half of the lean, the chest all of it.
    aimFrame(hips, o.yaw + r.turn, -r.lean * 0.4, r.roll); put(hips, r.hip)
    const low = r.lean * 0.55, up = r.lean + r.bend
    const mid: V3 = [r.hip[0] + Math.sin(low) * 8, r.hip[1] + Math.sin(r.side * 0.6) * 8, r.hip[2] + Math.cos(low) * 8]
    const ch: V3 = [mid[0] + Math.sin(up) * 5.6, mid[1] + Math.sin(r.side) * 5.6, mid[2] + Math.cos(up) * 5.6]
    aimFrame(chest, o.yaw + r.twist, -up, r.side); put(chest, ch)
    const nk = up * 0.6 + r.neck
    const nb: V3 = [ch[0] + Math.sin(up) * 4.6, ch[1] + Math.sin(r.side) * 4.6, ch[2] + Math.cos(up) * 4.6]
    const hc: V3 = [nb[0] + Math.sin(nk) * 8 + 0.4, nb[1] + Math.sin(r.side * 0.5 + r.head[2] * 0.5) * 8, nb[2] + Math.cos(nk) * 8]
    // A face that goes sideways is turned a little to us, as the child's is.
    const sy = Math.sin(o.yaw), tw = sy > -0.35 ? 0.28 * Math.cos(o.yaw) * Math.min(1, (sy + 0.35) * 2.5) : 0
    aimFrame(head, o.yaw + r.head[0] + tw, r.head[1], r.head[2]); put(head, hc)
    // Legs and arms find their own knees and elbows.
    const S = [-1, 1]
    const hipJ = S.map((s) => at(hips, [0, s * 2.3, -0.6])), ank = r.feet.map((f) => at(root, f.at))
    const knee = S.map((_, i) => { const k = q3(); joint(hipJ[i], ank[i], THIGH, SHIN, along(root, r.feet[i].knee), k); return k })
    const sho: V3[] = S.map((s): V3 => at(chest, [-0.2, s * (jumper ? 5.6 : 5.6), 2.6 + r.shrug]) as unknown as V3)
    // A hand that is too far away stays at the end of its arm.
    const wr = r.hands.map((h, i) => { const w = at(root, h.at), a = sho[i], d = Math.hypot(w[0] - a[0], w[1] - a[1], w[2] - a[2]), m = UPPER + FORE - 0.15; return d > m ? lerp3(a, w, m / d) : (w as V3) })
    const elb = S.map((_, i) => { const e = q3(); joint(sho[i], wr[i], UPPER, FORE, along(root, r.hands[i].el), e); return e })
    const away = head.F[2] < -0.15, back = chest.F[2] < -0.05
    p.begin()
    p.key(r.face.lid * 9 + r.face.mouth * 3 + r.face.smile)

    const bare = (i: number, Z: number) => { const E = elb[i], H = wr[i], c = lerp3(E, H, o.arms ? 0.22 : 0); p.part({ z: Z, ramp: ink.skin, k: 1.1, shade: o.arms ? 1.6 : 1, thin: true, bias: 0.02 }); p.limb(...c, 1.65, ...H, 1.1); if (!o.arms) p.limb(...lerp3(sho[i], E, 0.75), 1.65, ...E, 1.7); hand(p, r.hands[i], H, root, S[i], ink, o) }
    if (o.arms) { for (const i of [0, 1]) bare(i, i); if (o.hold) held(p, o.hold, lerp3(wr[0], wr[1], 0.5), root, r, ink); p.finish(true); return p }

    // ---- legs
    for (const i of [0, 1]) {
      const s = S[i], z = s * hips.L[2] * 5 - 58 + (knee[i][2] - hipJ[i][2]) * 0.5, f = ft[i], ff = r.feet[i]
      aimFrame(f, o.yaw + r.turn * 0.3 + s * ff.out, ff.pitch, 0); f.o = [ank[i][0], ank[i][1], ank[i][2]]
      const H = hipJ[i], K = knee[i], A = ank[i], calf = lerp3(K, A, 0.34)
      // The cloth is loose at the knee and falls in on the boot.
      p.part({ z: z + 1, ramp: ink.legs, k: 2, shade: 1, dark: 0.12, grad: 0.06, tint: (a: Spot) => { if (a.along > 0.9) a.t += 0.13; else if (a.along > 0.87) a.t -= 0.16 } })
      p.limb(H[0], H[1], H[2], 3.1, K[0], K[1], K[2], 2.3, 0, 0.3); p.limb(K[0], K[1], K[2], 2.3, ...lerp3(K, A, 0.76), 1.85, 0.3, 1); void calf
      p.part({ z: z + (s * f.L[2] > 0 ? 2 : 0.5), ramp: ink.boots, k: 1.1, shade: 1, bias: 0.0, frame: f, tint: (a: Spot) => { if (a.u < -1.95 && a.nu < 0.4) a.t -= 0.22 }, after: (pp) => { if (o.plain) return; const a = q3(), b = q3(); if (s * f.L[2] > -0.3 || f.F[2] > 0) { place(f, 1.9, s * 1.2, -0.1, a); place(f, 1.5, -s * 0.9, 0.5, b); pp.pen([...a.slice(0, 2), ...b.slice(0, 2)], 2, 0.22, ink.p.of(ink.boots, 0), 1, 0.4, 0.7) } } })
      const sh = lerp3(K, A, 0.8)
      p.limb(sh[0], sh[1], sh[2], 1.6, A[0], A[1], A[2], 1.65)
      p.ball(f, -0.4, 0, -0.9, 2.0, 1.6, 1.6); p.ball(f, 2.1, 0, -1.25, 2.5, 1.65, 1.25); p.ball(f, 3.7, 0, -1.5, 1.7, 1.5, 1.0)
      if (!o.plain && i === 1 && !coat) { // One knee has been mended: eight threads that meet in one point.
        const n: V3 = along(root, ff.knee), c = add(lerp3(H, K, 0.9), n, 1.2)
        if (n[2] > 0.12) p.part({ z: z + 1.5, ramp: ink.mend, k: 0.3, thin: true, shade: 0, soft: true, bias: 0.02, after: (pp) => { for (let j = 0; j < 4; j++) { const a = (j / 4) * Math.PI + 0.2, L = j & 1 ? 1.1 : 1.5; pp.pen([c[0] - Math.cos(a) * L * 0.8, c[1] - Math.sin(a) * L, c[0] + Math.cos(a) * L * 0.8, c[1] + Math.sin(a) * L], 2, 0.16, ink.p.of(ink.mend, 0), 1, 0.2, 0.8) } } })
        if (n[2] > 0.12) p.flat([c[0] - 1.5, c[1] - 1.7, c[0] + 1.6, c[1] - 1.8, c[0] + 1.5, c[1] + 1.8, c[0] - 1.6, c[1] + 1.7], 4, c[2] + 1.6, 0.5)
      }
    }
    if (o.stool) { // Three legs and a round seat, worn to a shine.
      const u = r.hip[2] - 3.6, f = r.hip[0]
      p.part({ z: -57.5, ramp: ink.wood, k: 0.4, shade: 0.8, bias: -0.12, thin: true }); for (const a of [0.5, 2.6, 4.7]) p.bone(root, f + Math.cos(a) * 2.6, Math.sin(a) * 2.6, u - 1, 0.8, f + Math.cos(a) * 5, Math.sin(a) * 5, 0.6, 0.7)
      p.part({ z: -57, ramp: ink.wood, k: 0.6, shade: 1.4, bias: -0.04 }); p.ball(root, f, 0, u - 0.6, 5.2, 5.2, 1.1) }
    // The seat of the trousers.
    p.part({ z: -40, ramp: ink.legs, k: 1.2, shade: 1, dark: 0.12 }); p.ball(hips, -0.2, 0, 0.4, 3.5, 4.3, 3.4)

    // ---- skirts of the coat: strips of cloth that hang from the waist round him, slit behind, open in front
    if (look.hem) {
      const cols = 6, gap = coat ? 0.36 : 0.95, L0 = look.hem, L = L0, flut = Math.sin(t * 5.1) * 0.35 + Math.sin(t * 8.3 + 1) * 0.2
      const W = Math.cos(o.yaw) * -wind, WL = Math.sin(o.yaw) * wind // the wind goes east: how it pushes him from his own side
      for (const i of [0, 1]) {
        const s = S[i], th = [r.feet[i].at[0], 0], K0 = (() => { const k = knee[i], d = add(k, hipJ[i], -1), F = root.F, U = root.U; return [d[0] * F[0] + d[1] * F[1] + d[2] * F[2], d[0] * U[0] + d[1] * U[1] + d[2] * U[2]] })(); void th
        const ang = Math.atan2(K0[0], -K0[1])
        const front: number[][] = [], behind: number[][] = []
        for (let c = 0; c < cols; c++) {
          const u = c / (cols - 1), a = s * mix(gap, Math.PI - (coat ? 0.12 : 0.45), u), ca = Math.cos(a), sa = Math.sin(a)
          const b0 = at(hips, [ca * 3.9, sa * 4.7, 3]), L = coat ? L0 : L0 + (ca < 0 ? -ca * 0.5 : ca * 0.6)
          // Natural fall, a little out; the thigh pushes it in front, the going and the wind push it behind.
          let fa = (ca * look.flare) / L + r.sway[0] * 0.05 * (0.5 + 0.5 * u) - W * 0.13 + (flut * 0.05 * wind) * (0.4 + u), la = (sa * look.flare * (coat ? 1.1 : 0.5)) / L + r.sway[1] * 0.05 + WL * 0.1
          if (ca > -0.2) fa = Math.max(fa, ang * clamp(ca + 0.55, 0, 1) * (coat || r.seat || ang > 1 ? 1 : 0.62) + 0.05); else if (!r.seat) fa = Math.min(fa, ang * 0.75 - 0.04)
          const fall = (k: number) => { const x = fa * k, y = la * k, m = Math.hypot(Math.sin(x), Math.sin(y), Math.cos(x)); return [Math.sin(x) / m, Math.sin(y) / m, -Math.cos(x) / m] }
          const l1 = L * 0.52, l2 = (L * 0.48) * (1 - 0.06 * Math.abs(Math.sin(c * 2.4))), d1 = fall(1), d2 = fall(ang > 0.9 && ca > -0.2 ? 0.45 : 1.12)
          const e0 = [r.hip[0] + ca * 3.9, r.hip[1] + sa * 4.7, r.hip[2] + 3], e1 = [e0[0] + d1[0] * l1, e0[1] + d1[1] * l1, e0[2] + d1[2] * l1], e2 = [e1[0] + d2[0] * l2, e1[1] + d2[1] * l2, e1[2] + d2[2] * l2]
          if (e1[2] < 1.2) e1[2] = 1.2; if (e2[2] < 0.9) { e2[0] += ca * (0.9 - e2[2]) * 0.5; e2[1] += sa * (0.9 - e2[2]) * 0.4; e2[2] = 0.9 }
          const p1 = at(root, e1), p2 = at(root, e2), n = ca * root.F[2] + sa * root.L[2]
          ;(n > -0.12 ? front : behind).push([b0[0], b0[1], b0[2], 1.25, p1[0], p1[1], p1[2], 1.4, p2[0], p2[1], p2[2], 1.25])
        }
        const lay = (list: number[][], z: number, ramp: number, bias: number) => { if (!list.length) return
          // Its light comes from how it hangs, not from the strips it is made of: one broad sheet with two or three soft folds.
          p.part({ z, ramp, k: 1.6, shade: 1, frame: hips, tint: (a: Spot) => { const q = Math.atan2(a.l / 4.4, a.f / 3.8), c = Math.cos(q), n = Math.sin(q), g = clamp((3 - a.u) / L, 0, 1), fold = Math.sin(q * 5.5 + s * 0.6 + r.sway[0] * 0.12) * 0.13 * g; a.t = 0.33 + bias + 0.58 * ((c * hips.F[0] + n * hips.L[0]) * -0.5 + (c * hips.F[1] + n * hips.L[1]) * -0.68 + (c * hips.F[2] + n * hips.L[2]) * 0.5) * 0.75 + fold - g * 0.07 } })
          for (const c of list) p.tube(c, 3, 2)
          for (let j = 0; j + 1 < list.length; j++) p.tube(list[j].map((v, m) => (v + list[j + 1][m]) / 2), 3, 1) }
        lay(behind, -74 + s * root.L[2] * 2, coat ? ink.lining : ink.cloth, coat ? -0.12 : -0.2)
        lay(front, -14 + s * root.L[2] * 4, ink.cloth, 0.02)
      }
    }

    // ---- trunk
    const openF = coat ? 1.1 : 2.3, wide = coat ? 0.12 : 0.8
    p.part({ z: 0, ramp: ink.cloth, k: 2.2, grad: jumper ? 0.1 : 0, frame: chest, shade: jumper ? 1.4 : 0, bare: !jumper, tint: (a: Spot) => {
      if (jumper) return
      // The shirt in the opening of it.
      const q = Math.atan2(a.l / 5.4, a.f / 3.9), c = Math.cos(q), n = Math.sin(q)
      a.t = 0.37 + 0.45 * ((c * chest.F[0] + n * chest.L[0]) * -0.5 + (c * chest.F[1] + n * chest.L[1]) * -0.68 + (c * chest.F[2] + n * chest.L[2]) * 0.5) + clamp((a.u - 1.5) * 0.05, -0.12, 0.16)
      const w0 = openF * clamp((a.u + 11) / 13, wide, 1.2), e = Math.abs(a.l) - w0
      if (a.f > 0.5 && e >= 0 && e < 0.6) a.t -= 0.16; else if (a.f > 0.5 && e >= 0.6 && e < 1.5) a.t += 0.07
      if (a.f > 0.5 && e < 0) { a.ramp = ink.shirt; a.t += 0.05 - 0.1 * clamp(Math.abs(a.l) - 1, 0, 1) }
    }, after: (pp) => {
      if (o.plain) return
      const a = q3(), b = q3()
      if (chest.F[2] > 0.05 && coat) { // Buttons of brass.
        for (const u of coat ? [-1, -3.8, -6.6] : [-2.6, -5.4]) { place(chest, 4.0, coat ? 1.35 : 3, u, b); pp.oval(b[0], b[1], 0.42, 0.42, ink.p.of(ink.brass, 4)) }
      }
      if (back && !jumper) { const e: number[] = []; for (let j = 0; j <= 4; j++) { place(chest, -4, 0, 2 - j * 3.2, a); e.push(a[0], a[1]) } pp.pen(e, 5, 0.22, ink.p.of(ink.cloth, 0), 1, 0.4, 0.6) }
    } })
    p.ball(chest, 0, 0, 0.4, 3.8, 5.6, 4.8); p.ball(chest, -0.1, 0, 2.6, 3.1, 5.9, 2.3)
    const W0 = at(hips, [0, 0, 4.2]); p.limb(chest.o[0], chest.o[1], chest.o[2], jumper ? 4.6 : 4.3, W0[0], W0[1], W0[2], jumper ? 4.3 : 4.0); p.ball(hips, 0, 0, 3.2, 3.8, jumper ? 4.9 : 4.8, jumper ? 2.6 : 2.4)
    // Belt with a small roll of tools at his left side.
    if (!jumper) {
      p.part({ z: 1, ramp: ink.leather, k: 0.4, shade: 0.6, thin: true, bias: 0.03, after: (pp) => { if (hips.F[2] < 0.1 || o.plain) return; const a = at(hips, [4.2, 0, 2.3]); pp.oval(a[0], a[1], 0.85, 0.75, ink.p.of(ink.brass, 4)); pp.oval(a[0], a[1], 0.42, 0.34, ink.p.of(ink.brass, 1)) } })
      const e: V3[] = []; for (let j = 0; j <= 12; j++) { const a = (j / 12) * Math.PI * 2, n = Math.cos(a) * hips.F[2] + Math.sin(a) * hips.L[2]; const v = at(hips, [Math.cos(a) * 3.8, Math.sin(a) * 4.5, 2.3]) as V3; e.push(v); if (j && n > -0.25 && (coat || Math.cos((j - 0.5) / 12 * Math.PI * 2) > 0.8)) p.limb(...e[j - 1], 0.62, ...v, 0.62) }
      const zz = -hips.L[2]
      p.part({ z: zz > -0.2 ? 8 : -20, ramp: ink.leather, k: 0.6, shade: 1, bias: 0.06, frame: hips, after: (pp) => { if (o.plain || zz < 0) return; const a = at(hips, [0.4, -6.2, 0.4]), b = at(hips, [0.4, -5.6, 2.4]); pp.pen([a[0] - 1.4, a[1], a[0] + 1.4, a[1] + 0.1], 2, 0.2, ink.thread, 1, 0, 0.8); void b } })
      p.ball(hips, 0.4, -5, 0.4, 1.7, 1.2, 2.5)
      p.part({ z: zz > -0.2 ? 7.5 : -20.5, ramp: ink.brass, k: 0.2, shade: 0, thin: true }); p.bone(hips, -0.3, -5.1, 2, 0.5, -0.4, -5.3, 3.6, 0.5); p.part({ z: zz > -0.2 ? 7.6 : -20.6, ramp: ink.wood, k: 0.2, shade: 0, thin: true }); p.bone(hips, 1.1, -5.1, 2, 0.6, 1.4, -5.3, 4.6, 0.7)
    } else { // Braces, let down, in two loops.
      for (const s of S) { p.part({ z: s * hips.L[2] * 14 + 2, ramp: ink.leather, k: 0.3, thin: true, shade: 0.6 }); const c: number[] = []; for (const [f, l, u] of [[2.6, 3.4, 1.4], [2 + r.sway[0] * 0.3, 5.6, -3.4], [-0.6 + r.sway[0] * 0.5, 6, -4.6], [-2.6, 4, 1.2]]) c.push(...at(hips, [f, s * l, u]), 0.5); p.tube(c, 4, 3) }
    }

    // ---- on his back: a leather tube with the plans in it, across from the left hip to the right shoulder
    if (look.kind === 'waistcoat') {
      const a = at(chest, [-4.8 + r.sway[0] * 0.1, -4.2, -7.6]), b = at(chest, [-5.4, 4.9, 4]), c = lerp3(a, b, 1.15), d = lerp3(a, b, 0.96), z = back ? 30 : -30
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), U = [0, 1, 2].map((j) => (b[j] - a[j]) / len), W2 = along(chest, [0.6, 0.5, -0.6]), end = (o0: number, l: number) => [0, 1, 2].map((j) => b[j] + U[j] * l + W2[j] * o0) as V3, roll = (o0: number, l: number, dz: number) => { const e = end(o0, l), f = end(o0, -1), dx = U[0], dy = U[1], g = Math.hypot(dx, dy) || 1
        p.part({ z: z - dz, ramp: ink.paper, k: 0.2, thin: true, shade: 0.5, after: (pp) => { // The cut end, and the curl of the sheet in it.
          pp.pen([e[0] - (dy / g) * 1.15, e[1] + (dx / g) * 1.15, e[0] + (dy / g) * 1.15, e[1] - (dx / g) * 1.15], 2, 0.5, ink.p.of(ink.paper, 5), 1, 0, 0.95); if (!o.plain) pp.oval(e[0], e[1], 0.42, 0.42, ink.p.of(ink.paper, 0), 0.9) } }); p.limb(...f, 1.15, ...e, 1.15) }
      roll(0.62, 2.2, 0.6); roll(-0.62, 3.7, 0.4); void c; void d
      p.part({ z, ramp: ink.leather, k: 0.4, shade: 1.4, bias: 0.03, after: (pp) => { if (o.plain) return; for (const k of [0.12, 0.84]) { const m = lerp3(a, b, k), n = lerp3(a, b, k + 0.02), dx = b[0] - a[0], dy = b[1] - a[1], g = Math.hypot(dx, dy) || 1; pp.pen([m[0] - (dy / g) * 1.9, m[1] + (dx / g) * 1.9, n[0] + (dy / g) * 1.9, n[1] - (dx / g) * 1.9], 2, 0.34, ink.p.of(ink.leather, 1), 1, 0, 0.8) } } })
      p.limb(a[0], a[1], a[2], 1.9, b[0], b[1], b[2], 1.95)
      if (!back) { p.part({ z: 5, ramp: ink.leather, k: 0.3, thin: true, shade: 0.8, bias: 0.04 }); const c: number[] = []; for (const v of [[1.6, 4.6, 4.4], [4.3, 2.4, 1.2], [4.5, -0.8, -3.2], [3.2, -3.6, -6.4]]) c.push(...at(chest, v), 0.55); p.tube(c, 4, 3) }
    }
    if (coat) { // A great flat bag for tools on his back.
      p.part({ z: back ? 28 : -30, ramp: ink.leather, k: 0.8, shade: 1.4 }); p.ball(chest, -5.4, 0, -2.4, 1.9, 4.6, 5.4); p.ball(chest, -5.6, 0, 1.2, 2, 4.9, 2.6)
    }

    // ---- arms
    for (const i of [0, 1]) {
      const s = S[i], A = sho[i], E = elb[i], H = wr[i], near = s * chest.L[2], z = (E[2] + H[2]) * 0.5 - chest.o[2]
      const fwd = (H[2] - chest.o[2]) > 1.2 || near > 0.12, Z = fwd ? 36 + z : back && near > -0.3 ? 12 : -34 + z
      const sl = jumper || coat ? 0.98 : 0.84, up2 = lerp3(A, E, 0.55)
      const cuff: V3 = coat ? lerp3(E, H, 0.42) : lerp3(A, E, sl), slv = jumper || coat ? ink.cloth : ink.shirt
      bare(i, Z)
      p.part({ z: Z + 1, ramp: slv, k: 0.9, shade: 1.2, bias: 0.03, frame: chest, tint: (a: Spot) => { if (!jumper && !coat && a.l * s < 5.0 - (a.u - 2) * 0.12 && a.u > -2.2) { a.ramp = ink.cloth; a.t -= 0.1 } else if (!coat && a.along > 0.84) a.t += 0.05; else if (!coat && a.along > 0.8) a.t -= 0.2 } })
      if (coat) { p.limb(...A, 2.5, ...E, 2.15); p.limb(...E, 2.15, ...cuff, 2.05) } else p.limb(...A, jumper ? 2.9 : 2.2, ...cuff, jumper ? 2.5 : 1.9); void up2; p.ball(chest, -0.2, s * 5.2, 2.4 + r.shrug, 2.4, 2.1, 2.3)
      const c2 = coat ? lerp3(E, H, 0.52) : lerp3(A, E, sl + 0.09)
      if (coat) { p.part({ z: Z + 1.2, ramp: ink.lining, k: 0.6, shade: 0.8, thin: true, bias: 0.04 }); p.limb(...cuff, jumper ? 2.5 : 2.05, ...c2, jumper ? 2.35 : 1.95) }
    }

    // ---- neck and collar
    const N0 = at(chest, [0.1, 0, 4.2]), N1 = at(head, [-0.8, 0, -3.8])
    p.part({ z: away ? 38 : 39, ramp: ink.skin, k: 0.8, shade: 1, bias: -0.08 }); p.limb(...(N0 as V3), 2.15, ...(N1 as V3), 2.1)
    if (jumper) { p.part({ z: 40, ramp: ink.cloth, k: 0.9, shade: 1.2, bias: 0.05 }); p.ball(chest, 0.2, 0, 5.2, 3.2, 3.4, 1.7) }
    else for (const s of S) { // Two wings of an open collar.
      const c = coat ? 1.5 : 1, zc = back ? 41 : 40 + s * chest.L[2]
      p.part({ z: zc, ramp: coat ? ink.cloth : ink.shirt, k: 0.7, shade: 1, thin: true, bias: 0.08 })
      const w = coat ? c : 0.56, h = coat ? c * 0.3 : -0.35
      p.bone(chest, -2, s * 1.4, 5.4 + h, 0.95 * w, 0.6, s * 2.6, 5.1 + h, 0.95 * w); p.bone(chest, 0.6, s * 2.6, 5.1 + h, 0.95 * w, 3.2, s * 1.8, 2.9, 0.5)
      if (back) p.bone(chest, -2.4, 0, 5.4 + h, w, -1.8, s * 1.9, 5.2 + h, w)
    }
    drawHead(p, head, r, ink, look, o, t, wind)
    if (o.hold) held(p, o.hold, lerp3(wr[0], wr[1], 0.5), root, r, ink)
    p.finish(true)
    return p
  }
}

type Ink = ReturnType<typeof pal>
/** A hand: palm, four fingers that spread when it opens, and a thumb. */
function hand(p: Paper, h: Hand, H: V3, root: Frame, s: number, _ink: Ink, _o: Pose) {
  const d = along(root, h.dir); let n = along(root, h.palm); const w0 = cross(d, n), g = Math.hypot(...w0) || 1, w = w0.map((v) => v / g) as V3; n = cross(w, d)
  const c = add(H, d, 1.5), op = h.open, len = mix(1.9, 2.7, op), curl = (1 - op) * 1.5
  p.limb(...add(H, d, 0.4), 1.15, ...c, 1.4)
  for (let i = 0; i < 4; i++) { const u = i - 1.5, a = add(add(c, d, 0.7), w, u * 0.55), L = len * (1 - 0.1 * Math.abs(u + 0.3)), b = add(add(add(a, d, L), w, u * 0.62 * op), n, curl); p.limb(...a, 0.72, ...b, 0.52) }
  const k = -s, q = add(add(add(c, w, k * 1.1), d, 0.9 + (1 - op) * 0.7), w, k * 1.5 * op); p.limb(...add(H, w, k * 0.5), 0.75, ...q, 0.55)
}
/** What he holds: in the right hand (clock, pin), or out, between his two hands. */
function held(p: Paper, k: Held, m: V3, root: Frame, r: Rig, ink: Ink) {
  if (k === 'clock' || k === 'bare' || k === 'pin') {
    const h = r.hands[1], w = at(root, h.at), e = add(add(w, along(root, h.dir), 2.2), along(root, h.palm), 0.8), up = add(root.U as V3, along(root, [0.25, 0, 0]))
    if (k === 'pin') { p.part({ z: 90, ramp: ink.lining, k: 0.1, thin: true, shade: 0.4 }); p.limb(...e, 0.75, ...add(e, along(root, [1, -0.2, 0.3]), 2), 0.75); return }
    const t = add(e, up, 5); p.part({ z: 78, ramp: ink.mend, k: 0.1, thin: true, shade: 0, bias: 0.1 }); p.limb(...add(e, up, -2.6), 0.38, ...t, 0.34)
    p.part({ z: 90, ramp: k === 'clock' ? ink.paper : ink.lining, k: 0.2, thin: true, soft: true, shade: 0.4, bias: 0.24, after: (pp) => { if (k !== 'clock') return; for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 2.9 * Math.sqrt((i + 1) / 16); pp.oval(t[0] + Math.cos(a) * q, t[1] + Math.sin(a) * q, 0.42, 0.42, i & 1 ? ink.fluff : ink.p.of(ink.paper, 3), 0.95) } pp.oval(t[0], t[1], 0.6, 0.6, ink.seed, 0.9) } }); p.limb(...t, k === 'clock' ? 2.9 : 0.8, ...t, k === 'clock' ? 2.9 : 0.8)
    return
  }
  if (k === 'hat') { const fr = frame(); fr.F = [...root.F]; fr.L = [...root.L]; fr.U = [...root.U]; fr.o = [m[0], m[1], m[2]]; drawHat(p, fr, ink, 82, [0.6, 0, 1.2]); return }
  const d = along(root, r.hands[0].dir), c = add(add(m, d, 1.6), root.U as V3, 1.9), up = root.U as V3
  if (k === 'jar') {
    p.part({ z: 80, ramp: ink.glass, k: 0.5, shade: 0.6, bias: 0.04, after: (pp) => { pp.oval(c[0], c[1] + 0.7, 1.7, 1.5, ink.p.of(ink.mend, 4), 0.85); pp.oval(c[0] - 0.9, c[1] - 0.6, 0.4, 1.3, ink.shine, 0.8) } }); p.limb(...add(c, up, -0.6), 2.3, ...add(c, up, 1.4), 2.3)
    p.part({ z: 80.5, ramp: ink.brass, k: 0.3, shade: 0.4, thin: true }); p.limb(...add(c, up, 3.4), 1.7, ...add(c, up, 3.7), 1.7)
  } else if (k === 'lens') {
    const R = 2.9, y = c[1] - 1.6
    p.part({ z: 79, ramp: ink.wood, k: 0.3, shade: 0.5, thin: true }); p.limb(c[0] + 1.6, y + 2, c[2], 0.75, c[0] + 4.2, y + 4.6, c[2], 0.95)
    p.part({ z: 80, ramp: ink.brass, k: 0.2, shade: 0.4, after: (pp) => { pp.oval(c[0], y, R - 0.75, R - 0.75, ink.p.of(ink.glass, 4)); pp.oval(c[0] - 0.9, y - 0.9, 0.7, 0.5, ink.shine, 0.95) } }); p.limb(c[0], y, c[2], R, c[0] + 0.02, y, c[2], R)
  } else if (k === 'ribbon') {
    // A stick, and a ribbon that hangs from it.
    const b = add(c, up, -3), e = add(c, up, 13); p.part({ z: 80, ramp: ink.wood, k: 0.2, thin: true, shade: 0.5 }); p.limb(...b, 0.7, ...e, 0.55)
    p.part({ z: 81, ramp: ink.mend, k: 0.2, thin: true, shade: 0.6, bias: 0.06 }); const a = [e[0], e[1] + 0.8, e[2] + 1]; p.tube([a[0], a[1], a[2], 0.9, a[0] + 2.6, a[1] + 1.2, a[2], 1.1, a[0] + 3.6, a[1] + 4.6, a[2], 1, a[0] + 5.4, a[1] + 7.2, a[2], 0.6], 4, 4)
  } else if (k === 'spool') {
    p.part({ z: 80, ramp: ink.mend, k: 0.3, shade: 0.5, after: (pp) => { for (const j of [-1, 0, 1]) pp.pen([c[0] - 1.6, c[1] + j * 0.8 + 0.3, c[0] + 1.6, c[1] + j * 0.8 - 0.2], 2, 0.16, ink.p.of(ink.mend, 1), 1, 0, 0.8) } }); p.limb(c[0] - 0.7, c[1], c[2], 1.7, c[0] + 0.7, c[1], c[2], 1.7)
    p.part({ z: 80.4, ramp: ink.wood, k: 0.2, shade: 0.3, thin: true }); for (const s of [-1, 1]) p.limb(c[0] + s * 2.5, c[1] - 1.7, c[2], 0.6, c[0] + s * 2.5, c[1] + 1.7, c[2], 0.6)
  }
}

/** Size of his head: forward, to the side, up. */
const HS = 0.9, R: V3 = [5.9, 5.55, 6.3]
function drawHead(p0: Paper, head: Frame, r: Rig, ink: Ink, look: Look, o: Pose, t: number, wind: number) {
  // All of it is written for a head of 1 and drawn a tenth smaller: he is a tall man.
  const p = { part: p0.part.bind(p0) as Paper['part'], ball: (f: Frame, a: number, b: number, c: number, x: number, y: number, z: number) => p0.ball(f, a * HS, b * HS, c * HS, x * HS, y * HS, z * HS), bone: (f: Frame, a: number, b: number, c: number, q0: number, d: number, e: number, g: number, q1: number) => p0.bone(f, a * HS, b * HS, c * HS, q0 * HS, d * HS, e * HS, g * HS, q1 * HS) }
  const hz = 60, face = r.face, away = head.F[2] < -0.15, q = q3(), q2 = q3(), S = [-1, 1]
  for (const s of S) { p.part({ z: s * head.L[2] > -0.1 ? hz + 1.4 : hz - 1, ramp: ink.skin, shade: 0.4, bias: -0.02, k: 0.5, group: 2, thin: true, after: (pp) => { if (o.plain || s * head.L[2] < 0.2) return; place(head, -0.7 * HS, s * 6.3 * HS, -0.5 * HS, q); pp.oval(q[0], q[1], 0.5, 0.8, ink.p.of(ink.skin, 1), 0.7) } }); p.ball(head, -0.7, s * 5.75, -0.4, 1.15, 0.8, 1.65) }
  // Skin; the beard and the hair are laid on it by place, so that they turn with it.
  p.part({ z: hz, ramp: ink.skin, k: 2, shade: 2, frame: head, group: 1, grad: 0.02, bias: 0.14, tint: (a: Spot) => {
    const af = a.f / HS, au = a.u / HS, sd = Math.abs(a.l) / HS, hairline = 4.1 - sd * 0.16 + (sd > 3.4 ? -(sd - 3.4) * 1.1 : 0)
    if (af < -1.1 || au > hairline) { if (au > -4.4 || af < -1.8) { a.ramp = af < -1.1 && au < -4.6 ? ink.skin : ink.hair; if (a.ramp === ink.hair) a.t -= 0.06 } return }
    // Beard, short: close to the jaw and round the mouth; on the cheek the skin shows through, and a small bare place lies under the lip.
    const jaw = -2.7 + (sd > 2.5 ? (sd - 2.5) * 0.58 : 0) + (sd > 4.3 && af < 1.6 ? 1.5 : 0), cheek = sd > 3.05
    const lip = au > -3.05 && au < -2.0 && sd < 2.15 && af > 3
    if (sd < 0.75 && au < -4.05 && au > -4.6 && af > 3) { a.t -= 0.04; return }
    if (au < jaw - 0.5 || lip) { if (cheek && au > jaw - 1.5) { a.ramp = ink.stub; a.t += 0.02 } else { a.ramp = ink.hair; a.t += 0.12 } } else if (au < jaw + 0.25) { a.t -= 0.16 } else a.t += 0.05
  }, after: (pp) => { if (!away) { features(pp, head, face, ink, o.plain); if (o.fluff) down(pp, head, ink, o.fluff) } } })
  p.ball(head, 0, 0, 0.3, R[0], R[1], R[2]); p.ball(head, 1.5, 0, -2.8, 4.25, 4.3, 3.55); p.ball(head, 2.7, 0, -4.25, 2.5, 2.6, 1.95)
  p.ball(head, 5.75, 0, -1, 1.15, 0.9, 0.95); p.bone(head, 5.3, 0, 1.4, 0.7, 5.75, 0, -0.7, 0.8)
  // Hair: short, thick, brushed back with the fingers, and never quite staying there.
  const big = look.hair, w = wind * 0.5 * Math.sin(t * 3.1) * 0.35
  const lock = (f0: number, l0: number, u0: number, r0: number, f1: number, l1: number, u1: number, r1 = 0.35) => p.bone(head, f0, l0, u0, r0, f1 - w, l1, u1 + (big - 1) * 1.8, r1)
  const hair = (z: number, bias = 0.02) => p.part({ z, ramp: ink.hair, k: 1.7, thin: true, shade: 0.8, group: z > hz ? 1 : 3, bias })
  hair(away ? hz + 1 : hz - 2, away ? 0.02 : -0.06)
  for (const l of [-4.2, -1.6, 1.4, 4]) { lock(-3.9, l, 1.6, 2.4 * big, -6.3 + Math.abs(l) * 0.4, l * 1.12, -0.6); lock(-4.3, l, -0.6, 1.9, -4.7 + Math.abs(l) * 0.35, l * 0.98, -3.9, 0.7) }
  for (const s of S) { hair(s * head.L[2] > -0.1 ? hz + 1.2 : hz - 1.5, 0); lock(-1.8, s * 4.9, 2.6, 1.7 * big, -3, s * 5.5, -1.6, 0.6); lock(0.6, s * 5, 2.4, 1.15, 0.7, s * 5.45, -0.6, 0.45); lock(-0.6, s * 4.4, 4, 1.7 * big, -3.4, s * 5.2, 3, 0.7) }
  hair(hz + (away ? 0.9 : 1.6), 0.05)
  // The crown and the wave over the brow, parted at his left.
  for (const [f, l, u, r0, f1, l1, u1] of [[3.6, 2.8, 4.8, 1.1, -0.6, 4.2, 6], [4.1, 1.4, 5, 1.25, 0, 2.6, 6.8], [4.1, -0.9, 5, 1.3, 0.2, 0.2, 7.6], [3.6, -3.1, 4.7, 1.1, -0.4, -3.2, 6.4], [0.8, 1.6, 5.8, 1.9, -3.8, 2.2, 6.6], [0.6, -1.8, 5.8, 1.9, -4, -2, 6.4], [-2.8, 0, 5, 2.2, -5.9, 0.6, 4.2], [-2, 3, 4.4, 2, -5, 3.8, 3.4], [-2, -3, 4.4, 2, -5, -3.8, 3.2]]) lock(f, l, u, r0 * big, f1, l1, u1 - 0.5, 1.15)
  // From the side: locks that go from the crown over the temple and back, so that the crown has no rim like a cap.
  for (const s of S) if (s * head.L[2] > 0.35) for (const [f, u, r0, f1, u1] of [[2.7, 4.3, 1.15, 0.9, 1.5], [0.9, 4.7, 1.5, -1.5, 0.9], [-1.1, 4.4, 1.6, -3.7, 0.7], [-3, 3.6, 1.5, -5.6, 0]]) lock(f, s * 3.9, u, r0 * big, f1, s * 5.5, u1, 0.6)
  for (const [f, l, u, f1, u1] of [[2.6, 0.6, 5.9, 0.9, 8.3], [0, -0.8, 6.6, -2.2, 8.2], [-2.6, 0.8, 5.8, -5, 6.9]]) lock(f, l, u, 1.25, f1, l * 1.2, u1, 0.5)
  if (!away) { // One lock that falls forward.
    hair(hz + 1.8, 0.07); lock(4.3, 1, 5.4, 0.9, 5.7, 2.6, 4.3, 0.35) }
  void q2
  if (o.hat) { const b = o.brim ?? 0; drawHat(p0, head, ink, hz + 3, [-0.5 - 0.5 * b, 0, 4.3 + 1.1 * b * (0.7 + 0.3 * Math.sin(t * 31))]) }
  if (o.hat && (o.string ?? 0) > 0.05) string(p, head, ink, hz + 3.6, clamp1(o.string!), t, wind)
}
const clamp1 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
/** Plain string from the brim down both cheeks and under the chin, with a bow: so no wind has that hat any more. */
function string(p: { part: Paper['part']; bone: (f: Frame, a: number, b: number, c: number, r0: number, d: number, e: number, g: number, r1: number) => void }, head: Frame, ink: Ink, z: number, k: number, t: number, wind: number) {
  const line = (z1: number) => p.part({ z: z1, ramp: ink.leather, k: 0.3, thin: true, shade: 0.3, bias: 0.05 }), away = head.F[2] < -0.15, w = wind * 0.35 * Math.sin(t * 3.7)
  for (const s of S2) { if (s * head.L[2] < -0.45) continue; line(z); p.bone(head, 0.9, s * 5.9, 3.9, 0.36, 2.1, s * 5.4, lerp1(3.9, -1.6, k), 0.36); if (k > 0.5) p.bone(head, 2.1, s * 5.4, -1.6, 0.36, 3.6, s * 2.6, -5.6, 0.36); if (k > 0.7) p.bone(head, 3.6, s * 2.6, -5.6, 0.36, 4.3, 0, -6.9, 0.36) }
  if (away || k < 0.9) return; line(z + 0.4); for (const s of S2) { p.bone(head, 4.7, 0, -7, 0.45, 5, s * 2, -6.2, 0.6); p.bone(head, 5, s * 2, -6.2, 0.6, 4.9, s * 2.1, -7.6, 0.5); p.bone(head, 4.9, s * 2.1, -7.6, 0.5, 4.7, 0, -7, 0.4); p.bone(head, 4.7, 0, -7, 0.4, 5 + w, s * 1.2 + w, -9.6, 0.3) }
}
const lerp1 = (a: number, b: number, k: number) => a + (b - a) * clamp1(k * 2)
/** What a dandelion clock leaves in a beard. */
function down(p: Paper, head: Frame, ink: Ink, n: number) {
  const q = q3(); [[4.9, -1.9, -4.7], [5.3, 0.5, -5.2], [4.6, 2.5, -4.5], [5.6, -0.8, -2.6], [4, -3.6, -3.4], [5.4, 1.7, -2.7], [3.4, 3.9, -3.2], [4.7, -0.7, -6], [5.8, 0.4, -0.4], [4.2, 1.8, -5.8]].slice(0, Math.ceil(n * 8)).forEach(([f, l, u], i) => { place(head, f * HS, l * HS, u * HS, q); if (q[2] < head.o[2] + 0.5) return; for (let k = 0; k < 3; k++) { const a = i * 1.3 + k * 1.05; p.pen([q[0] - Math.cos(a) * 1.05, q[1] - Math.sin(a) * 1.05, q[0] + Math.cos(a) * 1.05, q[1] + Math.sin(a) * 1.05], 2, 0.2, ink.fluff, 1, 0.3, 0.95) } p.oval(q[0], q[1], 0.36, 0.36, ink.seed, 0.9) })
}
/** His hat: soft felt with a wide brim that has been sat on, and a band of plain tape. */
function drawHat(p: Paper, fr: Frame, ink: Ink, z: number, [f, l, u]: V3) {
  p.part({ z, ramp: ink.felt, k: 0.8, shade: 1.2, frame: fr, bias: 0.02 }); p.ball(fr, f, l, u - 0.1, 8.6, 7.9, 0.95); p.ball(fr, f + 5, l + 1.5, u - 0.5, 3.4, 5, 0.75)
  p.part({ z: z + 0.5, ramp: ink.felt, k: 1.4, shade: 1.2, frame: fr, bias: 0.08, tint: (a: Spot) => { const h = a.u - u; if (h < 1.75) { a.ramp = ink.paper; a.t -= 0.2 } else if (h < 2.1) a.t -= 0.14; if (h > 4.2 && Math.abs(a.l - l) < 1.3) a.t -= 0.12 } })
  p.ball(fr, f - 0.1, l, u + 1.6, 5.1, 4.7, 2.7); p.ball(fr, f, l - 1.5, u + 3.2, 3.9, 2.5, 2.1); p.ball(fr, f, l + 1.6, u + 3.1, 3.7, 2.4, 2)
}
/** The hat on its own: on the ground, on two boots, or rolling. `tip` lays it over (radians), `yaw` turns it. */
export function makeHat(box?: Box) {
  const ink = pal(looks.walker), paper = snug(ink.p, box), fr = frame()
  return (yaw: number, tip = 0, roll = 0) => { paper.begin(); aimFrame(fr, yaw, tip, roll); setFrame(fr, 0, 0, 0); drawHat(paper, fr, ink, 1, [0, 0, 1]); paper.finish(true); return paper }
}
const S2 = [-1, 1]
/** Eyes, brows, nose, mouth: few strokes, a grown-up's, a little tired round the eyes. */
function features(p: Paper, head: Frame, f: Face, ink: Ink, plain = false) {
  const q = q3(), turn = head.F[0], line = ink.p.of(ink.skin, 0), first = head.L[2] > 0 ? -1 : 1
  for (const s of [first, -first]) {
    const nz = 0.86 * head.F[2] + 0.5 * s * head.L[2]; if (nz < 0.3) continue
    place(head, 5.05 * HS, s * 2.35 * HS, 0.35 * HS, q); let x = q[0]; const y = q[1], w = 1.14 * Math.min(1, 0.3 + nz * 0.8), h = 1.13 * clamp(f.lid, 0, 1.15), out = s * head.L[0] > 0 ? 1 : -1
    for (let n = 0; n < 8 && !p.mine(x + w - 0.2, y - 0.5); n++) x -= 0.3; for (let n = 0; n < 8 && !p.mine(x - w - 0.8, y - 0.5); n++) x += 0.3
    if (f.lid < 0.28) { const d = f.smile > 0.4 ? -0.75 : 0.5, e: number[] = []; for (let i = 0; i <= 8; i++) { const a = i / 4 - 1; e.push(x + a * w * 1.1, y + 0.35 + d * (1 - a * a)) } p.pen(e, 9, 0.36, ink.ink, 1, 0.5) }
    else {
      p.oval(x, y + 0.1, w, h, ink.white, 0.9 * clamp((nz - 0.36) * 4, 0, 1)); p.oval(x + f.gx * 0.45, y + 0.05 + f.gy * 0.35, Math.min(w * 0.74, 0.92), h * 0.96, ink.ink); p.oval(x + f.gx * 0.45, y + 0.38 + f.gy * 0.35, 0.55, h * 0.45, ink.iris, 0.95); p.oval(x + f.gx * 0.45 - 0.32, y - 0.32, 0.34, 0.34, ink.shine, 0.95)
      p.pen([x - out * w * 0.95, y - h * 0.35, x - out * w * 0.2, y - h * 0.98, x + out * w * 0.7, y - h * 0.72, x + out * w * 1.25, y - h * 0.12], 4, 0.36, ink.ink, 1, 0.55)
      if (!plain) p.pen([x - w * 0.7, y + h * 1.05 + 0.35, x + w * 0.1, y + h * 1.05 + 0.62, x + w * 0.8, y + h * 1.05 + 0.3], 3, 0.2, ink.tired, 1, 0.6, 0.55)
    }
    const lift = f.brow * 0.5 + (s > 0 ? f.wry * 0.55 : -f.wry * 0.2), by = y - 1.85 - lift
    p.pen([x - out * w * 1.05, by + 0.16 - Math.min(0, f.brow) * 0.5, x + out * w * 0.45, by - 0.2, x + out * w * 1.4, by + 0.32], 3, 0.3 + 0.14 * nz, ink.p.of(ink.hair, 1), 1, 0.4)
  }
  if (!plain) for (const s of S2) { const nz = 0.7 * head.F[2] + 0.7 * s * head.L[2]; if (nz < 0.3) continue; place(head, 4.6 * HS, s * 3.5 * HS, -1.3 * HS, q); p.oval(q[0], q[1], 1.15, 0.75, ink.blush, 0.24, 1, 0, 1.2) }
  // The nose is a small shade on the side away from the light.
  place(head, 7 * HS, 0 * HS, -1.2 * HS, q); if (head.F[2] > 0.25) p.pen([q[0] + 0.55 + turn * 0.3, q[1] - 1.1, q[0] + 0.75 + turn * 0.3, q[1] + 0.1, q[0] - 0.35 + turn * 0.3, q[1] + 0.45], 3, 0.26, line, 1, 0.4, 0.75)
  place(head, 5.7 * HS, 0 * HS, -3.45 * HS, q); const m = 1.6 * (0.55 + 0.45 * Math.max(0, head.F[2])), L = m * (1 + 0.3 * turn), Rr = m * (1 - 0.3 * turn)
  if (f.mouth > 0.12) { const g = f.mouth * 1.7, d = (X: number, Y: number) => { const u = (X - q[0]) / (X < q[0] ? L : Rr), top = q[1] - 0.35 - 0.25 * f.smile * u * u, bot = q[1] - 0.35 + g * Math.sqrt(Math.max(0, 1 - u * u)); return Math.min(Y - top, bot - Y, (1 - Math.abs(u)) * m) }
    p.shapeBy(q[0] - L, q[1] - 1, q[0] + Rr, q[1] + g + 0.5, ink.dark, 1, 1, d); p.shapeBy(q[0] - L, q[1] - 1, q[0] + Rr, q[1] + g, ink.tooth, 1, 1, (X, Y) => Math.min(d(X, Y) - 0.05, q[1] + 0.25 - Y)) }
  else { const e: number[] = []; for (let i = 0; i <= 8; i++) { const u = i / 4 - 1; e.push(q[0] + u * (u < 0 ? L : Rr), q[1] + (1 - u * u) * 0.95 * f.smile - 0.35 * f.smile) } p.pen(e, 9, 0.36, ink.lip, 1, 0.3); p.pen(e.map((v, i) => (i & 1 ? v + 0.42 : v)), 9, 0.2, ink.p.of(ink.skin, 3), 1, 0.7, 0.55) }
}
