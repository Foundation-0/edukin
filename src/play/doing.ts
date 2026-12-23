/**
 * What the hand would do now: one answer, read by the E key, the big button, the chip in the world and the light round
 * the thing itself, so that none of them can say something the others do not do.
 *
 * Words only, so the node tests can check them. The world decides which it is (src/play/priority.ts and world.ts).
 */
import type { LooseKind } from '../physics/bodies'

export type Act =
  /** A clock is in the hand. */
  | 'blow'
  /** A pebble, a cone, a stick or a leaf is in the hand. */
  | 'throw'
  /** A ripe clock is within reach. */
  | 'pick'
  /** One was just blown: there is another ripe one a few steps off. */
  | 'another'
  /** The companion is wondering about something: it points at it, or has a picture of it over its head. */
  | 'ask'
  /** It has asked, and its question is up: the words are those of the question's own button. */
  | 'follow'
  /** A sign, a tool in the grass or some other loose thing, a landmark. */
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
  /** For `touch`: what the hand does to it (`touchVerb` in answers.ts). */
  verb?: string
  going?: boolean
}

/** What the child knows the loose things of the valley by. */
export const LOOSE_NAMES: Record<LooseKind, string> = {
  pebble: 'Pebble',
  cone: 'Fir cone',
  stick: 'Stick',
  leaf: 'Leaf',
}

/** The words on the button. */
export function doingWords(d: Doing): string {
  const on = (verb: string) => (d.name ? `${verb} · ${d.name}` : verb)
  switch (d.act) {
    case 'blow':
      return 'Blow'
    case 'throw':
      return on('Throw')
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
    case 'follow':
    case 'visit':
      return d.name ?? ''
    case 'touch':
      return on(d.verb ?? 'Examine')
    case 'examine':
      return on('Examine')
  }
}

/** Two answers that say the same thing on the button, so it is redrawn only when it changes. */
export const sameDoing = (a: Doing | undefined, b: Doing | undefined) =>
  a === b ||
  (!!a && !!b && a.act === b.act && a.name === b.name && a.verb === b.verb && !!a.going === !!b.going)

/** For so long, seconds, a tap is still on a kin where it was: a finger comes down where the eye saw it a moment ago. */
export const LATE = 0.35
type Spot = { x: number; y: number }
/**
 * Where the middle of a kin has been in the last moment, for a finger that is chasing one on the run: on the ground, and
 * in the picture, which moves with the hero. Only one that has moved in both was running from the finger. One that trots
 * along behind the hero keeps its place in the picture, and one that stands still keeps its place on the ground.
 */
export function trail() {
  let been: { ground: Spot; seen: Spot; t: number }[] = []
  const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y)
  return {
    note(ground: Spot, seen: Spot, t: number) {
      const last = been.at(-1)
      // One that was put down somewhere else has not run there.
      if (last && (t < last.t || far(ground, last.ground) > 40 || far(seen, last.seen) > 40)) been = []
      been = been.filter((b) => t - b.t <= LATE)
      been.push({ ground: { ...ground }, seen: { ...seen }, t })
    },
    /** How near a tap is to the nearest place it has been. */
    from: (ground: Spot, seen: Spot) => been.reduce((least, b) => Math.min(least, Math.max(far(ground, b.ground), far(seen, b.seen))), Infinity),
  }
}

/**
 * Whom a tap is for where a kin stands, once the thing in the hand and what the hand reaches for have had their turn.
 * It goes to the nearest kin. One that is ready to grow starts its moment, whatever lies behind it. Then a sign or a
 * tool, if the tap is nearer to that. Then the kin itself, over a plant and over what it stands in front of.
 */
export function kinTap(o: {
  /** From the tap to the middle of the companion, and of a friend in the line. Infinity: it is not on it. */
  lead: number
  mate: number
  /** The nearer of them is ready to grow. */
  grows: boolean
  /** From the tap to a sign or a tool it is on. */
  thing?: number
  /** Something is there that comes before the companion: a landmark in front of it, or a wild kin nearer to the tap. */
  behind: boolean
}): 'grow' | 'lead' | 'mate' | undefined {
  const near = Math.min(o.lead, o.mate)
  if (near === Infinity) return undefined
  if (o.grows) return 'grow'
  if (o.thing !== undefined && o.thing <= near) return undefined
  if (o.lead > o.mate) return 'mate'
  return o.behind ? undefined : 'lead'
}
