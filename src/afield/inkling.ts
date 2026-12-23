// Where the next thing to wonder about is. Nobody hands out errands here: when a talk is over, or nothing new has
// come up for a while, a kin trots a few steps toward something it is curious about, looks that way and says one
// line. This file only finds the something. Rules only: no drawing.
import type { KinId } from './content'
import { leadOf, type Air, type Game } from './game'
import { sunPair } from './guess'

export type InklingId = 'someone' | 'pair' | 'cool' | 'fluff' | 'thirsty' | 'steam' | 'falls'
export interface Inkling {
  id: InklingId
  /** Which kin is curious. */
  kin: KinId
  x: number
  z: number
}
export interface Places {
  spring: { x: number; z: number }
  /** The nearest water's edge to fill from, and where the waterfall lands. */
  river: { x: number; z: number }
  falls: { x: number; z: number }
}

/**
 * The nearest thing that could open a wonder nobody has had yet, in the weather there is right now. Nothing is
 * offered that could not happen: no pair of rocks under cloud, no colours without the Sun. `skip` is what has been
 * pointed at already.
 */
export function inklingOf(
  g: Game,
  at: { x: number; z: number },
  air: Air,
  places: Places,
  skip: ReadonlySet<string> = new Set(),
): Inkling | undefined {
  // The first wonder has its own beginning: the ring round the spring.
  if (g.wonders['warmth-moves'] !== 'told') return undefined
  const [ember, dew] = [g.kin.find((k) => k.id === 'ember'), g.kin.find((k) => k.id === 'dew')],
    list: Inkling[] = [],
    add = (id: InklingId, kin: KinId, p: { x: number; z: number }) => list.push({ id, kin, x: p.x, z: p.z })
  if (dew && !dew.joined) add('someone', 'ember', dew)
  if (!g.wonders['dark-warms'] && !g.guess) {
    const pair = sunPair(g.rocks, air, at, 700)
    if (pair) add('pair', 'ember', pair)
  }
  if (!g.wonders.downhill && ember && leadOf(g) === ember) {
    // A stone clearly cooler than Cindrift, near enough to walk to.
    let best: { x: number; z: number } | undefined,
      far = 420
    for (const r of g.rocks) {
      const d = Math.hypot(r.x - at.x, r.z - at.z)
      if (r.fed === undefined && ember.body.temp - r.body.temp > 8 && d < far) {
        far = d
        best = r
      }
    }
    if (best) add('cool', 'ember', best)
  }
  if (!g.wonders['warm-air-rises']) add('fluff', 'ember', places.spring)
  if (!g.wonders['wet-cools'] && dew?.joined)
    if (dew.cups < 1) add('thirsty', 'dew', places.river)
    else add('steam', 'dew', places.spring)
  // The colours need the Sun out and not too high.
  if (!g.wonders['mist-bow'] && dew?.joined && air.clear > 0.5 && air.sun > 0.15 && air.sun < 0.75)
    add('falls', 'dew', places.falls)
  let found: Inkling | undefined,
    near = Infinity
  for (const i of list) {
    const d = Math.hypot(i.x - at.x, i.z - at.z)
    if (!skip.has(i.id) && d < near) {
      near = d
      found = i
    }
  }
  return found
}
