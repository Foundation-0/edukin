/**
 * The valley's ground, as the footfalls hear it (feet.ts). Rules only, so it runs in the node tests.
 *
 * The world asks once a frame, while the player walks, what is under their feet. A bridge and the stepping stones
 * are crossings: they also say how far across the player is, and the footfalls play a scale from bank to bank.
 */
import { LANDMARKS, placeAt } from '../curiosity/geography'
import { STONE_RADIUS, bridges, river, steppingStones, water } from '../land'
import { altitudeAt, trailDistance } from '../living/specimens'
import type { Walk } from './feet'

/** Half the length of a bridge's deck, and half its width (land.ts `onBridge`). */
const DECK = 65,
  PLANKS = 16
/** How near the middle of a trail the ground is trodden bare. */
const TRODDEN = 11

/** What the weather has done to the ground where the player stands. */
export interface Underfoot {
  /** Snow is lying here. */
  snow?: boolean
  /** They are in a puddle. */
  puddle?: boolean
}

const unit = (v: number) => Math.max(0, Math.min(1, v))

/** What the player at (x, y) is walking on, how high up, and how far over a crossing. */
export function underfoot(x: number, y: number, now: Underfoot = {}): Walk {
  const height = Math.max(0, altitudeAt('valley', x, y))
  const deck = bridges.find((b) => Math.abs(y - b) < PLANKS && Math.abs(x - river(b)) < DECK)
  if (deck !== undefined)
    return { ground: 'wood', height, along: unit((x - river(deck) + DECK) / (2 * DECK)) }
  const row = LANDMARKS.steppingStones.y
  if (Math.abs(y - row) < STONE_RADIUS + 5) {
    const stones = steppingStones()
    if (x > stones[0].x - STONE_RADIUS && x < stones[stones.length - 1].x + STONE_RADIUS) {
      // Each stone is one note: the nearest stone's place in the row. The end stones sit on the banks.
      let nearest = 0
      for (let i = 1; i < stones.length; i++)
        if (Math.abs(stones[i].x - x) < Math.abs(stones[nearest].x - x)) nearest = i
      return { ground: 'stone', height, along: stones.length > 1 ? nearest / (stones.length - 1) : 0 }
    }
  }
  if (water(x, y)) return { ground: 'water', height }
  if (now.puddle) return { ground: 'water', height }
  if (placeAt({ x, y }) === 'echo-cave') return { ground: 'stone', height }
  if (now.snow) return { ground: 'snow', height }
  if (trailDistance(x, y, TRODDEN + 3) < TRODDEN) return { ground: 'path', height }
  return { ground: 'grass', height }
}
