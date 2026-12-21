// Small pure helpers for main.ts: how wonder sightings are remembered, how cards wait their turn, and the
// words for the in-world chip and the summit line. No DOM here, so they run under node tests.

/** Sightings kept per wonder: the first one, plus the most recent ones. Matches the save loader's cap. */
export const MAX_SIGHTINGS = 8

/**
 * Adds a sighting minute to a wonder's list. The first sighting always stays at index 0 (the Wonders page
 * says "first on" from it); older sightings in the middle drop off once the list is full. A repeat of the
 * minute already last in the list changes nothing. Old saves (plain lists of up to 8) work as they are.
 */
export function recordSighting(times: readonly number[] | undefined, t: number, max = MAX_SIGHTINGS): number[] {
  if (!times?.length) return [t]
  if (times[times.length - 1] === t) return times.slice()
  const next = [...times, t]
  return next.length > max ? [next[0], ...next.slice(next.length - (max - 1))] : next
}

/**
 * Whether a wonder has been seen with a friend there to share it. One seen before the first kin joined was only noted
 * down, so the next sighting still counts as the first. `joined` is the minute the first kin came, or null.
 */
export const sharedBefore = (times: readonly number[] | undefined, joined: number | null) =>
  joined !== null && !!times?.some((t) => t >= joined)

/** Cards that wait for the screen to be free. A card with a key already waiting is not added twice. */
export interface CardQueue {
  push(key: string, show: () => void): boolean
  /** Takes the oldest waiting card, or undefined. */
  take(): (() => void) | undefined
  readonly size: number
  has(key: string): boolean
}
export function createCardQueue(): CardQueue {
  const items: { key: string; show: () => void }[] = []
  return {
    push(key, show) {
      if (items.some((i) => i.key === key)) return false
      items.push({ key, show })
      return true
    },
    take: () => items.shift()?.show,
    get size() {
      return items.length
    },
    has: (key) => items.some((i) => i.key === key),
  }
}

/** The words on a wonder chip. */
export const chipText = (name: string) => `${name}! Tap to read`

/** What the child can see from the top of the ridge. One line, shown when the summit is first reached. */
export const SUMMIT_LINE =
  'From up here you can see the whole valley: the river wandering down to the sea, the mill, the old wood and the cottage roof, small as a button.'

/** True when a wonder chip may show now: the greeting is done, the screen is free and nothing just arrived. */
export function chipMayShow(now: number, state: { greeting: boolean; quietUntil: number; busy: boolean }): boolean {
  return !state.greeting && !state.busy && now >= state.quietUntil
}
