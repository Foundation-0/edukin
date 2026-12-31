/**
 * The hollow in the great old oak. It is the darkest and most inviting place on the first glass, so it answers, at any moment of the story and as often as one asks.
 * The child stands beside the opening and looks in: cool air comes out and brings two dry leaves; then somebody small in there opens two sleepy eyes, looks, and shuts them again.
 * It wants nothing and tells nothing. What it looks like stands in friendpaint.ts.
 */
import { SQUASH } from './ground'
import type { Play } from './things'
import type { World } from './world'
/** The opening, in the picture, and where the foot of the trunk is. */
export const OAK = { x: 520.5, y: 606, foot: 628 }
/** s: the cool air comes; the eyes open; they shut; it is dark again. */
export const DARK = { air: 0.25, wakes: 0.95, sleeps: 2.7, ends: 3.3 }
export interface Hollow { /** when somebody looked in at last, s of the world */ t: number; /** how often */ n: number; mind(): void; ask(): boolean }
export function makeHollow(w: World, p: Play, say: (k: string, X: number, Y: number, v?: number, who?: string) => void): Hollow {
  const X = OAK.x, Y = (OAK.foot + 7) / SQUASH, c = w.child
  const h: Hollow = { t: -99, n: 0,
    mind() { p.extra.delete('hollow'); if (Math.hypot(X - c.X, Y - c.Y) < 330) p.extra.set('hollow', [X, Y, 0]) },
    ask() { if (w.t - h.t > DARK.ends) { h.t = w.t; h.n++; say('hollow', X, Y, 40, 'hollow') } return true } }
  return h
}
