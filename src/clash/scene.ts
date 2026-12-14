/**
 * What the world draws while a battle is on: the ring and the creatures in it, as they look right now. The rules
 * (engine.ts) move creatures at once; this is the picture of them, which fx.ts walks, hops and squashes event by
 * event and view.ts keeps in step with the real state between events.
 */
import type { Id } from '../game'
import type { Point, Who } from './types'

export interface Unit {
  who: Who
  id: Id
  x: number
  y: number
  /** Height off the ground (hops), world units. */
  lift: number
  /** Squash and stretch, 1 = none. */
  sx: number
  sy: number
  rot: number
  /** Warm glow behind it, 0..1. */
  glow: number
  /** White flash from a hit, 0..1. */
  flash: number
  /** 0 standing, 1 sitting down asleep. */
  sleep: number
  alpha: number
  /** 1 looks right, -1 looks left. */
  face: 1 | -1
  /** The hit points drawn now, eased toward `hpTarget`. */
  hp: number
  max: number
  hpTarget: number
  evolved: boolean
  name: string
  /** Hide the health bar (a foe that has gone). */
  bar: boolean
  phase: number
}

export interface Scene {
  active: boolean
  centre: Point
  radius: number
  /** Ring opacity 0..1. */
  ring: number
  units: Map<Who, Unit>
  /** The companion whose moves show, or null. */
  selected: Id | null
  foe: Id | null
  /** Where the hero stands, just behind the team. */
  heroSpot: Point | null
  /** Seconds the scene has been up. */
  t: number
}

export const createScene = (): Scene => ({
  active: false,
  centre: { x: 0, y: 0 },
  radius: 120,
  ring: 0,
  units: new Map(),
  selected: null,
  foe: null,
  heroSpot: null,
  t: 0,
})

export function newUnit(who: Who, id: Id, at: Point, hp: number, max: number, name: string, evolved: boolean): Unit {
  return {
    who,
    id,
    x: at.x,
    y: at.y,
    lift: 0,
    sx: 1,
    sy: 1,
    rot: 0,
    glow: 0,
    flash: 0,
    sleep: 0,
    alpha: 1,
    face: 1,
    hp,
    max,
    hpTarget: hp,
    evolved,
    name,
    bar: true,
    phase: (id.charCodeAt(0) + id.length * 7) % 10,
  }
}

/** The units that stand on the team side, in order. */
export const teamUnits = (s: Scene) => [...s.units.values()].filter((u) => u.who !== 'foe')
export const foeUnit = (s: Scene) => s.units.get('foe')
