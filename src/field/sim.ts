/**
 * The moment loop: `startCalm` and `startEvent` build a moment from the real valley, `step` advances it on a fixed
 * tick, `result` and `finishMoment` hand the outcome back to the game. Pure and deterministic from the saved state.
 */
import { boostFor, elementOf } from '../clash/boosts'
import { bestComboFor } from '../clash/combos'
import { DEFAULT_SEED, DEFAULT_T, surroundingsAt } from '../clash/surroundings'
import { rainSince } from '../living/almanac'
import { fieldXp, maxHp, species, type Game, type Id, type Mon } from '../game'
import { CALM_TUNE, FIRE_SETUP, FROST_COLD, FROST_TUNE, NEED_WANTS, goalDef, hazard, needFor, rockBy, unitOf } from './goals'
import { DODGE_COST, around, dangerAt, decide, standSpot, dodgeChance, rand, speedMult, traitsFor, workSpot } from './mind'
import { SLOT, moveEffect, moveName, movesFor } from './moves'
import {
  applyEffect, cellAt, cellCentre, cellsWithin, clamp, dist, EFFECT_RADIUS, push, seedGrid, stepRolls, surr, tickSurfaces, SIZE,
} from './surfaces'
import { defaultTemper } from './traits'
import { CUTTINGS, HIVES, NESTS, atSite, cuttingAt, inHollow, type EventKind } from './places'
import {
  COLS, CELL, MAX_OUT, ROWS, TICK,
  type Area, type Command, type Effect, type FieldEvent, type Goal, type ItemId, type Moment, type MomentResult, type Need, type Point, type Sky, type Unit,
} from './types'

export type { EventKind } from './places'
export interface StartOpts {
  /** A wild kin of the place that comes out with the team to help (startEvent sets it; false: none, for tests). */
  guest?: Id | false
  /** Kin to bring out (default: the party setup, else the healthy team, lead first). */
  out?: Id[]
  /** Override parts of the real sky (tests and playtests). */
  sky?: Partial<Sky>
  /** Start even if the real conditions would not make this moment (tests and playtests). */
  force?: boolean
  /** Calm: the trouble the wild kin is in (default: what the real sky allows). */
  need?: Need
  /** Seed offset for the random choices. */
  salt?: number
}

const unitVec = (from: Point, to: Point): Point => {
  const d = dist(from, to)
  return d < 1e-6 ? { x: 0, y: 0 } : { x: (to.x - from.x) / d, y: (to.y - from.y) / d }
}

function clock(g: Game) {
  return { t0: g.living?.t ?? DEFAULT_T, seed: g.living?.seed ?? DEFAULT_SEED }
}

/**
 * Cold air is heavy: on a still, clear night it drains into low ground and pools there, so the Reed Pond hollow is
 * colder than the open ground round it. This is how many degrees colder (0 anywhere else, or with wind or cloud).
 */
export const COLD_POOL = 2
export function coldPool(sky: Sky, at: Point): number {
  return inHollow(at) && sky.windSpeed < 2 && sky.cover < 0.3 ? COLD_POOL : 0
}

/** Which kin would come out for a moment, and how many of their four moves each knows. */
function partyFor(g: Game, out?: Id[]): { id: Id; moves: number }[] {
  const ids = out ?? (g.party?.out?.length ? g.party.out : [g.lead, ...g.team.map((m) => m.id).filter((id) => id !== g.lead)])
  return ids
    .filter((id, i, a) => a.indexOf(id) === i)
    .map((id) => g.team.find((m) => m.id === id))
    .filter((m): m is Mon => !!m && m.hp > 0)
    .slice(0, MAX_OUT)
    .map((m) => ({ id: m.id, moves: clamp(m.mastery + 1, 1, 4) }))
}
/** Whether some living kin on the team knows a move that does one of the wanted things. */
export const canHelp = (g: Game, wants: readonly Effect[], out?: Id[]) => partyFor(g, out).some((p) => movesFor(p.id, p.moves, wants).length > 0)
/** The moves that help with each valley event, wherever it is (warming a rock helps only a plant that has one beside it). */
export const EVENT_WANTS: Record<EventKind, Effect[]> = {
  fire: ['drench', 'flood', 'bank'],
  flood: ['bank', 'roll'],
  frost: ['cover', 'drench'],
}
const EVENT_NAME: Record<EventKind, string> = { fire: 'a grass fire', flood: 'a flood', frost: 'a frost night' }

/**
 * The wild kin that lives at each event's place and comes to help when nobody on the team knows a move for it: a
 * Rillip from the water for a fire or a frost (Splash Kick wets the grass and the cuttings), and a Shardle from the
 * bank for a flood (Pebble Roll and Sand Shield hold the water back). Its first move already helps, so it always can.
 */
