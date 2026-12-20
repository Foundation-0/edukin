/**
 * How kin choose and dodge. Pure and deterministic: all randomness comes from the moment's own seeded rng.
 * A kin thinks about once a second. It picks a plan toward the goal's objectives (`Objective`), but first looks after
 * itself (get off fire and charged ground, rest when tired, guard a hurt friend). Tempers change the choice:
 * bold hurries in, steady holds back and guards, curious walks toward land that boosts its moves.
 */
import { boostFor } from '../clash/boosts'
import { BOOSTED } from '../clash/types'
import { moveEffect, movesFor, moveName, SLOT } from './moves'
import { cellAt, cellCentre, dist, flammable, neighbours, surr, clamp } from './surfaces'
import { dodgeBase, traitsOf } from './traits'
import type { Moment, Objective, Plan, Point, Unit } from './types'

/** mulberry32 on the moment's state. */
export function rand(f: { rng: number }): number {
  f.rng = (f.rng + 0x6d2b79f5) >>> 0
  let t = f.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export const DODGE_COST = 10
export const traitsFor = (u: Unit) => traitsOf(u.species, u.level, u.evolved)

/** Chance this unit steps out of an incoming move, from speed, size, stamina and the ground and air it stands in. */
export function dodgeChance(f: Moment, u: Unit): number {
  if (u.downed || u.stun > 0 || u.stamina < DODGE_COST) return 0
  const t = traitsFor(u)
  let size = t.size,
    speed = t.speed
  if (u.held === 'feather') {
    size *= 0.9
    speed *= 1.1
  }
  let c = dodgeBase({ speed, size }, u.stamina / u.maxStamina)
  if (u.held === 'feather') c += 0.08
  const i = cellAt(f.grid, u.pos)
  if (i >= 0) {
    const k = f.grid.ground[i]
    if (k === 'mud' && u.held !== 'waxLeaf') c *= 0.6
    else if (k === 'ice' || k === 'frost') c *= 0.5
    else if (k === 'vines') c *= 0.6
    if (f.grid.soil[i] === 'sand') c *= 0.85
    if (f.grid.air[i] !== 'none') c *= 1.35
    else if (f.sky.fog) c *= 1.2
    if (f.grid.slope[i] >= 0.08) c *= 1.1
  }
  return clamp(c, 0, 0.8)
}

/** Movement multiplier from the ground, species and held thing. */
export function speedMult(f: Moment, u: Unit): number {
  let m = 1
  const i = cellAt(f.grid, u.pos)
  if (i >= 0) {
    const k = f.grid.ground[i]
    if (k === 'mud') m *= u.held === 'waxLeaf' ? 0.9 : 0.5
    else if (k === 'vines') m *= 0.4
    else if (k === 'flood') m *= 0.6
    if (u.species === 'dew') {
      const wet = k === 'water' || k === 'flood' || k === 'wet' || k === 'puddle' || k === 'mud'
      m *= wet ? 1.3 : f.grid.soil[i] === 'rock' ? 0.75 : 1
    }
  }
  return m
}

/** Whether the ground at a point is somewhere to get off: fire, flood, charge or a burning neighbour. */
export function dangerAt(f: Moment, p: Point): boolean {
  const i = cellAt(f.grid, p)
  if (i < 0) return false
  const g = f.grid
  if (g.ground[i] === 'fire' || g.ground[i] === 'flood' || g.charge[i] > 0) return true
  return neighbours(i).some((j) => g.ground[j] === 'fire')
}
const softBad = (f: Moment, p: Point) => {
  const i = cellAt(f.grid, p)
  return i >= 0 && (f.grid.ground[i] === 'mud' || f.grid.ground[i] === 'vines')
}

function safeSpot(f: Moment, u: Unit): Point {
  let best: Point = u.pos,
    bestD = Infinity
  for (let r = 24; r <= 72; r += 24)
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + rand(f) * 0.3
      const p = { x: u.pos.x + Math.cos(a) * r, y: u.pos.y + Math.sin(a) * r }
      if (cellAt(f.grid, p) < 0 || dangerAt(f, p) || softBad(f, p)) continue
      const d = r + (f.grid.ground[cellAt(f.grid, p)] === 'water' ? 100 : 0)
      if (d < bestD) {
        bestD = d
        best = p
      }
    }
  return best
}

