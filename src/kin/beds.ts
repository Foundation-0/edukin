/**
 * The beds in the shell of the rock kin: its own diary.
 *
 * A bed is laid for each chapter it shares with the child. What the bed is made of is no choice: it is what the weather
 * of that week really brought (`bedOf`, from the same rain the river and the soil go by). New beds go on top. Old ones
 * are never moved, changed or made thinner. The lowest of all is the old floor, granite, and was not laid by water.
 */
import type { KinSense } from './sense'

/** What a bed is made of. `floor` is the granite under all of them. */
export type BedKind = 'floor' | 'red' | 'sand' | 'lime' | 'mud' | 'leaf'
/** What was buried in it, on the day it was laid. */
export type Buried = 'shell' | 'print'

export interface StoneBed {
  kind: BedKind
  buried?: Buried
  /** Game minutes when it was laid, for the field book. */
  minute?: number
}
/** What belongs to this very one: hand it to `newKin` as `own`, and keep it in the save. */
export interface StoneOwn {
  /** From the oldest up, without the floor. */
  beds: readonly StoneBed[]
  /** How many of them were there when the shell slipped along its crack. Those cut; later ones are whole. */
  slip?: number
  /** How warm its shell was when it was saved, C (`ownOf`). Left out: as warm as the rocks round it. */
  warm?: readonly number[]
}

/** Rain in the last seven days, mm. A quarter of all weeks have less than the first, a quarter more than the second. */
export const DRY_WEEK = 13
export const WET_WEEK = 24

/** What a bed laid here and now would be made of. */
export function bedOf(s: Pick<KinSense, 'rainWeek' | 'season'>): Exclude<BedKind, 'floor'> {
  if (s.rainWeek <= DRY_WEEK) return s.season === 'summer' ? 'red' : 'sand'
  if (s.rainWeek >= WET_WEEK) return 'mud'
  return s.season === 'autumn' ? 'leaf' : 'lime'
}

/** One plain line for the field book, for each kind. */
export const BED_WORDS: Record<BedKind, string> = {
  floor: 'Granite. The old floor, here before all the others. It was once melted rock.',
  red: 'Red sand from a dry summer week. The iron in it has rusted.',
  sand: 'Sand from a dry week.',
  lime: 'Pale lime from a week that was not dry and not very wet, when the water was clear.',
  mud: 'Mud from a wet week.',
  leaf: 'Dark leaf soil from an autumn week, not dry and not very wet.',
}

/** The most beds a shell of this stage has room for, the floor not counted. */
export const ROOM = { small: 4, young: 5, grown: 7 } as const

/**
 * One chapter more: a new bed on top, made of what the week brought. The old list is not changed. Without room for one
 * more the same list comes back.
 */
export function layBed(own: StoneOwn, s: Pick<KinSense, 'rainWeek' | 'season' | 'minute'>, room: number, buried?: Buried): StoneOwn {
  if (own.beds.length >= room) return own
  return { ...own, beds: [...own.beds, { kind: bedOf(s), minute: Math.floor(s.minute), ...(buried ? { buried } : {}) }] }
}
/** The shell slips along its crack: every bed that is there now is cut. It happens once. */
export const slipNow = (own: StoneOwn): StoneOwn => (own.slip === undefined ? { ...own, slip: own.beds.length } : own)