export const GUEST: Record<EventKind, Id> = { fire: 'dew', flood: 'stone', frost: 'dew' }
/** The wild helper for this event, or null when the team can help by itself (or the helper is already on the team). */
export function guestFor(g: Game, kind: EventKind): Id | null {
  if (canHelp(g, EVENT_WANTS[kind])) return null
  const id = GUEST[kind]
  if (g.team.some((m) => m.id === id)) return null
  return movesFor(id, 1, EVENT_WANTS[kind]).length ? id : null
}

/** Why this moment cannot happen here and now, or null when the real weather allows it. */
export function eventPossible(g: Game, kind: EventKind, at: Point, sky?: Sky): string | null {
  const weather = weatherReason(g, kind, at, sky)
  if (weather) return weather
  // A moment nobody could help with would only be watched, so it does not start. A wild kin of the place helps a team
  // that has no move for it yet (see GUEST).
  if (!canHelp(g, EVENT_WANTS[kind]) && !guestFor(g, kind)) return 'None of your kin knows a move that helps with ' + EVENT_NAME[kind] + ' yet.'
  return null
}

export function weatherReason(g: Game, kind: EventKind, at: Point, sky?: Sky): string | null {
  const { t0, seed } = clock(g)
  const s = surroundingsAt(at, t0, seed)
  const k = sky ?? s.sky
  const minute = Math.floor(t0)
  if (kind === 'fire') {
    if (k.rain > 0 || k.fog) return 'Wet air and rain put grass fires out before they start.'
    if (rainSince(minute, seed, 48) >= 0.5) return 'The ground is still wet from the last rain, so the grass will not burn.'
    if (k.windSpeed < 1.5) return 'Without a breeze a grass fire has nothing to carry it.'
    if (k.air < 5) return 'It is too cold here for a grass fire to take hold.'
    return null
  }
  if (kind === 'flood') {
    if (s.water.kind !== 'river' && s.water.kind !== 'race' && s.water.kind !== 'pool') return 'There is no river close by to rise.'
    if (k.rain <= 0 && s.water.riverFactor <= 1.1) return 'The river is running low and calm, so it will not flood.'
    return null
  }
  // Cold enough to hurt young plants with nobody helping (the same line the seedlings use), or it is no frost night.
  if (!k.night || k.air - coldPool(k, at) > FROST_COLD) return 'A frost needs a night cold enough to hurt young plants, about -3 degrees.'
  if (k.cover >= 0.5) return 'Cloud keeps the heat in, so frost needs a clear sky.'
  return null
}

/**
 * A wild helper as a kin record, at full health. It has lived at that place all its life, so it knows all four of its
 * moves (a Shardle that could only roll pebbles would never hold a flood back; with Sand Shield it banks the water).
 */
export function guestMon(id: Id): Mon {
  const m: Mon = { id, level: 5, xp: 0, hp: 1, mastery: 3, battles: 0 }
  m.hp = maxHp(m)
  return m
}

function build(g: Game, at: Point, goal: Goal, opts: StartOpts, wild?: Mon): Moment {
  const { t0, seed } = clock(g)
  const real = surroundingsAt(at, t0, seed)
  const sky: Sky = { ...real.sky, ...(opts.sky ?? {}) }
  const out: Id[] = (
    opts.out ??
    (g.party?.out?.length ? g.party.out : [g.lead, ...g.team.map((m) => m.id).filter((id) => id !== g.lead)])
  )
    .filter((id, i, a) => a.indexOf(id) === i && (g.team.find((m) => m.id === id)?.hp ?? 0) > 0)
    .slice(0, MAX_OUT)
  const spots: Point[] = [
    { x: -30, y: 8 },
    { x: -42, y: -22 },
    { x: -18, y: -38 },
  ]
  const unit = (id: Id, mon: Mon, side: 'ally' | 'wild', pos: Point): Unit => {
    const t = traitsFor({ species: id, level: mon.level, evolved: !!mon.evolved } as Unit)
    return {
      key: side === 'ally' ? id : 'wild',
      side,
      species: id,
      level: mon.level,
      evolved: !!mon.evolved,
      moves: side === 'ally' ? clamp(mon.mastery + 1, 1, 4) : 4,
      pos,
      vel: { x: 0, y: 0 },
      hp: side === 'ally' ? mon.hp : 1,
      maxHp: side === 'ally' ? maxHp(mon) : 1,
      stamina: t.maxStamina,
      maxStamina: t.maxStamina,
      plan: { kind: 'idle', until: 0 },
      thinkIn: 0.1,
      cd: [0, 0, 0, 0],
      temper: side === 'ally' ? (g.party?.temper?.[id] ?? defaultTemper(id)) : defaultTemper(id),
      held: side === 'ally' ? (g.party?.held?.[id] ?? null) : null,
      casting: null,
      shield: 0,
      stun: 0,
      downed: false,
    }
  }
  // A wild helper of the place takes the last spot, so no more than three come out.
  const guest = opts.guest && !out.includes(opts.guest) ? opts.guest : undefined
  if (guest && out.length >= MAX_OUT) out.length = MAX_OUT - 1
  const units: Unit[] = out.map((id, i) => unit(id, g.team.find((m) => m.id === id)!, 'ally', { x: at.x + spots[i].x, y: at.y + spots[i].y }))
  if (guest) units.push(unit(guest, guestMon(guest), 'ally', { x: at.x + spots[out.length].x, y: at.y + spots[out.length].y }))
  if (wild) units.push(unit(wild.id, wild, 'wild', { x: at.x + 100, y: at.y - 20 }))
  const rng = ((seed * 2654435761) ^ (Math.floor(t0) * 40503) ^ ((opts.salt ?? 0) * 97) ^ goal.kind.length * 7919) >>> 0
  const f: Moment = {
    v: 1,
    goal,
    player: { ...at },
    time: 0,
    acc: 0,
    rng,
    t0,
    seed,
    centre: { ...at },
    sky,
    units,
    grid: seedGrid(at, t0, seed, sky),
    windups: [],
    marks: [],
    rolls: [],
    picked: [],
    focus: null,
    nextId: 1,
    known: { reactions: [...(g.reactions ?? [])], combos: [...(g.together ?? [])] },
    found: { reactions: [], combos: [] },
    noticing: { right: { ...(g.noticing?.right ?? {}) }, ...(g.noticing?.last ? { last: g.noticing.last } : {}) },
    puzzle: null,
    noticeWait: 0,
    told: {},
    events: [],
    over: null,
    score: 0,
    ...(guest ? { guest } : {}),
  }
  goalDef(f).prepare(f)
  return f
}

