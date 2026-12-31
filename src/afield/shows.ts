// The moving picture beside a kin's reply in a talk: the close look, showing what the bits do when that answer is
// tried out. The same drawing as the lens (lens.ts), run through a few seconds and then over again.
import { NAMES, type ShowId } from './content'
import { clamp, mix, smooth } from './gl/math'
import type { Matter } from '../close/lens'

const ROCK = '#a59a8c',
  EMBER = '#f08a4b',
  DEW = '#5ab8e8',
  YOU = '#e8b48c'
/** One run of the picture: a moment to look, the change, and a moment to see how it ended. */
export const RUN = 6
/** 0 at the start of a run to 1 once the change is over. */
const along = (t: number) => smooth(clamp(((t % RUN) - 1) / 3.2))

export interface Show {
  matter: Matter
  /** What the left and right halves are, each with how warm it is now; one label when there is one thing. */
  labels: string[]
}
/** A name over a number, on two lines so that the two halves stand level. */
const label = (name: string, temp: number) => `${name}\n${Math.round(temp)}°`
/** Two things pressed together that end up level, by the same rule as a hug. */
function pressed(a: [string, string, number], b: [string, string, number], end: number, k: number): Show {
  const l = mix(a[2], end, k),
    r = mix(b[2], end, k)
  return {
    matter: { kind: 'touch', left: { temp: l, tint: a[1] }, right: { temp: r, tint: b[1] } },
    labels: [label(a[0], l), label(b[0], r)],
  }
}
const alone = (name: string, tint: string, temp: number): Show => ({
  matter: { kind: 'solid', temp, tint },
  labels: [label(name, temp)],
})

/** What to draw for a reply, `t` seconds after it was given. */
export function showAt(id: ShowId, t: number): Show {
  const k = along(t)
  switch (id) {
    case 'give':
      return pressed(['rock', ROCK, 39], [NAMES.ember, EMBER, 10], 28, k)
    case 'air':
      return {
        matter: { kind: 'beside', gas: 13, solid: { temp: 10, tint: EMBER } },
        labels: [label('air', 13), label(NAMES.ember, 10)],
      }
    case 'squeeze':
      return pressed(['cold stone', ROCK, 10], [NAMES.ember, EMBER, 10], 10, 0)
    case 'less':
      // Fast bits and slow bits, side by side: all that cold is, is the slow ones.
      return {
        matter: {
          kind: 'apart',
          left: { temp: 39, tint: ROCK },
          right: { temp: 5, tint: EMBER },
        },
        labels: ['warm', 'cold'],
      }
    case 'alone':
      return alone('rock, alone', ROCK, 39)
    case 'wake':
      return pressed([NAMES.ember, EMBER, 34], [NAMES.dew, DEW, 9], 22, k)
    case 'slow':
      return alone(NAMES.dew, DEW, 9)
    case 'own':
      return alone('you, always', YOU, 37)
    case 'borrow':
      return alone('in the Sun', '#7fa05a', mix(16, 32, k))
    case 'wrapped':
      return alone('wrapped stone', ROCK, 10)
    case 'both-ways': {
      // First the warm rock, then the cool one: the jiggling runs the other way.
      const second = t % (2 * RUN) >= RUN
      return second
        ? pressed(['cool rock', ROCK, 10], [NAMES.ember, EMBER, 34], 15, k)
        : pressed(['warm rock', ROCK, 39], [NAMES.ember, EMBER, 10], 28, k)
    }
    case 'level':
      return pressed(['rock', ROCK, 30], [NAMES.ember, EMBER, 16], 25, clamp(k * 1.2))
  }
}
