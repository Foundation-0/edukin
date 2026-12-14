/**
 * Valley events on the main path: about once an hour the game asks the rules whether the real weather allows a grass
 * fire, a flood or a frost night near its suitable spot. Rarely (at most once a game day) one is allowed, and the
 * player hears one small true line with a direction. The moment starts when the player walks within reach.
 */
import { surroundingsAt, DEFAULT_SEED, DEFAULT_T } from '../clash/surroundings'
import type { Game } from '../game'
import { FIRE_SETUP } from './goals'
import { eventPossible, type EventKind } from './sim'
import { windToward } from './surfaces'
import { hash } from './paint'
import type { Point } from './types'

export interface Brewing {
  kind: EventKind
  /** Where the moment is centred; it starts when the player is within `REACH` of it. */
  at: Point
  line: string
  /** Game minute after which it passes. */
  until: number
}

export const REACH = 100
/** Chance per game hour, per kind, once the weather allows it. Kept low: a moment should feel like weather, not a timer. */
export const CHANCE = 0.2
export const ORCHARD: Point = { x: -60, y: 330 }
export const RIVER_BANK: Point = { x: 129, y: 0 }
export const BEAN_BEDS: Point = { x: 49, y: 69 }

const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
/** Plain compass word for the way from one point to another (north is up). */
export function compass(from: Point, to: Point): string {
  const a = (Math.atan2(to.x - from.x, -(to.y - from.y)) * 180) / Math.PI
  return DIRS[Math.round((((a % 360) + 360) % 360) / 45) % 8]
}

/** Where each kind of event is centred. The fire's orchard lies downwind of its centre, so the orchard is where it says. */
export function eventSpot(g: Game, kind: EventKind): Point {
  const t0 = g.living?.t ?? DEFAULT_T,
    seed = g.living?.seed ?? DEFAULT_SEED
  if (kind === 'fire') {
    const w = windToward(surroundingsAt(ORCHARD, t0, seed).sky)
    return { x: Math.round(ORCHARD.x - w.x * FIRE_SETUP.orchardAhead), y: Math.round(ORCHARD.y - w.y * FIRE_SETUP.orchardAhead) }
  }
  if (kind === 'flood') return { ...RIVER_BANK }
  // The seedlings stand beside the bean beds.
  return { x: BEAN_BEDS.x - 50, y: BEAN_BEDS.y - 30 }
}

const LINE: Record<EventKind, (dir: string) => string> = {
  fire: (d) => `Smoke on the wind, from the orchard side. Look ${d}.`,
  flood: (d) => `The river is running high. Look ${d}, along the bank.`,
  frost: (d) => `A hard frost is settling by the bean beds. Look ${d}.`,
}

/** One hourly check: the event the real weather allows right now, if the dice also say so. */
export function brew(g: Game, hero: Point, minute: number): Brewing | null {
  const seed = g.living?.seed ?? DEFAULT_SEED
  const kinds: EventKind[] = ['fire', 'flood', 'frost']
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i],
      at = eventSpot(g, kind)
    if (eventPossible(g, kind, at)) continue
    if (hash(seed + Math.floor(minute / 60) * 31, i + 5) >= CHANCE) continue
    return { kind, at, line: LINE[kind](compass(hero, at)), until: minute + 240 }
  }
  return null
}