/** A wild kin in trouble that the player and the team can calm. Null if no trouble fits the real sky (unless forced). */
export function startCalm(g: Game, wild: Mon, at: Point, opts: StartOpts = {}): Moment | null {
  const { t0, seed } = clock(g)
  const sky: Sky = { ...surroundingsAt(at, t0, seed).sky, ...(opts.sky ?? {}) }
  const wet = sky.rain > 0 || rainSince(Math.floor(t0), seed, 6) >= 0.3
  const need = opts.need ?? needFor(sky, wet)
  if (!need) return null
  // A calm the team has no move for cannot be won, so it does not start. The first, guided moment is the exception:
  // it lends the helper a real action (see guide.ts).
  const guidedFirst = !(g.taught ?? []).includes('first')
  if (!opts.force && !guidedFirst && !canHelp(g, NEED_WANTS[need], opts.out)) return null
  const goal: Goal = { kind: 'calm', need, calm: CALM_TUNE.start, wild: 'wild', met: 0, limit: 180 }
  const m = build(g, at, goal, opts, wild)
  // It opens quietly: the kin arrive and look first, and the wild one does not act up for the first few seconds.
  for (const u of m.units) {
    if (u.side === 'ally') u.thinkIn = CALM_TUNE.quiet
    else u.cd[0] = CALM_TUNE.quiet + 2
  }
  return m
}

/** A valley event: a grass fire, a flood or a frost night. Null if the real weather does not allow it (unless forced). */
export function startEvent(g: Game, kind: EventKind, at: Point, opts: StartOpts = {}): Moment | null {
  const { t0, seed } = clock(g)
  let sky: Sky = { ...surroundingsAt(at, t0, seed).sky, ...(opts.sky ?? {}) }
  const place = atSite(kind, at)
  if (!opts.force && eventPossible(g, kind, at, sky)) return null
  const area = (name: string, p: Point, r: number): Area => ({ name, at: p, r, hits: [], fuel: 0 })
  const guest = opts.guest === false ? null : guestFor(g, kind)
  if (guest) opts = { ...opts, guest }
  if (kind === 'fire') {
    const to = (sky.windFrom + 180) * (Math.PI / 180)
    // At the heath the beehives are where they are; anywhere else the protected patch lies downwind of the centre.
    const p = place ? { ...HIVES } : { x: at.x + Math.sin(to) * FIRE_SETUP.orchardAhead, y: at.y - Math.cos(to) * FIRE_SETUP.orchardAhead }
    return build(g, at, { kind: 'fire', areas: [area(place ? 'the beehives' : 'the orchard', p, 36)], limit: 120 }, opts)
  }
  if (kind === 'frost') {
    // The hollow pools cold air on a still, clear night.
    if (!opts.sky || opts.sky.air === undefined) {
      sky = { ...sky, air: sky.air - coldPool(sky, at) }
      opts = { ...opts, sky: { ...(opts.sky ?? {}), air: sky.air } }
    }
    const seedlings = [0, 1, 2, 3].map((i) => ({
      at: place ? { ...CUTTINGS[i] } : cuttingAt(at, i),
      temp: sky.air, cover: 0, spray: 0, rock: false, hurt: 0, lost: false,
    }))
    return build(g, at, { kind: 'frost', seedlings, limit: FROST_TUNE.limit }, opts)
  }
  // Flood: needs open water in the grid, and beds on dry land some way from it.
  const m = build(g, at, { kind: 'flood', areas: [], rise: 60, limit: 150 }, opts)
  const water: number[] = []
  for (let i = 0; i < SIZE; i++) if (m.grid.ground[i] === 'water') water.push(i)
  if (!water.length) return null
  const goal = m.goal as Extract<Goal, { kind: 'flood' }>
  if (place) {
    goal.areas.push(area('the willow nests', { ...NESTS }, 28))
    return m
  }
  let best = -1,
    bestScore = Infinity
  for (let i = 0; i < SIZE; i++) {
    const c = cellCentre(m.grid, i)
    if (m.grid.ground[i] === 'water' || c.x < m.grid.origin.x + 48 || c.x > m.grid.origin.x + COLS * CELL - 48 || c.y < m.grid.origin.y + 48 || c.y > m.grid.origin.y + ROWS * CELL - 48) continue
    let d = Infinity
    for (const w of water) d = Math.min(d, dist(c, cellCentre(m.grid, w)))
    if (d < 70 || d > 160) continue
    const s = Math.abs(d - 100) + dist(c, at) * 0.2
    if (s < bestScore) {
      bestScore = s
      best = i
    }
  }
  if (best < 0) return null
  goal.areas.push(area('the seed beds', cellCentre(m.grid, best), 28))
  return m
}

