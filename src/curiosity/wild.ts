// Which wild companions show themselves, and when. Shared by the world (drawing, meeting) and main (map list).
// A species is only seen in the wild once it has emerged for this player: now they know what to look for.
// After that, each kind is out only when its part of the world suits it.
import type { Game, Id } from '../game'
import type { Sky } from '../living/types'

/** Plain reason a wild one is out of sight right now, or null when it can be seen. */
export function wildHidden(g: Game, id: Id, sky: Sky): string | null {
  if (g.curiosity?.emerged[id] === undefined) return 'Not noticed yet.'
  const w = sky.weather
  switch (id) {
    case 'pip':
      return sky.daylight ? null : 'Spriglets fold up in the dark, like daisies.'
    case 'ember':
      return w.rain > 0 ? 'Cindrifts hide from rain. Water carries heat away fast.' : null
    case 'dew':
      return null
    case 'volt':
      return null
    case 'stone':
      return null
    case 'luna':
      return sky.sun.elevation < -6 ? null : 'Horolunes are too faint to see until the sky is dark.'
  }
  return null
}

export const wildShown = (g: Game, id: Id, sky: Sky) => wildHidden(g, id, sky) === null
