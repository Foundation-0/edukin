/** Every still pose from which the moves are made. Units: a hundredth of its height; angles in radians. turn: where it looks; 0 is to us, a quarter turn is to our right. */
import { type Arm, type Leg, type Pose, melt } from './body'
import type { V } from './m3'
/** Standing, it is turned to us a little more than an eighth of a turn: so one sees both arms, both legs and the V of its chest. */
export const HOME = 0.56, Q = Math.PI / 2, Z0 = 51.5
/** How deep the hub lies above the pelvis with the rim sunk, and the outer edge of the rim. */
export const HUB = 33 - 1.7 - 10, EDGE = 36.7
export const leg = (x: number, y: number, z: number, o: Partial<Leg> = {}): Leg => ({ toe: [x, y, z] as V, blade: 0, knee: 0.3, ...o })
export const arm = (o: Partial<Arm> = {}): Arm => ({ swing: 0.45, out: 0.22, twist: 0, elbow: 0.7, wrist: 0, roll: 0.2, grip: 0.55, ...o })
export const stand = (t: number): Pose => { const s = Math.sin(t); return {
  at: [0, 0, Z0], turn: t, tilt: 0.03, bank: 0, waist: 0.06, twist: -0.1 * s, side: 0, duck: 0.3, neck: 0.36, nod: 0.03, look: -0.4 * s, cock: 0.05 * s, ears: 0, eye: [-0.12 * s, 0], lid: 1,
  arm: [arm({ swing: 0.5, out: 0.2, elbow: 0.7 }), arm({ swing: 0.5, out: 0.2, twist: -1, elbow: 0.5 })], leg: [leg(-3, 15, -Z0, { knee: 0.34 }), leg(5, -15, -Z0, { knee: 0.34 })], slew: 0, spin: 0.5, drop: 0, leaves: 0 } }
export const TUCK: Arm = { swing: 0.02, out: 0.06, twist: 0.5, elbow: 2.0, wrist: 0.2, roll: 0, grip: 0.9 }
export const drawn = (t: number): Pose => ({ ...stand(t), waist: 0.04, twist: 0, duck: 1, neck: 0.12, nod: 0.02, look: -0.3 * Math.sin(t), cock: 0, ears: -0.08, eye: [0, 0], arm: [TUCK, TUCK] })
export const slewed = (t: number): Pose => ({ ...drawn(t), slew: -Q })
const SZ = EDGE - HUB
/** Down on its heels: the rim has sunk between the hips and stands on the ground. */
export const sunk = (t: number): Pose => ({ ...slewed(t), at: [0, 0, SZ], tilt: 0, waist: 0.0, neck: -0.04, duck: 1.2, drop: 1, ears: -0.24, look: -0.4 * Math.sin(t), eye: [-0.1 * Math.sin(t), 0], leg: [leg(8, 17, -SZ + 1.5, { blade: -0.18, knee: 0.9, up: 0.9 }), leg(12, -17, -SZ + 1.5, { blade: -0.18, knee: 0.9, up: 0.9 })] })
/** Seen from behind, its right hand is held out beside the rim: what it carries there stays to be seen. */
const BESIDE: Arm = { swing: 0.2, out: 0.34, twist: -0.7, elbow: 0.7, wrist: 0, roll: 0.6, grip: 0.7 }
/** Feet up beside the rim: the wheel carries it. */
export const wheel = (t: number): Pose => ({ ...sunk(t), arm: t > 2 ? [TUCK, BESIDE] : [TUCK, TUCK], leg: [leg(8, 14.5, -4.5, { blade: -0.95, knee: 0.25, up: 0.9 }), leg(12, -14.5, -4.5, { blade: -0.95, knee: 0.25, up: 0.9 })] })
export const mixp = melt