// ---- The loop ---------------------------------------------------------------------------------------------------------

const alive = (f: Moment) => f.units.filter((u) => u.side === 'ally' && !u.downed)

/** Seconds the team gathers for a Together move: long enough to see, too short for the trouble to run away. */
export const GATHER = 1.2
/** Seconds a sent kin keeps to the place it was sent before it thinks for itself again. */
export const SENT = 8

/**
 * The child sends a kin to a place. It does the first move it knows that helps with this goal there, by a safe way
 * round. Near the wild kin or a cutting the place is taken to be that kin or cutting. A kin with no move for it simply
 * goes and stands there. Where no safe spot is close enough it stays, and says so (`ok: false`).
 */
function sendTo(f: Moment, u: Unit, tap: Point) {
  const reach = traitsFor(u).reach * 0.8
  const goal = f.goal
  let to = { ...tap },
    wants = SEND_WANTS[goal.kind]
  if (goal.kind === 'calm') {
    const w = unitOf(f, goal.wild)
    if (w && dist(w.pos, tap) < 50) {
      to = { ...w.pos }
      wants = NEED_WANTS[goal.need]
    }
  } else if (goal.kind === 'frost') {
    const s = goal.seedlings.filter((x) => !x.lost).sort((a, b) => dist(a.at, tap) - dist(b.at, tap))[0]
    if (s && dist(s.at, tap) < 30) {
      delete s.wait
      to = { ...s.at }
      wants = rockBy(f, s.at) ? [...EVENT_WANTS.frost, 'warm'] : EVENT_WANTS.frost
    }
  }
  const move = movesFor(u.species, u.moves, wants)[0]
  // It can go when there is a safe spot to do it from, and a safe way there.
  const spot = move === undefined ? (dangerAt(f, to) ? null : to) : workSpot(f, u, to, reach - 4)
  const ok = !!spot && (dangerAt(f, u.pos) || !!around(f, u.pos, spot))
  push(f, { kind: 'sent', who: u.key, to, ok })
  if (!ok) return
  if (move === undefined) u.plan = { kind: 'come', to, until: f.time + SENT }
  else {
    u.cd[move] = 0
    u.stamina = Math.max(u.stamina, SLOT[move].cost)
    u.plan = { kind: 'work', move, to, who: 'sent', until: f.time + SENT }
  }
  u.thinkIn = SENT
}
const SEND_WANTS: Record<Goal['kind'], Effect[]> = { calm: [], fire: EVENT_WANTS.fire, flood: EVENT_WANTS.flood, frost: [] }

function applyCommand(f: Moment, c: Command) {
  const targets = f.units.filter((u) => u.side === 'ally' && !u.downed && (!f.picked.length || f.picked.includes(u.key as Id)))
  if (c.kind === 'pick') {
    f.picked = c.ids.filter((id) => f.units.some((u) => u.key === id)).slice(0, MAX_OUT)
    return
  }
  if (c.kind === 'send') {
    // Only a kin the child chose goes: nobody is sent by accident.
    if (f.picked.length) for (const u of targets) sendTo(f, u, c.to)
  } else if (c.kind === 'come') {
    f.player = { ...c.to }
    for (const u of targets) {
      u.plan = { kind: 'come', to: { ...c.to }, until: f.time + 8 }
      u.thinkIn = 8
    }
  } else if (c.kind === 'bold') for (const u of targets) u.temper = u.temper === 'bold' ? 'steady' : 'bold'
  else if (c.kind === 'focus') {
    f.focus = 0
    for (const u of alive(f)) {
      // A kin on its way to a move the child asked for finishes it first.
      if (u.plan.who === 'dash' || u.plan.who === 'sent') continue
      // One in the middle of a move finishes that too, then gathers: the newest call is the one it follows.
      u.plan = { kind: 'focus', until: f.time + GATHER }
      u.thinkIn = u.casting !== null ? Math.max(u.thinkIn, GATHER) : GATHER
    }
  }
  f.picked = []
}

