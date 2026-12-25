/** Play's part of the save: made fresh, and restored strictly so that a damaged record never costs the game. */
import { halfH, halfW } from '../land'
import { isShowId, type ShowId } from '../physics/shows'
import { ids, type Id } from '../game'
import { isHabitId } from './habits'
import { SOWN_MAX } from './clocks'
import { FIRST_ORDER } from './firsts'
import type { Play, Sown } from './types'

export const freshPlay = (): Play => ({ blown: {}, sown: [], firsts: {}, tally: {} })

const minute = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0
const onMap = (x: unknown, y: unknown) =>
  typeof x === 'number' && typeof y === 'number' && Math.abs(x) <= halfW && Math.abs(y) <= halfH
const KEY = /^[a-z]:[\w:.-]{1,60}$/

/** A companion there really is, a colon, and an idea a kin can act on. */
const HABIT = {
  test(key: string) {
    const [kin, id, ...more] = key.split(':')
    return !more.length && (ids as string[]).includes(kin as Id) && isHabitId(id)
  },
}
/** Six kin with five ideas each. */
const HABITS_MAX = 30

/** A record of numbers under short plain keys, with anything else left out. */
function numbers(raw: unknown, key: { test(key: string): boolean }, limit: number): Record<string, number> {
  const out: Record<string, number> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  let n = 0
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (n >= limit) break
    if (!key.test(k) || !minute(v)) continue
    out[k] = v
    n++
  }
  return out
}

export function restorePlay(raw: unknown): Play {
  const play = freshPlay()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return play
  const r = raw as Partial<Record<keyof Play, unknown>>
  play.blown = numbers(r.blown, KEY, 600)
  // Only first times the game knows: an inherited name such as 'constructor' is never a sketch.
  play.firsts = Object.fromEntries(
    Object.entries(numbers(r.firsts, /^[a-z][a-z-]{1,30}$/, 80)).filter(([id]) =>
      (FIRST_ORDER as string[]).includes(id),
    ),
  )
  play.tally = numbers(r.tally, /^[a-z][a-z-]{1,30}$/, 40)
  if (Array.isArray(r.sown))
    for (const s of r.sown as Partial<Sown>[]) {
      if (play.sown.length >= SOWN_MAX) break
      if (s && onMap(s.x, s.y) && minute(s.t)) play.sown.push({ x: s.x!, y: s.y!, t: s.t })
    }
  if (typeof r.trust === 'number' && r.trust >= 0 && r.trust <= 1) play.trust = r.trust
  if (typeof r.held === 'string' && KEY.test(r.held)) play.held = r.held
  if (minute(r.left)) play.left = r.left
  if (r.nudged === true) play.nudged = true
  if (Array.isArray(r.shown)) {
    const shown = [...new Set((r.shown as unknown[]).filter((id): id is ShowId => isShowId(id)))]
    if (shown.length) play.shown = shown
  }
  const habits = numbers(r.habits, HABIT, HABITS_MAX)
  if (Object.keys(habits).length) play.habits = habits
  const den = r.den as { x?: unknown; y?: unknown } | undefined
  if (den && onMap(den.x, den.y)) play.den = { x: den.x as number, y: den.y as number }
  return play
}
