/** What each of the 24 moves does to the land, and the timing of the four slots. Pure. */
import { species, type Id } from '../game'
import type { Effect } from './types'

const EFFECT: Record<string, Effect> = {
  'Tail Sweep': 'cover',
  'Sun Sip': 'none',
  'Twin Leaves': 'vines',
  'Sugar Rush': 'none',
  'Ember Flick': 'ignite',
  'Heat Tap': 'warm',
  'Thermal Lift': 'warm',
  'Solar Flare': 'ignite',
  'Splash Kick': 'drench',
  'Vapor Veil': 'mist',
  'Cloud Cover': 'shade',
  'Flash Flood': 'flood',
  'Beak Zap': 'zap',
  'Open Circuit': 'zap',
  'Magnet Lift': 'none',
  'Coil Surge': 'zap',
  'Pebble Roll': 'roll',
  'Lava Drop': 'ignite',
  'Sand Shield': 'bank',
  'Marble Crush': 'none',
  'Star Dust': 'none',
  'Peak Pulse': 'gust',
  'Slow Time': 'soothe',
  'Orbit Shift': 'none',
}
export const effectOf = (move: string): Effect => EFFECT[move] ?? 'none'
export const moveName = (id: Id, index: number) => species[id].moves[index]
export const moveEffect = (id: Id, index: number): Effect => effectOf(moveName(id, index))

/** Wind-up seconds, cooldown seconds and stamina cost per slot. */
export const SLOT = [
  { windup: 0.6, cd: 1.5, cost: 0 },
  { windup: 1.0, cd: 4, cost: 14 },
  { windup: 0.6, cd: 5, cost: 8 },
  { windup: 0.8, cd: 6, cost: 20 },
] as const

/** Slot indexes of this kin's known moves that do one of the wanted effects. */
export function movesFor(id: Id, known: number, wants: readonly Effect[]): number[] {
  const out: number[] = []
  for (let i = 0; i < known; i++) if (wants.includes(moveEffect(id, i))) out.push(i)
  return out
}