/** Seconds a kin is safe from the ground after the ground stung it, so it can step out. */
export const GROUND_IMMUNITY = 1.5

/** Whether a point is on a burning or charged cell, the two things that sting a kin standing on them. */
const standingHot = (f: Moment, p: Point) => {
  const i = cellAt(f.grid, p)
  return i >= 0 && (f.grid.ground[i] === 'fire' || f.grid.charge[i] > 0)
}

function sting(f: Moment, u: Unit, amount: number, by: string) {
  if (u.downed || u.side !== 'ally') return
  let take = amount / traitsFor(u).toughness
  // A steady kin standing close steps in front of a friend.
  const guard = f.units.find((x) => x !== u && x.side === 'ally' && !x.downed && x.plan.kind === 'guard' && x.plan.who === u.key && dist(x.pos, u.pos) < 40)
  let who = u
  if (guard) {
    who = guard
    take *= 0.6
    push(f, { kind: 'guard', by: guard.key, for: u.key })
  }
  if (who.shield > 0) {
    const s = Math.min(who.shield, take)
    who.shield -= s
    take -= s
  }
  take = Math.round(take * 10) / 10
  if (take <= 0) return
  who.hp = Math.max(0, who.hp - take)
  push(f, { kind: 'hit', target: who.key, amount: take, by })
  if (who.hp <= 0) {
    who.downed = true
    who.plan = { kind: 'idle', until: f.time + 99 }
    push(f, { kind: 'faint', who: who.key })
  }
}

/** How much farther a move reaches when the child worked out that it would help. */
export const WORKED_OUT = 1.6
/** And a little wider for a place the child chose. */
export const CHOSEN = 1.3

function startWork(f: Moment, u: Unit) {
  const p = u.plan
  if (p.kind !== 'work' || p.move === undefined || !p.to) return
  const m = p.move
  const s = surr(f, u.pos)
  const b = boostFor(u.species, moveName(u.species, m), s)
  // A move done because the child worked something out, or was sent for, is an extra: it costs nothing, and the kin is
  // free to go straight on with what it was doing.
  const extra = p.who === 'dash' || p.who === 'sent'
  u.cd[m] = extra ? 0 : SLOT[m].cd
  if (!extra) u.stamina -= SLOT[m].cost
  // What the child worked out lands bigger: understanding is what makes a move strong.
  const wide = p.who === 'dash' ? WORKED_OUT : p.who === 'sent' ? CHOSEN : 1
  const w = hazard(f, u.key, moveName(u.species, m), moveEffect(u.species, m), u.pos, p.to, (EFFECT_RADIUS[moveEffect(u.species, m)] || 14) * wide, 0, SLOT[m].windup)
  if (wide > 1) w.wide = wide
  w.move = m
  w.element = elementOf(u.species)
  w.source = b.source
  w.sourceKind = b.sourceKind
  w.boosted = b.factor >= 1.15
  u.casting = w.id
  u.plan = { kind: 'idle', until: f.time + 1 }
  u.thinkIn = extra ? SLOT[m].windup + 0.3 : Math.max(u.thinkIn, SLOT[m].windup + 0.3)
}

function land(f: Moment, w: (typeof f.windups)[number]) {
  const by = unitOf(f, w.by)
  if (by) by.casting = null
  push(f, { kind: 'move', by: w.by, name: w.name, element: w.element, from: w.from, to: w.to, source: w.source, sourceKind: w.sourceKind, boosted: w.boosted, damage: w.damage })
  applyEffect(f, w.effect, w.to, { by: w.by, flint: by?.held === 'flint', wire: by?.held === 'wire', wide: w.wide })
  goalDef(f).onEffect(f, w.effect, w.to, by ?? null)
  if (w.damage > 0)
    for (const u of f.units) {
      if (u.side !== 'ally' || u.downed || w.dodged.includes(u.key) || w.by === u.key) continue
      if (dist(u.pos, w.to) <= w.radius + traitsFor(u).size) sting(f, u, w.damage, w.by)
    }
  if (by && by.side === 'ally') together(f, by, w)
}

