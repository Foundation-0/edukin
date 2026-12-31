/**
 * How he stands, goes and does things: poses as numbers, and somebody who goes from one to the next by himself.
 *
 *   rigOf(act, t)            the pose of an act at a time (seconds). Same act and time, same picture.
 *   walkRig(phase, speed)    his gait: phase 0 to 1 is two steps, `STRIDE` px of ground.
 *   newMan(x, y), stepMan(m, dt, wish)   him, with weight: poses melt, the head goes first, cloth swings after. m.pose is for makeProfessor().
 */
import { type Face, type Foot, type Hand, type Pose, type Rig, type V3, type Held } from './man'
import { clamp, mix, smooth, wrap } from './kin/math'
export type Act = 'feel' | 'stand' | 'walk' | 'wave' | 'kneel' | 'laugh' | 'think' | 'offer' | 'sit' | 'listen' | 'show' | 'lie' | 'crawl' | 'hush' | 'puff' | 'blow' | 'sneeze' | 'give' | 'mend' | 'step' | 'bare' | 'point' | 'pointl' | 'don' | 'perch' | 'perchl'
/** Ground he covers in two steps, px. */
export const STRIDE = 42
/** How high the seat of his stool is. */
export const SEAT = 14.5
const unit = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos
const face = (o: Partial<Face> = {}): Face => ({ lid: 0.92, brow: 0.1, wry: 0, smile: 0.7, mouth: 0, gx: 0, gy: 0, ...o })
const hang = (s: number, f = 0.8, l = 7, u = 25.6): Hand => ({ at: [f, s * l, u], el: [-1, s * 0.55, 0], dir: [0.25, s * 0.02, -1], palm: [0.15, -s, 0], open: 0.25 })
const foot = (s: number, f = 0, l = 3, out = 0.3): Foot => ({ at: [f, s * l, 2.5], pitch: 0, out, knee: [1, s * 0.18, 0] })
export const base = (): Rig => ({ hip: [0, 0, 29.9], turn: 0, roll: 0, lean: 0.02, bend: 0, side: 0, twist: 0, shrug: 0, head: [0, 0.04, 0], neck: 0.12, hands: [hang(-1), hang(1)], feet: [foot(-1), foot(1)], face: face(), sway: [0, 0], seat: 0 })

/** Where a foot is at each part of its way: phase, forward, up, toes up. From the heel's touch to the next. The flat part goes back just as fast as the ground does, so it stands. */
const STEP = [[0, 12.9, 3.1, 0.31], [0.07, 9.94, 2.5, 0.02], [0.2, 4.48, 2.5, 0], [0.32, -0.56, 2.5, 0], [0.43, -5.18, 2.62, -0.04], [0.54, -8.7, 3.9, -0.4], [0.62, -10.3, 5.2, -0.86], [0.7, -8.4, 8.1, -0.92], [0.78, -2.6, 8, -0.58], [0.87, 6.2, 5.3, -0.08], [0.95, 12.4, 3.9, 0.28]]
function track(ph: number, k: number) {
  ph -= Math.floor(ph); const n = STEP.length, P = (i: number) => { const w = Math.floor(i / n), e = STEP[((i % n) + n) % n]; return [e[0] + w, e[k]] }
  let i = 0; while (i + 1 < n && STEP[i + 1][0] <= ph) i++
  const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), h = c[0] - b[0], u = (ph - b[0]) / h, m0 = ((c[1] - a[1]) / (c[0] - a[0])) * h, m1 = ((d[1] - b[1]) / (d[0] - b[0])) * h, u2 = u * u, u3 = u2 * u
  return (2 * u3 - 3 * u2 + 1) * b[1] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[1] + (u3 - u2) * m1
}
/** How long his steps are at a speed: slow is short, never sliding. */
const reach = (speed: number) => clamp(0.35 + 0.65 * speed, 0.4, 1.15)
/** `speed`: 1 is his easy way of going. */
export function walkRig(ph: number, speed = 1): Rig { return tall(gait(ph, speed)) }
/** His legs are long: whoever stands or goes stands this much higher than the numbers below say. */
const LEGS = 1.2
const tall = (r: Rig) => { if (r.hip[2] > 25) { r.hip[2] += LEGS; for (const h of r.hands) h.at = [h.at[0], h.at[1], h.at[2] + LEGS] } return r }
function gait(ph: number, speed: number): Rig {
  const r = base(), a = ph * TAU, big = reach(speed)
  r.hip = [0.6, 0.75 * cos(a - 1.95), 29.1 + 1.1 * cos(2 * a - 3.77)]
  r.turn = -0.13 * cos(a) * big; r.roll = 0.045 * cos(a - 1.95); r.twist = 0.17 * cos(a - 0.25) * big; r.side = -0.02 * cos(a - 1.95)
  r.lean = 0.02 + 0.015 * speed; r.neck = 0.03
  // The head turns against the chest, comes a little after it, and settles with each step.
  r.head = [-0.07 * cos(a - 0.75) * big, 0.05 + 0.035 * cos(2 * a - 4.4), 0.02 * cos(a - 2.4)]
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, q = i ? ph : ph + 0.5
    r.feet[i] = { at: [track(q, 1) * big, s * 2.1, 2.5 + (track(q, 2) - 2.5) * (0.6 + 0.4 * big)], pitch: track(q, 3) * big, out: 0.12, knee: [1, s * 0.1, 0] }
    // The arm goes against its leg, a little late, and folds as it comes forward.
    const w = -cos(q * TAU - 0.35) * big, f = w > 0 ? w : 0, late = -cos(q * TAU - 0.85) * big
    r.hands[i] = { at: [0.9 + w * 5.6, s * (6.7 - f * 0.9), 26 + f * 2 + (w < 0 ? -w * 0.9 : 0)], el: [-1, s * 0.35, -0.1], dir: [0.12 + late * 0.6, -s * 0.1, -1], palm: [0.1, -s, 0], open: 0.6 }
  }
  r.sway = [-1.6 * speed + 0.9 * cos(2 * a - 2), 1.1 * cos(a - 2.9)]
  return r
}

