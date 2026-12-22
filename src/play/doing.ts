/**
 * What the hand would do now: one answer, read by the E key, the big button, the chip in the world and the light round
 * the thing itself, so that none of them can say something the others do not do.
 *
 * Words only, so the node tests can check them. The world decides which it is (src/play/priority.ts and world.ts).
 */
import type { Specimen } from '../living/types'

export type Act =
  /** A clock is in the hand. */
  | 'blow'
  /** A ripe clock is within reach. */
  | 'pick'
  /** One was just blown: there is another ripe one a few steps off. */
  | 'another'
  /** The companion is wondering about something. */
  | 'ask'
  /** A sign, a tool in the grass, a landmark. */
  | 'look'
  | 'take'
  | 'visit'
  /** A specimen, touched first and looked at closely second. */
  | 'touch'
  | 'examine'

/** What the button says and does. `going`: the hero is on the way there, and it will happen on arrival. */
export interface Doing {
  act: Act
  /** What it is about: a specimen's name, a landmark, a kin. */
  name?: string
  /** For `touch`: what kind of thing it is, which decides the verb. */
  kind?: Specimen['kind']
  going?: boolean
}

/** What a hand does first to each kind of thing. The lens comes after (docs/play.md). */
const TOUCH: Partial<Record<Specimen['kind'], string>> = {
  tree: 'Shake',
  shrub: 'Rustle',
  flower: 'Brush',
  moss: 'Brush',
  rock: 'Knock on',
  water: 'Dip a hand in',
}

/** The words on the button. */
export function doingWords(d: Doing): string {
  const on = (verb: string) => (d.name ? `${verb} · ${d.name}` : verb)
  switch (d.act) {
    case 'blow':
      return 'Blow'
    case 'pick':
      return 'Pick · Seed head'
    case 'another':
      return 'Find another seed head'
    case 'ask':
      return `Ask ${d.name ?? 'your kin'}`
    case 'look':
      return on('Look at')
    case 'take':
      return on('Pick up')
    case 'visit':
      return d.name ?? ''
    case 'touch':
      return on((d.kind && TOUCH[d.kind]) || 'Examine')
    case 'examine':
      return on('Examine')
  }
}

/** Two answers that say the same thing on the button, so it is redrawn only when it changes. */
export const sameDoing = (a: Doing | undefined, b: Doing | undefined) =>
  a === b ||
  (!!a && !!b && a.act === b.act && a.name === b.name && a.kind === b.kind && !!a.going === !!b.going)