/** The best boosted spot within 60 units: a move whose land boost is at least BOOSTED there. Null if here is best. */
export function betterSpot(f: Moment, u: Unit): { at: Point; factor: number; move: number } | null {
  const best = (p: Point) => {
    const s = surr(f, p)
    let b = { factor: 1, move: -1 }
    for (let m = 0; m < u.moves; m++) {
      const x = boostFor(u.species, moveName(u.species, m), s).factor
      if (x > b.factor) b = { factor: x, move: m }
    }
    return b
  }
  const here = best(u.pos)
  let found: { at: Point; factor: number; move: number } | null = null
  for (let k = 0; k < 8; k++) {
    for (const r of [30, 60]) {
      const a = (k / 8) * Math.PI * 2
      const p = { x: u.pos.x + Math.cos(a) * r, y: u.pos.y + Math.sin(a) * r }
      if (cellAt(f.grid, p) < 0 || dangerAt(f, p) || softBad(f, p)) continue
      const b = best(p)
      if (b.factor >= BOOSTED && b.factor > here.factor + 0.05 && (!found || b.factor > found.factor)) found = { at: p, factor: b.factor, move: b.move }
    }
  }
  return found
}

/** Where a kin would stand to work on a target: where it is already if close enough, else at its reach from the target. */
export function standSpot(u: Unit, to: Point, reach: number): Point {
  const d = dist(u.pos, to)
  if (d <= reach) return u.pos
  return { x: to.x + ((u.pos.x - to.x) / d) * reach, y: to.y + ((u.pos.y - to.y) / d) * reach }
}

const idle = (f: Moment, to?: Point): Plan => ({ kind: 'idle', to, until: f.time + 1.2 })

/** The plan for one unit, from the goal's objectives. Called about once a second. */
export function decide(f: Moment, u: Unit, objectives: Objective[]): Plan {
  const t = traitsFor(u)
  const until = f.time + 1.5
  if (u.side === 'wild') return idle(f)
  // Look after itself first.
  if (dangerAt(f, u.pos)) return { kind: 'move', to: safeSpot(f, u), until }
  if (u.stamina < u.maxStamina * 0.15) return { kind: 'rest', until: f.time + 3 }
  if (u.plan.kind === 'rest' && u.stamina < u.maxStamina * 0.5) return { kind: 'rest', until: f.time + 1.5 }
  // Guard a hurt friend (steady or large kin).
  if (t.guards || u.temper === 'steady') {
    const friend = f.units.find((x) => x.side === 'ally' && x !== u && !x.downed && x.hp < x.maxHp * 0.4)
    if (friend && t.guards) return { kind: 'guard', who: friend.key, to: friend.pos, until }
  }
  // Work toward an objective this kin can serve.
  const ranked = [...objectives].sort((a, b) => b.urgency - a.urgency || dist(a.at, u.pos) - dist(b.at, u.pos))
  for (const o of ranked) {
    // Never walk into the flames or charged water to do a job: the spot it would stand on must be safe.
    if (dangerAt(f, standSpot(u, o.at, t.reach * 0.8))) continue
    const options = movesFor(u.species, u.moves, o.wants).filter((m) => u.cd[m] <= 0 && u.stamina >= SLOT[m].cost)
    if (!options.length) continue
    // Prefer the signature slot when it fits, else the quickest ready one.
    const move = options.includes(3) ? 3 : options[0]
    return { kind: 'work', move, to: o.at, who: o.id, until }
  }
  // Nothing to do: tempers differ.
  if (u.temper === 'curious') {
    const b = betterSpot(f, u)
    if (b) return { kind: 'move', to: b.at, until }
  }
  // Stay near the player.
  const home = { x: f.player.x + (u.key.charCodeAt(0) % 5) * 12 - 24, y: f.player.y + 20 }
  if (dist(u.pos, home) > 60 && u.temper !== 'bold') return { kind: 'move', to: home, until }
  return idle(f)
}

export const moveEffectOf = (u: Unit, move: number) => moveEffect(u.species, move)
export { flammable, cellCentre }