export function rigOf(act: Act, t = 0): Rig { return act === 'walk' ? walkRig(t / 0.95) : tall(posed(act, t)) }
function posed(act: Act, t: number): Rig {
  const r = base(), br = sin(t * 1.7), slow = sin(t * 0.55), [L, R] = r.hands
  r.shrug = br * 0.16; r.bend = br * 0.008
  // He never stands like a post: the weight is on his left leg, the right one rests.
  const ease = (k = 1) => { r.hip = [-0.3, -1.25 * k + slow * 0.12, 30.1]; r.roll = -0.075 * k; r.side = 0.05 * k; r.head[2] = -0.04 * k; r.feet[0] = foot(-1, -0.6, 2.6, 0.2); r.feet[1] = { ...foot(1, 2.6, 4.2, 0.5), knee: [1, 0.35, 0] } }
  if (act === 'stand') {
    ease(); r.head[0] = 0.08 * slow; L.at = [1, -6.4, 26]; r.hands[1] = { at: [1.9, 6.1, 31.2], el: [-0.5, 1, -0.2], dir: [0.8, -0.35, -0.75], palm: [-0.4, -1, 0], open: 0.1 }
  } else if (act === 'wave') {
    ease(1.1); const w = sin(t * 6.2); r.side = -0.06; r.head = [0.05, 0.06, 0.08]; r.hands[1] = { at: [3.2, 10.4 + w * 2.8, 56 - Math.abs(w) * 0.5], el: [0.1, 1, -0.55], dir: [0.05, 0.12 + w * 0.42, 1], palm: [1, 0, 0.1], open: 1 }; r.face = face({ smile: 1, mouth: 0.42, brow: 0.6 })
  } else if (act === 'feel') { // A finger up in the wind, and he waits for what it says.
    ease(1.1); r.head = [0.1, 0.1 + 0.02 * slow, -0.06]; r.hands[1] = { at: [3.4, 11.4, 58 + br * 0.2], el: [0.1, 1, -0.7], dir: [0.06, 0.02, 1], palm: [1, -0.2, 0.1], open: 0.05 }; r.face = face({ smile: 0.35, lid: 0.72, brow: 0.45, gx: 0.2, gy: -0.7 })
  } else if (act === 'kneel') {
    // Down on the right knee, sitting on its heel; the left knee is a rest for his arm.
    r.hip = [-2.4, 0.4, 12 + br * 0.1]; r.lean = 0.2; r.bend = 0.1; r.neck = 0.05; r.head = [0, 0.02, 0.06]
    r.feet[0] = { at: [7.2, -3.6, 2.5], pitch: 0, out: 0.12, knee: [0.6, -0.25, 1] }; r.feet[1] = { at: [-9.4, 3.4, 4.4], pitch: -1.25, out: 0.05, knee: [1, 0.3, -0.75] }
    r.hands[0] = { at: [9.6, -2.4, 16.4], el: [-0.4, -1, -0.3], dir: [0.7, 0.5, -0.6], palm: [0, 0, -1], open: 0.3 }; r.hands[1] = { at: [8.6, 5.6, 14.6 + br * 0.2], el: [-0.4, 1, -0.5], dir: [1, -0.1, 0.12], palm: [0, -0.2, 1], open: 0.9 }
    r.face = face({ smile: 0.8, brow: 0.35 })
  } else if (act === 'laugh') {
    // Beaten, and glad of it: the laugh begins in the belly, throws him back, and a hand goes to his head.
    const h = Math.abs(sin(t * 7.4)), b = 0.5 + 0.5 * sin(t * 1.3)
    r.hip = [1.5, -0.6, 29.3 - h * 0.35]; r.lean = -0.13 - 0.05 * b; r.bend = -0.1 + h * 0.03; r.neck = -0.12; r.head = [0.06, 0.34 + 0.08 * b, 0.1]; r.shrug = 0.35 + h * 0.55; r.side = 0.05
    r.feet[0] = foot(-1, -1.6, 3.6, 0.35); r.feet[1] = foot(1, 2.6, 4, 0.4)
    r.hands[0] = { at: [4.6, -0.6, 33.6 + h * 0.3], el: [0, -1, -0.35], dir: [0.1, 1, -0.05], palm: [-1, 0, 0], open: 0.7 }; r.hands[1] = { at: [-1.5, 6.6, 54.4 + h * 0.3], el: [-0.1, 1, 0.1], dir: [-0.4, -0.95, 0.45], palm: [0, -0.4, -1], open: 0.6 }
    r.face = { lid: 0.08, brow: 0.8, wry: 0, smile: 1, mouth: 0.85 + h * 0.15, gx: 0, gy: 0 }
  } else if (act === 'think') {
    ease(1.2); r.lean = 0.03; r.neck = 0.2; r.head = [0.3, 0.12 + 0.03 * slow, 0.12]
    r.hands[0] = { at: [4.2, 1.2, 35.4], el: [-0.2, -1, -0.5], dir: [0.1, 1, 0.12], palm: [-0.3, 0, -1], open: 0.2 }; r.hands[1] = { at: [5, 2.5, 43.4], el: [0.35, 0.7, -1], dir: [0.12, -0.5, 1], palm: [-1, 0, 0], open: 0.12 }
    r.face = face({ smile: 0.15, brow: 0.1, wry: 0.9, gx: 0.5, gy: -0.9 })
  } else if (act === 'offer') {
    r.hip = [-1, 0, 29.2]; r.lean = 0.2; r.bend = 0.08; r.neck = 0.12; r.head = [0, -0.08, 0.05]; r.feet[0] = foot(-1, -3, 2.8, 0.25); r.feet[1] = foot(1, 3.4, 3, 0.2)
    const y = 33.6 + br * 0.2; r.hands[0] = { at: [11.8, -2.1, y], el: [-0.5, -1, -0.8], dir: [0.86, 0.35, 0.12], palm: [0, 0.35, 1], open: 0.75 }; r.hands[1] = { at: [11.8, 2.1, y], el: [-0.5, 1, -0.8], dir: [0.86, -0.35, 0.12], palm: [0, -0.35, 1], open: 0.75 }
    r.face = face({ smile: 0.9, brow: 0.45 })
  } else if (act === 'sit') {
    const w = sin(t * 2.6); r.seat = 1; r.hip = [-1, 0, SEAT + 3.2]; r.lean = 0.16; r.bend = 0.14; r.neck = 0.3; r.head = [0.06 * slow, -0.2, 0.05]
    r.feet[0] = { at: [8.4, -3.8, 2.5], pitch: 0, out: 0.12, knee: [0.6, -0.2, 1] }; r.feet[1] = { at: [4.6, 4, 3.3], pitch: -0.32, out: 0.15, knee: [0.6, 0.25, 1] }
    r.hands[0] = { at: [12, -3, 23.6], el: [-0.3, -1, -0.5], dir: [0.9, 0.5, -0.25], palm: [0, 0.2, -1], open: 0.25 }; r.hands[1] = { at: [11.4 + w * 0.35, 2.9 + w * 0.5, 24 + 0.25 * sin(t * 5.2)], el: [-0.3, 1, -0.5], dir: [0.9, -0.45, -0.35], palm: [0, -0.5, -1], open: 0.05 }
    r.face = face({ smile: 0.3, brow: -0.15, lid: 0.7, gy: 1 })
  } else if (act === 'perch' || act === 'perchl') { // On a log, a good round stone beside his boot, and his hand on it: that hat goes nowhere. Three pats, and he looks up.
    const s = act === 'perch' ? 1 : -1, i = s > 0 ? 1 : 0, u = (t * 0.42) % 1, p = u < 0.42 ? Math.abs(sin((u / 0.42) * Math.PI * 3)) : 0
    r.seat = 1; r.hip = [-1.4, 0, 11 + br * 0.08]; r.lean = 0.3; r.side = s * 0.24; r.bend = 0.12; r.twist = s * 0.1; r.neck = -0.06; r.head = [s * 0.1 * (p > 0 ? 1 : 0.2) + 0.05 * slow, 0.14, -s * 0.12]; r.shrug = 0.1 + 0.1 * p
    r.feet[1 - i] = { at: [9.6, -s * 4.4, 2.5], pitch: 0, out: 0.2, knee: [0.6, -s * 0.3, 1] }; r.feet[i] = { at: [6.4, s * 3.4, 2.5], pitch: 0, out: 0.05, knee: [0.7, s * 0.1, 1] }
    r.hands[i] = { at: [13.4, s * 12.4, 9.6 + p * 4.4], el: [-0.2, s, -0.2], dir: [0.55, s * 0.35, -0.75], palm: [0, 0, -1], open: 0.8 }; r.hands[1 - i] = { at: [7.6, -s * 4.4, 16.6], el: [-0.5, -s, 0], dir: [0.7, s * 0.6, -0.4], palm: [0, 0, -1], open: 0.35 }
    r.face = face({ smile: 1, brow: 0.55, lid: 0.8, mouth: 0.12 })
  } else if (act === 'listen') {
    r.hip = [-0.6, 0.6, 29.6]; r.lean = 0.16; r.bend = 0.05; r.neck = 0.16; r.head = [0, -0.05, 0.16]; r.feet[1] = foot(1, 2, 3.4, 0.3)
    r.hands[0] = { at: [-4.6, -1.2, 27], el: [-0.6, -1, 0], dir: [-0.1, 1, -0.3], palm: [-1, 0, 0], open: 0.2 }; r.hands[1] = { at: [-4.8, 1, 26], el: [-0.6, 1, 0], dir: [-0.1, -1, -0.3], palm: [-1, 0, 0], open: 0.2 }
    r.face = face({ smile: 0.45, brow: 0.4 })
  } else if (act === 'show') {
    ease(0.7); r.twist = 0.18; r.head = [0.25, 0.08, 0]; r.hands[1] = { at: [8.6, 11.4, 42], el: [-0.2, 0.4, -1], dir: [0.7, 0.7, 0.35], palm: [0.3, -0.6, 0.8], open: 0.9 }; r.face = face({ smile: 0.8, brow: 0.5, mouth: 0.2 })
  }
  else if (act === 'bare') { // Something is missing. Both hands look for it where it always was.
    const u = sin(t * 9), v = sin(t * 9 + 2.2); r.hip = [-0.3, 0, 29.8]; r.lean = 0.05; r.neck = 0.02; r.head = [0.1 * sin(t * 4), 0.12, 0.05]; r.shrug = 0.9; r.feet[0] = foot(-1, -1.4, 3, 0.25); r.feet[1] = foot(1, 1.6, 3.2, 0.3)
    r.hands[0] = { at: [0.6 + v * 0.7, -4.6, 57.4 + Math.abs(v) * 1.1], el: [0.1, -1, 0.1], dir: [-0.2, 0.9, 0.42], palm: [0, 0.3, -1], open: 0.6 }; r.hands[1] = { at: [-0.4 + u * 0.7, 4.8, 57.8 + Math.abs(u) * 1.1], el: [0.1, 1, 0.1], dir: [-0.2, -0.9, 0.42], palm: [0, -0.3, -1], open: 0.6 }
    r.face = face({ lid: 1.12, brow: 1, smile: -0.1, mouth: 0.34, gy: -0.8 })
  } else if (act === 'point' || act === 'pointl') { // There it goes! One arm is straight, the other hand still lies on the bare head.
    const s = act === 'point' ? 1 : -1, i = s > 0 ? 1 : 0, b = Math.abs(sin(t * 2.6)); r.hip = [0.4, -s * 0.8, 29.9]; r.lean = 0.1; r.twist = s * 0.24; r.head = [s * 0.4, 0.02, 0]; r.neck = 0.08; r.feet[0] = foot(-1, s > 0 ? 2.6 : -2, 3, 0.2); r.feet[1] = foot(1, s > 0 ? -2 : 2.6, 3, 0.2)
    r.hands[i] = { at: [7.4 + b * 0.5, s * (12.6 + b * 0.8), 46.6 + b * 0.8], el: [-0.3, s * 0.4, -0.7], dir: [0.5, s * 0.86, 0.1], palm: [0, -s * 0.2, -1], open: 0.06 }; r.hands[1 - i] = { at: [-0.4, -s * 4.8, 57.6], el: [0, -s, 0.1], dir: [-0.2, s * 0.9, 0.42], palm: [0, s * 0.3, -1], open: 0.6 }
    r.face = face({ lid: 1.06, brow: 0.9, smile: 0.25, mouth: 0.3 })
  } else if (act === 'don') { // Up with it in both hands, and down over the ears, as far as it goes. Then it is patted.
    const up = smooth(unit(t / 0.46)), down = unit((t - 0.55) / 0.13), pat = t > 0.95 ? Math.abs(sin((t - 0.95) * 11)) * unit((1.7 - t) / 0.3) : 0, z = mix(mix(35, 64, up), 52.6, down) + pat * 1.6, f = mix(mix(11.4, 2.6, up), 1.2, down); r.hip = [-0.4, 0, 29.6 - 1.6 * down * unit((1 - t) / 0.3)]; r.lean = mix(0.12, 0, up); r.neck = 0.05; r.head = [0, mix(-0.05, 0.12, up) - 0.24 * down * unit((1.25 - t) / 0.4), 0]; r.shrug = 0.5 * up; r.feet[0] = foot(-1, -1.8, 3, 0.25); r.feet[1] = foot(1, 2.2, 3.2, 0.25)
    for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = { at: [f, s * mix(4.6, 8, up), z], el: [-0.2, s, -0.4 + 0.5 * up], dir: [0.45 - 0.4 * up, -s * 0.55, 0.3 + 0.4 * up], palm: [0, -s, 0.2], open: 0.35 } }
    r.face = face({ lid: down > 0.5 && t < 1.1 ? 0.12 : 0.95, brow: 0.6, smile: 0.95, mouth: t > 1.1 ? 0.2 : 0 })
  } else if (act === 'lie') {
    // On his front in the grass, chin on his fists, boots in the air behind him, soles up.
    const k = sin(t * 0.9) * 1.1
    r.hip = [-7, 0, 4.2]; r.lean = 1.32; r.bend = -0.1 + br * 0.01; r.neck = -0.62; r.head = [0.05 * slow, 0.1, 0.03]; r.seat = 1; r.shrug = 0.7
    r.feet[0] = { at: [-19.4 + k * 0.4, -2.6, 16.2], pitch: 2.95, out: 0.1, knee: [-1, -0.1, -0.5] }; r.feet[1] = { at: [-17.6 - k, 2.4, 16.8], pitch: 3.2, out: 0.1, knee: [-1, 0.1, -0.5] }
    for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = { at: [12.6, s * 2.3, 11.4], el: [0.6, s * 0.7, -1], dir: [0.1, -s * 0.35, 1], palm: [-0.6, -s, 0], open: 0.05 } }
    r.face = face({ smile: 0.5, brow: 0.3, gy: -0.1 })
  } else if (act === 'crawl') { // On hands and knees: the first of three goes.
    r.hip = [-6, 0, 13.6]; r.lean = 1.22; r.bend = 0.1; r.neck = -0.45; r.head = [0, 0.1, 0]; r.seat = 0
    r.feet[0] = { at: [-19, -3.2, 3.6], pitch: -1.4, out: 0.05, knee: [1, -0.1, -1] }; r.feet[1] = { at: [-19.6, 3.2, 3.6], pitch: -1.4, out: 0.05, knee: [1, 0.1, -1] }
    for (const i of [0, 1]) { const s = i ? 1 : -1; r.hands[i] = { at: [9.4, s * 5, 2], el: [-1, s, 0], dir: [1, s * 0.1, -0.1], palm: [0, 0, -1], open: 0.8 } }
  } else if (act === 'hush' || act === 'puff' || act === 'sneeze') {
    // He sits on his heels. What the hands and the head do is another matter.
    r.hip = [-4, 0, 9.6]; r.lean = 0.12; r.bend = 0.04 + br * 0.01; r.neck = 0.12; r.seat = 0
    r.feet[0] = { at: [-9.6, -3, 3.2], pitch: -1.5, out: 0.05, knee: [1, -0.32, -0.45] }; r.feet[1] = { at: [-9.9, 3, 3.2], pitch: -1.5, out: 0.05, knee: [1, 0.32, -0.45] }
    r.hands[0] = { at: [6.4, -4.6, 10.4], el: [-0.5, -1, 0], dir: [0.8, 0.25, -0.5], palm: [0, 0, -1], open: 0.4 }
    if (act === 'hush') { r.head = [0.05 * slow, 0.06, 0.08]; r.hands[1] = { at: [8.2, 3.2, 27.4], el: [0, 1, -1], dir: [-0.15, -0.45, 1], palm: [-1, 0, 0], open: 0.05 }; r.face = face({ lid: 1.12, brow: 0.9, smile: 0.3 }) }
    if (act === 'puff') { const u = unit((t - 0.7) / 0.5) * unit((2 - t) / 0.4); r.lean = 0.02 + 0.2 * u; r.head = [0, 0.14 - 0.12 * u, 0]; r.shrug = 0.5 - 0.6 * u; r.hands[1] = { at: [9.2, 1.6, 26.4], el: [-0.2, 1, -0.9], dir: [0.5, -0.6, 0.6], palm: [-0.6, -1, 0], open: 0.1 }; r.face = face({ lid: 0.7, brow: 0.5, smile: -0.1, mouth: 0.14 + 0.12 * u }) }
    if (act === 'sneeze') { // A long way up, and down in one go.
      const a = unit(t / 0.7), b = unit((t - 0.78) / 0.12), c = unit((t - 1.1) / 0.8); r.lean = 0.1 - 0.2 * a + 0.75 * b - 0.6 * c; r.neck = 0.1 - 0.25 * a + 0.55 * b - 0.35 * c; r.head = [0, 0.1 + 0.4 * a - 0.8 * b + 0.35 * c, 0]; r.shrug = 0.9 * a - 0.7 * b; r.hands[1] = { at: [6 + 2 * b, 4.4, 14 + 9 * a - 5 * c], el: [0, 1, -0.5], dir: [0.2, -0.5, 1], palm: [-1, 0, 0], open: 0.8 }; r.face = face({ lid: b > 0 && c < 0.6 ? 0 : 0.5 * (1 - a) + (c > 0 ? 0.9 * c : 0) + 0.12, brow: 0.8, smile: c, mouth: b ? 0.5 * (1 - c) : 0.35 * a }) }
  } else if (act === 'blow') { // Standing, a clock before his mouth.
    const u = unit((t - 0.7) / 0.5) * unit((2 - t) / 0.4); r.hip = [-0.6, -0.4, 29.6]; r.lean = 0.02 + 0.16 * u; r.neck = 0.12; r.head = [0, 0.14 - 0.12 * u, 0]; r.shrug = 0.5 - 0.6 * u; r.feet[0] = foot(-1, -3.4, 2.8, 0.25); r.feet[1] = foot(1, 3.4, 3, 0.2)
    r.hands[1] = { at: [9, 1.6, 46.4], el: [-0.2, 1, -0.9], dir: [0.5, -0.6, 0.6], palm: [-0.6, -1, 0], open: 0.1 }; r.face = face({ lid: 0.7, brow: 0.5, smile: -0.1, mouth: 0.14 + 0.12 * u })
  } else if (act === 'give' || act === 'mend') {
    // To a child: down on one knee, and what he gives lies in both hands, as high as its hands are. Or to Wheelie: the same knee, and two busy hands.
    r.hip = [-2.4, 0.4, 12 + br * 0.1]; r.lean = act === 'give' ? 0.24 : 0.36; r.bend = 0.1; r.neck = 0.1; r.head = [0, act === 'give' ? -0.1 : -0.24, 0.05]
    r.feet[0] = { at: [7.2, -3.9, 2.5], pitch: 0, out: 0.12, knee: [0.6, -0.3, 1] }; r.feet[1] = { at: [-9.4, 3.4, 4.4], pitch: -1.25, out: 0.05, knee: [1, 0.3, -0.75] }
    if (act === 'give') { const y = 19.6 + br * 0.15; r.hands[0] = { at: [12.4, -2.2, y], el: [-0.4, -1, -0.6], dir: [0.9, 0.35, 0.1], palm: [0, 0.35, 1], open: 0.75 }; r.hands[1] = { at: [12.4, 2.2, y], el: [-0.4, 1, -0.6], dir: [0.9, -0.35, 0.1], palm: [0, -0.35, 1], open: 0.75 }; r.face = face({ smile: 0.95, brow: 0.5 }) }
    else { const w = sin(t * 2.7), v = sin(t * 5.1 + 1); r.hands[0] = { at: [12.4, -3, 13.8], el: [-0.4, -1, -0.5], dir: [1, 0.4, -0.2], palm: [0, 0.3, -1], open: 0.3 }; r.hands[1] = { at: [12 + w * 0.5, 2.4 + v * 0.35, 16.6 + w * 0.7], el: [-0.4, 1, -0.4], dir: [0.95, -0.4, -0.3], palm: [0, -0.5, -1], open: 0.05 }; r.face = face({ smile: 0.35, brow: -0.1, lid: 0.72, gy: 0.9 }) }
  } else if (act === 'step') { // Low, on a step or a stone, his arms on his knees.
    r.seat = 1; r.hip = [-2, 0, 11.6]; r.lean = 0.22; r.bend = 0.14; r.neck = 0.14; r.head = [0.1 * slow, 0, 0.04]
    r.feet[0] = { at: [10.6, -4, 2.5], pitch: 0, out: 0.15, knee: [0.5, -0.25, 1] }; r.feet[1] = { at: [12.6, 4, 2.7], pitch: 0.06, out: 0.2, knee: [0.5, 0.25, 1] }
    r.hands[0] = { at: [9.4, -2.2, 17.4], el: [-0.5, -1, 0], dir: [0.7, 0.8, -0.5], palm: [0, 0, -1], open: 0.4 }; r.hands[1] = { at: [10.2, 2, 16.6], el: [-0.5, 1, 0], dir: [0.8, -0.6, -0.5], palm: [0, 0, -1], open: 0.3 }
    r.face = face({ smile: 0.6 })
  }
  return r
}

