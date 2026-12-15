// Pictures worked out once and looked up afterwards.
//
// Some of what a frame draws is a pure function of a few small whole numbers. A plant leaning in the wind is
// the plainest case: the same plant leaning the same number of pixels is the same picture every time, and a
// plant only ever leans a handful of ways. Drawn afresh it takes a dozen image calls; looked up it takes one.
// So each such picture is painted once, on a sheet of its own, and stamped whole after that.
//
// The painting is done by the same function that used to draw straight to the screen, which keeps one account
// of how the picture is made and lets the table be checked against it pixel for pixel (tests/engine.mjs).
//
// The table is bounded. It holds at most `BUDGET` pixels (four bytes each); when it is full it lets go of what
// has gone longest unused, and a picture bigger than `LARGEST` is never kept at all.

import { sheet, type Ctx } from '../art/pixel'

/** The most pixels the table holds: 1.5 million, about 6 MB. */
export const BUDGET = 1_500_000
/** A picture larger than this is drawn the long way every time. */
export const LARGEST = 60_000
/** How much of the budget is left in use after the table lets go. */
const KEEP = 0.7

interface Kept {
  picture: HTMLCanvasElement
  size: number
  used: number
}

/** What goes in and comes out, for whoever is measuring. */
export interface Tally {
  kept: number
  pixels: number
  hits: number
  misses: number
  dropped: number
}

/**
 * A bounded table of pictures. `sizeOf` is the room there is; the default is `BUDGET`. Pure book-keeping apart
 * from `make`, which is how a blank picture is made (a canvas in the game, anything at all in a test).
 */
export function table<P>(make: (w: number, h: number) => P, room = BUDGET, largest = LARGEST) {
  const held = new Map<string, { picture: P; size: number; used: number }>()
  const names = new WeakMap<object, number>()
  let next = 1,
    tick = 0,
    pixels = 0
  const tally: Tally = { kept: 0, pixels: 0, hits: 0, misses: 0, dropped: 0 }
  /** Lets go of what has gone longest unused, until the table is down to `KEEP` of its room. */
  function shed() {
    const old = [...held].sort((a, b) => a[1].used - b[1].used)
    for (const [key, k] of old) {
      if (pixels <= room * KEEP) break
      held.delete(key)
      pixels -= k.size
      tally.dropped++
    }
  }
  return {
    /**
     * The picture of `of` done the way `how` says, `w` by `h`: looked up, or painted now by `paint` and kept.
     * Nothing comes back when the picture is too large to keep, and the caller draws it the long way.
     */
    get(of: object, how: string, w: number, h: number, paint: (picture: P) => void): P | undefined {
      const size = w * h
      if (size > largest || size <= 0) return undefined
      let name = names.get(of)
      if (!name) names.set(of, (name = next++))
      const key = name + ':' + how
      const found = held.get(key)
      if (found) {
        found.used = ++tick
        tally.hits++
        return found.picture
      }
      const picture = make(w, h)
      // Painting may itself look something up and keep it, so room is made afterwards.
      paint(picture)
      if (pixels + size > room) shed()
      held.set(key, { picture, size, used: ++tick })
      pixels += size
      tally.misses++
      return picture
    },
    tally(): Tally {
      return { ...tally, kept: held.size, pixels }
    },
    clear() {
      held.clear()
      pixels = 0
    },
  }
}

let pictures: ReturnType<typeof table<Ctx>> | undefined
/** The game's own table of canvases. */
export function kept() {
  return (pictures ??= table<Ctx>((w, h) => sheet(w, h)))
}

/** Whether the table is in use. Off, everything is drawn the long way: the reference the table is checked against. */
let on = true
export const tabled = () => on
export function useTable(yes: boolean) {
  on = yes
}
