/**
 * Who is painted when. A step of a body costs little and is never left out; a picture costs ten times as much. So the one
 * the child looks at is painted at every step, and the others take turns, never many in one frame.
 *
 * How often their turn comes is chosen from the time the frames of the page really take (`pace`). Nobody is asked what
 * machine it is, and no clock is read here.
 */
export interface Turns {
  /** The time of a frame, ms, smoothed. */
  ms: number
  /** Which of `PACES` is in use. */
  pace: number
  /** Frames in a row that were too slow, or quick; and how long it has to be quick before it tries more again. */
  slow: number
  quick: number
  wait: number
  /** Frames since it was slowed down last, and how long a frame took then. If slowing did not help, the page itself is slow. */
  since: number
  was: number
}
export const newTurns = (): Turns => ({ ms: 1000 / 60, pace: 0, slow: 0, quick: 0, wait: 240, since: 0, was: 0 })

/** So much longer than on a quick machine the others wait for their turn. At the last one the watched kin waits a step, too. */
export const PACES = [1, 1.5, 2, 3]
/** A frame of a 60 Hz page has 16.7 ms. Over the first it is late, under the second all is well. */
const LATE = 18.5
const WELL = 17.6

/** One frame more, that took so many ms from the one before. */
export function pace(t: Turns, ms: number) {
  // A tab that was asleep says nothing about the machine.
  if (!(ms > 0) || ms > 250) return
  t.ms += (ms - t.ms) * 0.08
  t.since++
  if (t.ms > LATE) {
    t.quick = 0
    if (++t.slow > 20 && t.pace < PACES.length - 1) {
      // Slowed down for two seconds and not a bit quicker: it is not the kin that take the time. They get their turns back.
      t.slow = 0
      t.pace++
      if (!t.was) t.was = t.ms
      if (t.pace === 1) t.since = 0
    } else if (t.pace === PACES.length - 1 && t.since > 200) {
      if (t.ms > t.was * 0.95) {
        t.pace = 0
        t.slow = -1800
      } else t.slow = 0
      t.was = t.ms
      t.since = 0
    }
    return
  }
  t.slow = Math.min(t.slow, 0)
  if (t.ms < WELL && t.pace > 0 && ++t.quick > t.wait) {
    // It tries more. If that was too much, it waits twice as long before the next try.
    if (t.since < t.wait * 2) t.wait = Math.min(t.wait * 2, 7200)
    t.quick = 0
    t.pace--
    t.since = 0
    if (!t.pace) t.was = 0
  }
}