/** From one pose to another: every number goes its own straight way. */
export function melt<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return mix(a, b as any, t) as any
  if (Array.isArray(a)) return a.map((v, i) => melt(v, (b as any)[i], t)) as any
  const o: any = {}; for (const k in a) o[k] = melt((a as any)[k], (b as any)[k], t); return o
}

export interface Wish { act?: Act; /** where he wants to be, and how fast, px/s (48 is easy) */ to?: { x: number; y: number } | null; speed?: number; /** the way he looks when he stands */ yaw?: number; /** somebody he looks at: his head goes there first */ look?: { x: number; y: number } | null; wind?: number; hold?: Held; hat?: boolean; /** he has his little stool with him */ stool?: boolean; /** the air pulls at the brim, 0 to 1 */ brim?: number; fluff?: number }
export interface Man { x: number; y: number; yaw: number; t: number; actT: number; phase: number; v: number; act: Act; from: Rig | null; blend: number; blink: number; head: number; sw: number[]; rig: Rig; pose: Pose; dice: number }
export const newMan = (x = 0, y = 0, yaw = 1.2): Man => { const rig = rigOf('stand'); return { x, y, yaw, t: 0, actT: 0, phase: 0, v: 0, act: 'stand', from: null, blend: 1, blink: 2, head: 0, sw: [0, 0, 0, 0], rig, pose: { yaw, rig, t: 0, wind: 0.6 }, dice: 7 } }
/** How long he takes from one pose into the next, s: down on a knee is slower than a wave. */
const TAKES: Partial<Record<Act, number>> = { kneel: 0.75, sit: 0.8, offer: 0.6, laugh: 0.35, wave: 0.42, think: 0.6, lie: 1, crawl: 0.6, hush: 0.7, puff: 0.45, sneeze: 0.25, give: 0.8, mend: 0.75, step: 0.9, perch: 0.8, perchl: 0.8, bare: 0.24, point: 0.32, pointl: 0.32, don: 0.16 }
export function stepMan(m: Man, dt: number, w: Wish) {
  m.t += dt; m.actT += dt
  // Going: he starts and stops softly, and turns before he goes far.
  let vx = 0, vy = 0; const go = w.to && Math.hypot(w.to.x - m.x, w.to.y - m.y) > 0.8, down = m.rig.hip[2] < 24
  if (go && !(down && m.blend < 1 && m.actT < 0.1)) {
    const dx = w.to!.x - m.x, dy = w.to!.y - m.y, d = Math.hypot(dx, dy), want = Math.min(w.speed ?? 48, d * 3.4 + 7) * (1 - 0.22 * Math.abs(dy / d)); m.v += clamp(want - m.v, -150 * dt, 95 * dt)
    const a = Math.atan2(dy, dx), e = wrap(a - m.yaw); m.yaw += clamp(e, -5.5 * dt, 5.5 * dt); const k = Math.max(0, cos(e)); vx = (dx / d) * m.v * k; vy = (dy / d) * m.v * k; const s = Math.min(1, d / (Math.hypot(vx, vy) * dt || 1)); m.x += vx * dt * s; m.y += vy * dt * s
  } else { m.v = Math.max(0, m.v - 190 * dt); if (w.yaw !== undefined) m.yaw += clamp(wrap(w.yaw - m.yaw), -3.2 * dt, 3.2 * dt) }
  const act: Act = go || m.v > 14 ? 'walk' : w.act && w.act !== 'walk' ? w.act : 'stand'
  if (act !== m.act) { m.from = m.rig; m.blend = 0; m.actT = 0; m.act = act; if (act === 'walk') m.phase = 0.9 }
  m.phase += (Math.hypot(vx, vy) * dt) / (STRIDE * reach(clamp(m.v / 48, 0.3, 1.2)) * Math.hypot(cos(m.yaw), 0.72 * sin(m.yaw)))
  const now = act === 'walk' ? walkRig(m.phase, clamp(m.v / 48, 0.3, 1.2)) : rigOf(act, m.actT)
  m.blend = Math.min(1, m.blend + dt / (act === 'walk' ? 0.28 : TAKES[act] ?? 0.45))
  const r = m.blend < 1 && m.from ? melt(m.from, now, smooth(m.blend)) : now
  // Going down or up he folds first: the hips dip in the middle of the way.
  if (m.blend < 1 && act !== 'walk') r.hip[2] -= sin(Math.PI * m.blend) * 0.7
  // He looks: first the head, as far as a neck goes.
  const near = w.look ? wrap(Math.atan2(w.look.y - m.y, w.look.x - m.x) - m.yaw) : 0; m.head += (clamp(Math.abs(near) > 2 ? 0 : near, -0.95, 0.95) - m.head) * Math.min(1, dt * 5); r.head = [r.head[0] + m.head, r.head[1], r.head[2]]
  m.blink -= dt; if (m.blink < 0) { m.dice = (m.dice * 16807) % 2147483647; m.blink = 2.2 + (m.dice % 1000) / 300 } if (m.blink < 0.13 && r.face.lid > 0.3) r.face = { ...r.face, lid: 0.1, smile: Math.min(r.face.smile, 0.3) }
  // Cloth on springs: it goes on when he stops.
  const [f, vf, l, vl] = m.sw, tf = r.sway[0], tl = r.sway[1], K = 70, C = 7; const af = K * (tf - f) - C * vf, al = K * (tl - l) - C * vl; m.sw = [f + vf * dt, vf + af * dt, l + vl * dt, vl + al * dt]; r.sway = [m.sw[0], m.sw[2]]
  m.rig = r; m.pose = { yaw: m.yaw, rig: r, t: m.t, wind: w.wind ?? 0.6, hold: act === 'offer' || act === 'give' ? w.hold ?? null : act === 'puff' || act === 'blow' ? (m.actT > 1 ? 'bare' : 'clock') : act === 'mend' ? 'pin' : act === 'don' && m.actT < 0.6 ? 'hat' : null, stool: act === 'sit' || (act === 'step' && !!w.stool), hat: act === 'don' ? m.actT >= 0.6 : w.hat, brim: w.brim, fluff: w.fluff }
  return m
}