/** Two kin whose moves meet on the same place within a few seconds make a Together move, if the pair has one. */
function together(f: Moment, by: Unit, w: { to: Point; element: Moment['marks'][number]['element'] }) {
  f.marks = f.marks.filter((m) => f.time - m.t < 5)
  const other = f.marks.find((m) => m.by !== by.key && m.element !== w.element && dist(m.at, w.to) <= 70)
  f.marks.push({ at: { ...w.to }, element: w.element, by: by.key, t: f.time })
  if (!other) return
  const found = bestComboFor([w.element, other.element], surr(f, w.to))
  if (!found || !found.ready) return
  const c = found.combo
  if (f.time - (f.told['combo:' + c.id] ?? -99) < 8) return
  f.told['combo:' + c.id] = f.time
  const first = !f.known.combos.includes(c.id) && !f.found.combos.includes(c.id)
  if (first) f.found.combos.push(c.id)
  const mate = unitOf(f, other.by)
  push(f, { kind: 'combo', id: c.id, name: c.name, why: c.why, actors: [by.key, other.by], from: [mate?.pos ?? other.at, by.pos], to: w.to, damage: 0, found: first })
  if (c.effect === 'heal')
    for (const u of alive(f)) {
      const amount = Math.round(u.maxHp * 0.2)
      u.hp = Math.min(u.maxHp, u.hp + amount)
      push(f, { kind: 'heal', who: u.key, amount })
    }
  if (c.effect === 'shield') for (const u of alive(f)) u.shield += 4
  if (f.goal.kind === 'calm') {
    f.goal.calm = clamp(f.goal.calm + 8 * c.power, 0, 100)
    push(f, { kind: 'calm', calm: f.goal.calm, delta: 8 * c.power })
  }
}

function moveUnit(f: Moment, u: Unit, to: Point, dt: number, stop: number) {
  const t = traitsFor(u)
  const d = dist(u.pos, to)
  let want = { x: 0, y: 0 }
  if (d > stop) {
    const v = unitVec(u.pos, to)
    const sp = t.speed * (u.held === 'feather' ? 1.1 : 1) * speedMult(f, u)
    want = { x: v.x * sp, y: v.y * sp }
  }
  const i = cellAt(f.grid, u.pos)
  const icy = i >= 0 && (f.grid.ground[i] === 'ice' || f.grid.ground[i] === 'frost')
  if (icy) {
    // Slippery: the old motion lingers, and the slope pulls things downhill.
    u.vel = { x: u.vel.x * 0.93 + want.x * 0.07 + f.grid.downX[i] * 30 * dt, y: u.vel.y * 0.93 + want.y * 0.07 + f.grid.downY[i] * 30 * dt }
  } else u.vel = want
  u.pos = { x: u.pos.x + u.vel.x * dt, y: u.pos.y + u.vel.y * dt }
}

function clampToGrid(f: Moment, u: Unit) {
  const g = f.grid.origin
  u.pos.x = clamp(u.pos.x, g.x + 8, g.x + COLS * CELL - 8)
  u.pos.y = clamp(u.pos.y, g.y + 8, g.y + ROWS * CELL - 8)
}

