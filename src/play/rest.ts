/**
 * Sitting down. A child who touches nothing for a while, with a friend beside them and nobody asking anything, sits
 * down on the ground, and a little later the buttons of the page fade away. There is nothing to do then, in good
 * company. Any key, tap or movement of the mouse brings everything back at once, and the tap that does presses nothing
 * the child could not see.
 *
 * It runs on the seconds of the drawn frames and not on the physics clock, because it is about the child and the page:
 * nothing in the valley depends on it. Nothing here is saved.
 */
/** Seconds without a touch until the explorer sits, and from then until the buttons begin to fade. */
export const SIT_DOWN = 20
export const FADE_AFTER = 6
/** How long they take to fade: the same three seconds as in src/game.css. */
export const FADE = 3
/** A button more than half gone is one a child does not see. A finger on it only brings it back, and does not press it. */
export const unseen = (opacity: number): boolean => opacity < 0.5

export interface Rest {
  /** Seconds nothing has been touched. */
  idle: number
}
export interface RestIn {
  /** A companion walks with them. */
  friend: boolean
  /** The child is at something, or something is asked of them: they are on their feet. */
  busy: boolean
  /** Something is up that is not for them to answer (a note, a friend that looks at a flower): no time goes by. */
  waits: boolean
}
export type Resting = 'up' | 'sits' | 'quiet'

export const freshRest = (): Rest => ({ idle: 0 })
export const restOf = (r: Rest): Resting => (r.idle >= SIT_DOWN + FADE_AFTER ? 'quiet' : r.idle >= SIT_DOWN ? 'sits' : 'up')
/**
 * How far the names and signs drawn in the world have gone, 0 to 1. They go together with the buttons, or it would not
 * be quiet: at once when the page asks for less motion.
 */
export const hushOf = (r: Rest, reduced: boolean): number => {
  const t = r.idle - SIT_DOWN - FADE_AFTER
  return t < 0 ? 0 : reduced ? 1 : Math.min(1, t / FADE)
}
export function restStep(r: Rest, i: RestIn, dt: number): Resting {
  if (!i.friend || i.busy) r.idle = 0
  else if (!i.waits && dt > 0) r.idle += dt
  return restOf(r)
}
