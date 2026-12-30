/** Plipkin goes along gladly, once somebody has said hello to it. But it can only be where the air is damp, and it says it is fine. */
import { ledge, wet } from './place'
/** Damp ground: the water is not farther than this. Behind the fall it is damp everywhere. */
const DAMP = 27
export const damp = (x: number, y: number) => ledge(x, y) || wet(x, y) > -DAMP
export type Trip = 'home' | 'along' | 'hop' | 'fine' | 'back'
/**
 * `along`: beside the child, as long as that is on damp ground. Where it gets dry: one hop too far, it sits, says that it
 * is fine, looks at its belly, and goes home. Then it stays at the water until the child comes there again.
 */
export function frog() {
  let trip: Trip = 'home', t = 0, dry = 0
  return {
    get trip() { return trip }, get t() { return t },
    /** `near`: how far the child is; `wetHere`: the child stands on damp ground; `still`: the frog is not on its way. */
    /** `known`: the child has greeted it, now or on another day. `from`: it has just been in the cave with the child. */
    follow() { trip = 'along'; t = dry = 0 },
    step(dt: number, near: number, wetHere: boolean, still: boolean, known = true) {
      t += dt; const go = (n: Trip) => { trip = n; t = 0 }
      if (trip === 'home') { if (known && wetHere && near < 150 && t > 1.5) go('along') }
      else if (trip === 'along') { dry = wetHere ? 0 : dry + dt; if (near > 260) go('home'); else if (dry > 0.7) { dry = 0; go(near < 200 ? 'hop' : 'home') } }
      else if (trip === 'hop') { if (still && t > 0.5) go('fine') }
      else if (trip === 'fine') { if (t > 4.2) go('back') }
      else if (still && t > 0.6) go('home')
      return trip
    },
  }
}
/** From the frog toward the child: the last damp place, and one hop beyond it. */
export const brink = (x0: number, y0: number, x1: number, y1: number, can: (x: number, y: number) => boolean): [number, number][] | null => {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d; let a: [number, number] | null = null
  for (let s = 0; s < d; s += 3) { const x = x0 + ux * s, y = y0 + uy * s; if (!damp(x, y)) { if (a) break; continue } if (can(x, y)) a = [x, y] }
  if (!a) return null; const b: [number, number] = [a[0] + ux * 17, a[1] + uy * 13]; return can(...b) ? [a, b] : [a]
}