function tick(f: Moment) {
  const dt = TICK
  f.time += dt
  f.noticeWait = Math.max(0, f.noticeWait - dt)
  const def = goalDef(f)
  def.tick(f, dt)
  tickSurfaces(f, dt)
  stepRolls(f, dt)
  const objectives = def.objectives(f)
  const half = Math.floor(f.time * 2) !== Math.floor((f.time - dt) * 2)
  const cold = f.sky.air < 2
  // Focus: gather for a moment, then everyone who can help does it together on the most urgent objective.
  if (f.focus !== null) {
    f.focus += dt
    if (f.focus >= GATHER) {
      f.focus = null
      const jobs = [...objectives].sort((a, b) => b.urgency - a.urgency)
      for (const u of alive(f)) {
        if (u.casting !== null || u.plan.who === 'dash' || u.plan.who === 'sent') continue
        u.thinkIn = 0
        for (const job of jobs) {
          const m = movesFor(u.species, u.moves, job.wants).find((x) => u.stamina >= SLOT[x].cost)
          if (m === undefined || dangerAt(f, standSpot(u, job.at, traitsFor(u).reach * 0.8))) continue
          u.plan = { kind: 'work', move: m, to: { ...job.at }, who: job.id, until: f.time + 4 }
          u.cd[m] = 0
          u.thinkIn = 2
          break
        }
      }
    }
  }
  for (const u of f.units) {
    if (u.downed) continue
    for (let m = 0; m < 4; m++) u.cd[m] = Math.max(0, u.cd[m] - dt)
    u.stun = Math.max(0, u.stun - dt)
    const t = traitsFor(u)
    const resting = u.plan.kind === 'rest' || u.plan.kind === 'focus'
    u.stamina = Math.min(u.maxStamina, u.stamina + t.regen * (resting ? 2 : 1) * (cold && u.held !== 'scarf' ? 0.75 : 1) * dt)
    u.thinkIn -= dt
    if (u.thinkIn <= 0 && u.side === 'ally') {
      u.plan = decide(f, u, objectives)
      u.thinkIn = 0.8 + rand(f) * 0.4
      push(f, { kind: 'plan', who: u.key, plan: u.plan.kind, to: u.plan.to })
    } else if (u.thinkIn <= 0) u.thinkIn = 1
    if (u.side !== 'ally' || u.stun > 0 || u.casting !== null) {
      u.vel = { x: 0, y: 0 }
      continue
    }
    const p = u.plan
    // A kin that finds itself in flames or charged water thinks about nothing else: out, at the next tick.
    if (p.kind !== 'move' && standingHot(f, u.pos)) u.thinkIn = Math.min(u.thinkIn, 0)
    if (p.kind === 'work' && p.to && (p.who === 'dash' || p.who === 'sent')) {
      // The child's own idea: it goes there by a safe way round, and waits for a clear spot rather than giving up.
      const reach = t.reach * 0.8,
        there = dist(u.pos, p.to) <= reach && !dangerAt(f, u.pos)
      // A step inside its reach, so that it is close enough when it gets there.
      const spot = there ? u.pos : workSpot(f, u, p.to, reach - 4)
      const step = there || !spot ? null : around(f, u.pos, spot)
      if (step) moveUnit(f, u, step, dt, 1)
      else if (!there) {
        u.vel = { x: 0, y: 0 }
        // Sent, and the way has closed: it does not stand and wait, it looks for what it can do from here.
        if (p.who === 'sent') u.thinkIn = Math.min(u.thinkIn, 0.4)
      } else {
        u.vel = { x: 0, y: 0 }
        startWork(f, u)
      }
    } else if (p.kind === 'work' && p.to && p.move !== undefined && dangerAt(f, standSpot(u, p.to, t.reach * 0.8))) {
      // The place it meant to work from has turned dangerous: give the job up and look again.
      u.plan = { kind: 'idle', until: f.time + 0.5 }
      u.thinkIn = Math.min(u.thinkIn, 0.2)
      u.vel = { x: 0, y: 0 }
    } else if (p.kind === 'work' && p.to && p.move !== undefined) {
      const reach = t.reach * 0.8
      if (dist(u.pos, p.to) > reach) moveUnit(f, u, p.to, dt, reach)
      else {
        u.vel = { x: 0, y: 0 }
        if (u.cd[p.move] <= 0 && u.stamina >= SLOT[p.move].cost) startWork(f, u)
      }
    } else if ((p.kind === 'move' || p.kind === 'come' || p.kind === 'guard') && p.to) {
      moveUnit(f, u, p.kind === 'guard' ? (unitOf(f, p.who ?? '')?.pos ?? p.to) : p.to, dt, p.kind === 'guard' ? 24 : 8)
      if (p.kind !== 'guard' && dist(u.pos, p.to) <= 8) {
        u.plan = { kind: 'idle', until: f.time + 1 }
        u.thinkIn = Math.min(u.thinkIn, 0.3)
      }
    } else u.vel = { x: 0, y: 0 }
    // Soft separation from the others.
    for (const o of f.units) {
      if (o === u || o.downed) continue
      const d = dist(u.pos, o.pos),
        min = t.size + traitsFor(o).size
      if (d > 0 && d < min) {
        const v = unitVec(o.pos, u.pos)
        u.pos = { x: u.pos.x + v.x * (min - d) * 0.5, y: u.pos.y + v.y * (min - d) * 0.5 }
      }
    }
    // Nobody stands on a young plant.
    if (f.goal.kind === 'frost')
      for (const s of f.goal.seedlings) {
        const d = dist(u.pos, s.at)
        if (d > 0 && d < 20) u.pos = { x: u.pos.x + ((u.pos.x - s.at.x) / d) * (20 - d), y: u.pos.y + ((u.pos.y - s.at.y) / d) * (20 - d) }
      }
    clampToGrid(f, u)
    // Standing in fire or charged water stings.
    // A kin that was just stung gets a moment to step out before the ground stings it again.
    if (half && f.time - (f.told['sting:' + u.key] ?? -99) >= GROUND_IMMUNITY) {
      const i = cellAt(f.grid, u.pos)
      const hot = i >= 0 && (f.grid.ground[i] === 'fire' || f.grid.charge[i] > 0)
      if (hot) {
        f.told['sting:' + u.key] = f.time
        sting(f, u, f.grid.ground[i] === 'fire' ? 1.5 : 2, 'ground')
      }
    }
  }
  // Rolling rocks hit whoever they pass over, once.
  for (const r of f.rolls)
    for (const u of f.units) {
      if (u.side !== 'ally' || u.downed || r.hit.includes(u.key) || r.by === u.key) continue
      if (dist(u.pos, r.pos) <= 10 + traitsFor(u).size) {
        r.hit.push(u.key)
        sting(f, u, 3, r.by)
      }
    }
  // Wind-ups: the dodge roll comes shortly before the landing, then the move lands.
  for (const w of f.windups) {
    w.left -= dt
    if (!w.rolled && w.left <= Math.min(0.35, w.total * 0.6)) {
      w.rolled = true
      if (w.damage > 0)
        for (const u of f.units) {
          if (u.side !== 'ally' || u.downed || u.key === w.by) continue
          if (dist(u.pos, w.to) > w.radius + traitsFor(u).size) continue
          const ok = rand(f) < dodgeChance(f, u)
          const from = { ...u.pos }
          if (ok) {
            w.dodged.push(u.key)
            u.stamina -= DODGE_COST
            const v = unitVec(w.to, u.pos)
            const away = v.x || v.y ? v : { x: 1, y: 0 }
            u.pos = { x: u.pos.x + away.x * (w.radius + 10), y: u.pos.y + away.y * (w.radius + 10) }
            clampToGrid(f, u)
          }
          push(f, { kind: 'dodge', who: u.key, success: ok, from, to: { ...u.pos } })
        }
    }
  }
  const done = f.windups.filter((w) => w.left <= 0)
  if (done.length) {
    f.windups = f.windups.filter((w) => w.left > 0)
    for (const w of done) land(f, w)
  }
  f.score = def.score(f)
  const down = f.units.filter((u) => u.side === 'ally').every((u) => u.downed)
  if (def.done(f) || down) {
    f.over = !down && def.won(f, f.score) ? 'won' : 'lost'
    push(f, { kind: 'end', result: f.over, score: f.score })
  }
}

