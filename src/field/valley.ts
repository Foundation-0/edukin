/**
 * Valley events on the main path: about once an hour the game asks the rules whether the real weather allows a grass
 * fire on the heath, a flood on the Willow Banks or a frost night in the Reed Pond hollow. Rarely (at most once a game
 * day, one anywhere at a time) one is allowed. It then "rises": a sign shows at its place (see beacon.ts), the player
 * hears one small true line with a direction, and the moment starts when the player walks within reach. If nobody
 * comes it passes by itself, with one true line. What is brewing is part of the save (`Game.valley`), so a reload
 * never allows a second event the same day.
 */
import { surroundingsAt, DEFAULT_SEED, DEFAULT_T } from '../clash/surroundings'
import { rainSince } from '../living/almanac'
import { explainedTo } from '../curiosity/emergence'
import type { Game } from '../game'
import { FIRE_SETUP, FROST_COLD } from './goals'
import { EVENT_WANTS, canHelp, coldPool, eventPossible, guestFor, weatherReason } from './sim'
import { windToward } from './surfaces'
import { hash } from './paint'
import { FIXED_SPOT, HIVES, KINDS, PLACE_WORDS, type Brewing, type EventKind, type ValleyState } from './places'
import type { Point, Sky } from './types'

export type { Brewing, EventKind, ValleyState }
export { FLOOD_SPOT, FROST_SPOT, HIVES, NESTS } from './places'

export const REACH = 100
/** Chance per game hour, per kind, once the weather allows it. Kept low: a moment should feel like weather, not a timer. */
export const CHANCE = 0.2
/** Game minutes an event waits for the player before it passes by itself (four hours). */
export const WAIT = 240
/** No event is centred nearer than this to the cottage. */
export const FAR_FROM_HOME = 600

const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
/** Plain compass word for the way from one point to another (north is up). */
export function compass(from: Point, to: Point): string {
  const a = (Math.atan2(to.x - from.x, -(to.y - from.y)) * 180) / Math.PI
  return DIRS[Math.round((((a % 360) + 360) % 360) / 45) % 8]
}

/** Where each kind of event is centred. The fire's beehives lie downwind of its centre, so they are where it says. */
export function eventSpot(g: Game, kind: EventKind): Point {
  const fixed = FIXED_SPOT[kind]
  if (fixed) return { ...fixed }
  const t0 = g.living?.t ?? DEFAULT_T,
    seed = g.living?.seed ?? DEFAULT_SEED
  const w = windToward(surroundingsAt(HIVES, t0, seed).sky)
  return { x: Math.round(HIVES.x - w.x * FIRE_SETUP.orchardAhead), y: Math.round(HIVES.y - w.y * FIRE_SETUP.orchardAhead) }
}

const LINE: Record<EventKind, (dir: string) => string> = {
  fire: (d) => `Smoke on the wind, over ${PLACE_WORDS.fire}. Look ${d}.`,
  flood: (d) => `The river is running high at ${PLACE_WORDS.flood}. Look ${d}.`,
  frost: (d) => `A hard frost is settling by ${PLACE_WORDS.frost}. Look ${d}.`,
}

/** An event that rises now at its place: the sign goes up, and the line tells the player which way to look from where they stand. */
export function rise(g: Game, kind: EventKind, hero: Point, minute: number): Brewing {
  const at = eventSpot(g, kind)
  return { kind, at, line: LINE[kind](compass(hero, at)), from: minute, until: minute + WAIT }
}

/** The kinds in the order this game hour looks at them, so the first on the list does not always win. */
export function order(minute: number): number[] {
  const turn = ((Math.floor(minute / 60) % KINDS.length) + KINDS.length) % KINDS.length
  return KINDS.map((_, i) => (i + turn) % KINDS.length)
}

/** Game minutes after the first kin joins before the first event is guaranteed (about two game hours). */
export const FIRST_AFTER = 120

/** The game minute the first kin joined, or null when nobody has (a save with no stamp counts as long ago). */
export function joinedAt(g: Game): number | null {
  if (!g.team.length) return null
  const stamps = g.team.map((m) => g.curiosity?.emerged?.[m.id]).filter((x): x is number => typeof x === 'number')
  return stamps.length ? Math.min(...stamps) : -Infinity
}

/** Game minutes ahead the weather must still allow an event when it rises, so a child has time to walk there. */
export const HOLDS = 120
/**
 * Whether the real weather allows this event now and still will over the next two game hours (checked each hour).
 * An event that would pass before a child could walk to it does not rise.
 */
export function lasts(g: Game, kind: EventKind, at: Point): boolean {
  if (eventPossible(g, kind, at)) return false
  const t = g.living?.t
  if (!g.living || t === undefined) return true
  for (let dt = 60; dt <= HOLDS; dt += 60) if (weatherReason({ ...g, living: { ...g.living, t: t + dt } }, kind, at)) return false
  return true
}

/**
 * The guaranteed first event: no dice. It rises the first kind the real weather allows at this hour, and nothing
 * when the weather allows none (the next hour looks again). Never made up: it asks the same rules as brew().
 */
export function brewFirst(g: Game, hero: Point, minute: number, after?: EventKind): Brewing | null {
  const kinds = order(minute).map((i) => KINDS[i])
  // After an event, one of another kind comes first: something new to work out.
  for (const kind of [...kinds.filter((k) => k !== after), ...kinds.filter((k) => k === after)]) {
    if (!lasts(g, kind, eventSpot(g, kind))) continue
    return rise(g, kind, hero, minute)
  }
  return null
}

