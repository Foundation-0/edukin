/**
 * The places one can be in: the valley, the cave behind the water, and the golden room under the cave. They lie in one world, far from each other,
 * so that the same bodies, hands, fingers, eyes and laws are at home in all of them. Picture coordinates.
 *   whereIs(x)    0 the valley, 1 the cave, 2 the golden room
 *   PLACES[n]     where it lies, how wide and how high it is, and how far up one sees
 */
import { H, TOP, W } from './place'
export type Where = 0 | 1 | 2
/** So far to the right the cave and the room lie. */
export const CAVE = 2000, ROOM = 4000
export const whereIs = (x: number): Where => (x < 1300 ? 0 : x < 3300 ? 1 : 2)
export const PLACES = [{ x: 0, w: W, h: H, top: TOP }, { x: CAVE, w: 640, h: 576, top: 0 }, { x: ROOM, w: 243, h: 540, top: -14 }] as const
/** The arch in the cave: shut as long as somebody sleeps in it. The ground and the ways ask here. */
export const arch = { open: false, /** counts how often that has changed */ n: 0 }
export const opens = (v: boolean) => { if (arch.open !== v) { arch.open = v; arch.n++ } }
