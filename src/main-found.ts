// The find-in-the-world flow for instruments, kept apart from main.ts so it can be tested. A found instrument
// stays out of the kit until its calibration question is answered, as the older claim path does. Closing the
// panel leaves it lying where it was, so tapping the spot asks again.
import type { Game } from './game'
import { foundInstrument } from './living/kit'
import type { InstrumentId } from './living/types'

export type FindOutcome = { kind: 'refused' | 'had'; message: string } | { kind: 'ask' }

/** Looks at an instrument in the grass. Never leaves it in the kit: that waits for the right answer. */
export function findInstrument(g: Game, id: InstrumentId): FindOutcome {
  if (!g.living) return { kind: 'refused', message: 'There is no kit to add that to.' }
  const had = g.living.kit.includes(id)
  const result = foundInstrument(g, id)
  if (!result.ok) return { kind: 'refused', message: result.message }
  if (had) return { kind: 'had', message: result.message }
  g.living.kit = g.living.kit.filter((k) => k !== id)
  return { kind: 'ask' }
}

/** The right answer was given: the instrument goes into the kit. */
export function finishCalibration(g: Game, id: InstrumentId) {
  if (g.living && !g.living.kit.includes(id)) g.living.kit.push(id)
}