/** Advances the moment by `dt` seconds (sliced into fixed ticks), applying commands first. Events go to `f.events`. */
export function step(f: Moment, dt: number, commands: Command[] = []) {
  if (f.over) return
  for (const c of commands) applyCommand(f, c)
  f.acc += clamp(dt, 0, 1)
  while (f.acc >= TICK - 1e-9 && !f.over) {
    f.acc -= TICK
    tick(f)
  }
}

/** Takes the events the view has not seen yet. */
export function drainEvents(f: Moment): FieldEvent[] {
  const e = f.events
  f.events = []
  return e
}
export const isOver = (f: Moment) => f.over !== null

export function result(f: Moment): MomentResult {
  const hp: Partial<Record<Id, number>> = {}
  const fainted: Id[] = []
  for (const u of f.units)
    if (u.side === 'ally') {
      hp[u.key as Id] = Math.round(u.hp)
      if (u.downed) fainted.push(u.key as Id)
    }
  const won = f.over === 'won'
  return {
    won,
    score: f.score,
    time: f.time,
    hp,
    fainted,
    reactions: [...f.found.reactions],
    combos: [...f.found.combos],
    noticing: f.noticing,
    calmed: won && f.goal.kind === 'calm' ? (f.units.find((u) => u.side === 'wild')?.species ?? null) : null,
  }
}

/** Runs a moment to its end for tests and playtests (kin decide for themselves). Returns the result. */
export function quickFinish(f: Moment, maxSeconds = 300): MomentResult {
  while (!f.over && f.time < maxSeconds) step(f, 0.5)
  if (!f.over) {
    f.over = 'lost'
    push(f, { kind: 'end', result: 'lost', score: f.score })
  }
  return result(f)
}

/**
 * Writes a finished moment back onto the game: kin health, the Reactions book, Together moves found, the noticing
 * record, the Kin book, and a little experience for the team. Clears `g.moment`.
 */
export function finishMoment(g: Game, f: Moment): MomentResult {
  const r = result(f)
  const everyone = f.units.filter((u) => u.side === 'ally').every((u) => u.downed)
  for (const m of g.team) {
    const h = r.hp[m.id]
    if (h === undefined) continue
    m.hp = everyone ? maxHp(m) : Math.min(maxHp(m), Math.max(0, h))
  }
  // The game cannot be saved while its lead is at zero health, so a lead that fell hands the lead to a kin still up.
  if ((g.team.find((m) => m.id === g.lead)?.hp ?? 0) <= 0) {
    const up = g.team.find((m) => m.hp > 0)
    if (up) g.lead = up.id
    else if (g.team[0]) g.team[0].hp = 1
  }
  g.reactions = [...new Set([...(g.reactions ?? []), ...r.reactions])]
  g.together = [...new Set([...(g.together ?? []), ...r.combos])]
  g.noticing = { right: { ...r.noticing.right }, ...(r.noticing.last ? { last: r.noticing.last } : {}) }
  if (r.calmed) g.calmed = [...new Set([...(g.calmed ?? []), r.calmed])]
  if (r.won) fieldXp(g)
  delete g.moment
  return r
}

export { species }
export type { ItemId, Effect }
