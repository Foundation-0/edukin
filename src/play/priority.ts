/**
 * What E does when several things are in reach: the nearest thing wins. A clock the hero is holding is always for
 * blowing, and a loose thing in the hand (a pebble, a stick) is always for throwing. A ripe clock is for picking only
 * when nothing else the player might mean is nearer: a sign, an instrument, a landmark, a kin that is wondering, or a
 * specimen (other than the very patch the clock grows in).
 * A loose thing is for picking up only when it is the nearest thing of all.
 *
 * Rules only, so the node tests can check them (the world gathers the distances).
 */
export interface Reach {
  /** A clock is in the hero's hand. */
  held: boolean
  /** A loose thing (a pebble, a cone, a stick, a leaf) is in the hero's hand. */
  carrying?: boolean
  /** Distance to the nearest loose thing within picking range. */
  loose?: number
  /** Distance to the nearest ripe clock within picking range. */
  clock?: number
  /** Distance to the nearest of each other thing in reach. Absent when there is none. */
  thing?: number
  target?: number
  companion?: number
  /** A specimen in reach: how far its edge is, and whether it is the patch the clock stands in. */
  specimen?: { gap: number; patch: boolean }
  /** The child tapped one of these and stands by it: it is what they mean, and a clock that is nearer waits. */
  meant?: boolean
}

/** A thing this much nearer than the clock beats it; closer than this, the clock (a small thing) wins the tie. */
const MARGIN = 4

export function chooseInteraction(r: Reach): 'blow' | 'pick' | 'take' | 'throw' | 'other' {
  if (r.held) return 'blow'
  if (r.carrying) return 'throw'
  if (r.meant) return 'other'
  const rivals = [r.thing, r.target, r.companion, r.specimen && !r.specimen.patch ? r.specimen.gap : undefined]
  // A clock beside a loose thing keeps the same edge it has over everything else.
  if (r.loose !== undefined && (r.clock === undefined || r.loose + MARGIN < r.clock)) {
    const near = r.loose
    return rivals.some((d) => d !== undefined && d <= near) ? 'other' : 'take'
  }
  if (r.clock === undefined) return 'other'
  for (const d of rivals) if (d !== undefined && d + MARGIN < r.clock) return 'other'
  return 'pick'
}
