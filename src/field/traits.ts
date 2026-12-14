/** Per-species traits, scaled by level and evolution. Pure. Speeds are world units per second (1 unit = 0.5 m). */
import type { Id } from '../game'
import type { Temper } from './types'

export interface Traits {
  /** Units per second. */
  speed: number
  /** Body radius in units. */
  size: number
  /** Damage taken is divided by this. */
  toughness: number
  maxStamina: number
  /** Stamina per second while moving or standing. */
  regen: number
  /** How far its moves travel, in units. */
  reach: number
  temper: Temper
  /** Can step in front of a hurt friend. */
  guards: boolean
}

const BASE: Record<Id, Traits> = {
  // Tiny, very fast, fragile.
  volt: { speed: 64, size: 6, toughness: 0.8, maxStamina: 80, regen: 7, reach: 90, temper: 'bold', guards: false },
  // Medium, bold.
  ember: { speed: 42, size: 9, toughness: 1, maxStamina: 90, regen: 6, reach: 95, temper: 'bold', guards: false },
  // Quick in water, slow on dry rock (see `speedOn`).
  dew: { speed: 40, size: 9, toughness: 1, maxStamina: 90, regen: 6, reach: 100, temper: 'curious', guards: false },
  // Small, steady.
  pip: { speed: 38, size: 7, toughness: 0.95, maxStamina: 100, regen: 7, reach: 85, temper: 'steady', guards: false },
  // Slow body, far reach.
  luna: { speed: 26, size: 12, toughness: 1.1, maxStamina: 100, regen: 6, reach: 150, temper: 'curious', guards: false },
  // Large, slow, very tough, rarely dodges.
  stone: { speed: 20, size: 16, toughness: 1.6, maxStamina: 110, regen: 5, reach: 70, temper: 'steady', guards: true },
}

/** Traits of a companion at a level, evolved or not. Level 5 is the starting point of the scaling. */
export function traitsOf(id: Id, level: number, evolved = false): Traits {
  const b = BASE[id]
  const up = Math.max(0, level - 5)
  const e = evolved ? 1 : 0
  return {
    speed: b.speed * (1 + 0.012 * up) * (1 - 0.05 * e),
    size: b.size * (1 + 0.15 * e),
    toughness: b.toughness * (1 + 0.04 * up) * (1 + 0.15 * e),
    maxStamina: Math.round(b.maxStamina * (1 + 0.05 * up) * (1 + 0.1 * e)),
    regen: b.regen * (1 + 0.02 * up),
    reach: b.reach * (1 + 0.1 * e),
    temper: b.temper,
    guards: b.guards || (evolved && id === 'pip'),
  }
}

export const defaultTemper = (id: Id): Temper => BASE[id].temper

/**
 * Chance to step out of an attack from traits alone: speed and size, scaled by the stamina left. Surface and
 * held-item changes are added in mind.ts `dodgeChance`.
 */
export function dodgeBase(t: Pick<Traits, 'speed' | 'size'>, staminaFrac = 1): number {
  const raw = 0.05 + t.speed * 0.007 - (t.size - 10) * 0.01
  return Math.max(0, Math.min(0.75, raw)) * (0.5 + 0.5 * Math.max(0, Math.min(1, staminaFrac)))
}