/** Game minutes after an event before the next one may come sooner than the dice (see `wondering`). */
export const NEXT_AFTER = 300
/**
 * Whether a kin of the team understands one idea and could soon understand a second. Two different ideas are what help
 * it grow, so the next event does not wait for another day: the first weather that allows one is taken.
 */
export const wondering = (g: Game) => g.team.some((m) => m.hp > 0 && explainedTo(g, m.id).length === 1) && !g.team.some((m) => explainedTo(g, m.id).length > 1)

/** One hourly check: the event the real weather allows right now, if the dice also say so. */
export function brew(g: Game, hero: Point, minute: number): Brewing | null {
  const seed = g.living?.seed ?? DEFAULT_SEED
  for (const i of order(minute)) {
    const kind = KINDS[i]
    if (hash(seed + Math.floor(minute / 60) * 31, i + 5) >= CHANCE) continue
    if (!lasts(g, kind, eventSpot(g, kind))) continue
    return rise(g, kind, hero, minute)
  }
  return null
}

/** The one true line when an event passes on its own, by what the weather is actually doing at its place. It never says the child was missed. */
export function passLine(g: Game, b: Brewing): string {
  const t0 = g.living?.t ?? DEFAULT_T,
    seed = g.living?.seed ?? DEFAULT_SEED
  const s = surroundingsAt(b.at, t0, seed)
  const k: Sky = s.sky
  // The weather still allows it, but nobody on the team knows a move for it and no wild kin of the place could help:
  // say that, not a weather the player never saw. (When a wild helper would have come, nobody on the team lacked a move.)
  if (!weatherReason(g, b.kind, b.at) && !canHelp(g, EVENT_WANTS[b.kind]) && !guestFor(g, b.kind)) return 'None of your kin knows a move for it yet, so it passed by.'
  if (b.kind === 'fire') {
    if (k.rain > 0) return 'The rain put the heath fire out.'
    if (k.fog) return 'Fog wet the air, and the heath fire died down.'
    if (rainSince(Math.floor(t0), seed, 48) >= 0.5) return 'The ground got wet, and the heath fire went out.'
    if (k.air < 5) return 'The air turned cold, and the heath fire died down.'
    if (k.windSpeed < 1.5) return 'The wind dropped, and the heath fire died down.'
    return 'The heath fire burned itself out.'
  }
  if (b.kind === 'flood') {
    if (s.water.riverFactor <= 1.1) return k.rain > 0 ? 'Rain is falling, but the river is not high now.' : 'The river went down.'
    return 'The river is still high. It goes down when the rain has run off.'
  }
  if (!k.night) return 'The Sun came up and the frost melted.'
  if (k.cover >= 0.5) return 'Cloud came over and held the warmth in, and the frost let go.'
  if (k.air - coldPool(k, b.at) > FROST_COLD) return 'The night air warmed up a little, and the frost let go.'
  return 'The frost still lies in the hollow. It melts when the air warms up.'
}

let hourSeen = -1
/** Forgets the hour last looked at (for tests that start a second game). */
export const resetValleyClock = () => {
  hourSeen = -1
}

/** What the player can see of a brewing event now, or null. */
export const brewingOf = (g: Game): Brewing | null => g.valley?.brewing ?? null

/**
 * Called every frame the player is free to walk. Once an hour it lets an event rise (not on a game day that already
 * had one) or pass; it ends one that the weather no longer allows or that has waited long enough. Returns the event
 * when the player has walked within reach of it, and the caller starts the moment.
 */
export function tickValley(g: Game, hero: Point, say: (line: string, ms: number) => void): { kind: EventKind; at: Point } | null {
  const t = g.living?.t ?? 0,
    hour = Math.floor(t / 60),
    day = Math.floor(t / 1440)
  const state: ValleyState = (g.valley ??= { day: -1, brewing: null })
  const b = state.brewing
  if (hour !== hourSeen) {
    const first = hourSeen < 0
    hourSeen = hour
    const soon = !!state.last && t - state.last.t >= NEXT_AFTER && wondering(g)
    if (b && !eventPossible(g, b.kind, b.at)) {
      // Still allowed: it goes on.
    } else if (b) {
      say(passLine(g, b), 7000)
      state.brewing = null
    } else if (!first && (day !== state.day || soon) && g.team.some((m) => m.hp > 0)) {
      // The first event ever is not left to the dice: once the first kin has been here a while, the weather's own
      // chance is taken the first hour it is there.
      const joined = joinedAt(g)
      const due = state.day === -1 && joined !== null && t - joined >= FIRST_AFTER
      const n = due ? brewFirst(g, hero, t) : soon ? brewFirst(g, hero, t, state.last?.kind) : brew(g, hero, t)
      if (n) {
        state.brewing = n
        state.day = day
        state.last = { kind: n.kind, t }
        say(n.line, 8000)
      }
    }
  }
  const now = state.brewing
  if (now && t > now.until) {
    say(passLine(g, now), 7000)
    state.brewing = null
    return null
  }
  if (now && Math.hypot(hero.x - now.at.x, hero.y - now.at.y) < REACH) {
    state.brewing = null
    return { kind: now.kind, at: { ...now.at } }
  }
  return null
}
