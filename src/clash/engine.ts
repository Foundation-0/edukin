/**
 * The rules of a battle in the valley (Edumon v2): a ring on the ground, up to three companions out at once, a
 * step before each move, place boosts, a Together meter and combos. Pure: no DOM, no CSS. The view (view.ts, fx.ts)
 * calls these functions and animates the `events` they return.
 *
 * Reuses game.ts for everything that was already true: base moves and signatures (`baseMoves`, `signature`), the
 * old sky factors (`moveFactor`), the wild one's moves (`foeMove`), rewards (`finish`) and the team break.
 */
import {
  baseMoves,
  finish,
  foeMove,
  heal,
  ids,
  maxHp,
  nameOf,
  shownName,
  signature,
  teamBreak,
  type Game,
  type Id,
  type Mon,
} from '../game'
import { guard } from '../fieldwork'
import { moveFactor } from '../curiosity/conditions'
import type { MoveFactor } from '../curiosity/types'
import { boostFor, elementOf } from './boosts'
import { bestComboFor, comboById } from './combos'
import { ringCentre } from './ring'
import { surroundings } from './surroundings'
import {
  BOOSTED,
  MAX_OUT,
  METER_FULL,
  RING_RADIUS,
  type Action,
  type Boost,
  type ComboDef,
  type FieldState,
  type FxEvent,
  type Outcome,
  type Point,
  type Who,
} from './types'

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const unit = (from: Point, to: Point, fallback: Point = { x: -1, y: 0 }): Point => {
  const d = dist(from, to)
  return d < 1e-6 ? fallback : { x: (to.x - from.x) / d, y: (to.y - from.y) / d }
}
const mon = (g: Game, id: Id): Mon | undefined => g.team.find((m) => m.id === id)
const healthy = (g: Game, id: Id) => (mon(g, id)?.hp ?? 0) > 0
/** The edge of the ring that things keep inside, a little in from the line. */
const INNER = RING_RADIUS - 10
/** Nobody stands closer than this to the wild one, or to each other. */
const FOE_GAP = 40
const MATE_GAP = 36
/** The wild one walks at most this far on its turn. */
const FOE_WALK = 48
/** Plain team-up: the sum of both best moves times this. */
const TEAM_UP = 1.1
/** HP a Bloom gives each companion out. */
const BLOOM_HEAL = 6
/** Damage a Lodestone Pull blocks from the next hit. */
const LODESTONE_SHIELD = 8
const PUSH = 30

// ---------- the ring ----------

/** Where the team stands: the lead in front of the wild one, the others fanned out to each side, facing it. */
function teamSlots(centre: Point, toPlayer: Point): Point[] {
  const side = { x: -toPlayer.y, y: toPlayer.x }
  const anchor = (back: number, across: number): Point => ({
    x: Math.round((centre.x + toPlayer.x * back + side.x * across) * 10) / 10,
    y: Math.round((centre.y + toPlayer.y * back + side.y * across) * 10) / 10,
  })
  return [anchor(50, 0), anchor(24, 86), anchor(24, -86)]
}

function pull(p: Point, centre: Point, radius: number): Point {
  const d = dist(p, centre)
  return d <= radius ? p : { x: centre.x + ((p.x - centre.x) / d) * radius, y: centre.y + ((p.y - centre.y) / d) * radius }
}
function pushAway(p: Point, from: Point, gap: number): Point {
  const d = dist(p, from)
  if (d >= gap) return p
  const u = unit(from, p, { x: 1, y: 0 })
  return { x: from.x + u.x * gap, y: from.y + u.y * gap }
}
/** A spot a companion can stand on: inside the ring, clear of the wild one and of its mates. */
function settle(f: FieldState, who: Who, p: Point): Point {
  let q = pull(p, f.centre, INNER)
  for (let pass = 0; pass < 2; pass++) {
    if (who === 'foe') {
      for (const id of f.out) if (f.at[id]) q = pushAway(q, f.at[id]!, FOE_GAP)
    } else {
      q = pushAway(q, f.foeAt, FOE_GAP)
      for (const id of f.out) if (id !== who && f.at[id]) q = pushAway(q, f.at[id]!, MATE_GAP)
    }
    q = pull(q, f.centre, INNER)
  }
  return { x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10 }
}

/** The wild one's side of the ring is the side away from the player. Call after `encounter` succeeded. */
export function startField(g: Game, foeAt: Point): FieldState {
  const b = g.battle
  if (!b) throw new Error('startField needs a battle')
  const order = [g.team.find((m) => m.id === g.lead), ...g.team.filter((m) => m.id !== g.lead)]
  const out = order
    .filter((m): m is Mon => !!m && m.hp > 0)
    .slice(0, MAX_OUT)
    .map((m) => m.id)
  const p = g.position
  const toPlayer = unit(foeAt, p, { x: 0, y: 1 })
  // The ring sits between the two of you on clear ground; the wild one stays well inside it however far away you
  // stand, and the team fans out in an arc facing it.
  const centre = ringCentre(foeAt, p)
  const slots = teamSlots(centre, toPlayer)
  const at: FieldState['at'] = {}
  out.forEach((id, i) => (at[id] = slots[i]))
  const field: FieldState = {
    centre,
    radius: RING_RADIUS,
    out,
    at,
    foeAt: { ...foeAt },
    meter: 0,
    stepped: false,
    dazed: 0,
    shield: 0,
  }
  b.field = field
  return field
}

// ---------- what each companion can do where it stands ----------

const skyFactorAt = (g: Game, id: Id, move: string, at: Point, altitude: number): MoveFactor | null =>
  g.living ? moveFactor(id, move, Math.floor(g.living.t), g.living.seed, { x: at.x, y: at.y, altitude }) : null

export interface FieldMove {
  name: string
  /** Damage now: base x sky factor x place factor, at least 1. */
  damage: number
  /** Base power before the sky or the place (includes the garden bonus and signature effects). */
  base: number
  hint: string
  sky: MoveFactor | null
  boost: Boost
  /** Sky factor x place factor, clamped to [0.5, 2]. */
  total: number
}

/** The companion's known moves if it stood at `point`: the live preview while it walks, and what a step would give. */
export function fieldMovesAt(g: Game, id: Id, point: Point): FieldMove[] {
  const m = mon(g, id)
  if (!m) return []
  const s = surroundings(g, point)
  return baseMoves(m, g.battle, g).map((mv) => {
    const sky = skyFactorAt(g, id, mv.name, point, s.altitude)
    const boost = boostFor(id, mv.name, s)
    const total = clamp((sky?.factor ?? 1) * boost.factor, 0.5, 2)
    return { name: mv.name, damage: Math.max(1, Math.round(mv.damage * total)), base: mv.damage, hint: mv.hint, sky, boost, total }
  })
}

/** The companion's known moves at its ring spot (the player's spot when no ring is up). */
export function fieldMoves(g: Game, id: Id): FieldMove[] {
  return fieldMovesAt(g, id, g.battle?.field?.at[id] ?? g.position)
}

const midpoint = (ps: Point[]): Point => ({
  x: ps.reduce((a, p) => a + p.x, 0) / ps.length,
  y: ps.reduce((a, p) => a + p.y, 0) / ps.length,
})
const spotOf = (g: Game, f: FieldState, id: Id): Point => f.at[id] ?? g.position

export interface TogetherOption {
  actors: Id[]
  combo: ComboDef | null
  ready: boolean
  hint: string | null
}

/**
 * What the Together picker lists, in the order a child should see it: combos that are ready and found, then ready
 * ones not found yet (shown as "?"), then combos that need something this place lacks (with the hint), and last one
 * plain "Team up" entry: the pair that hits hardest. Pairs and the triple that make no combo are not listed one by one.
 */
export function togetherOptions(g: Game): TogetherOption[] {
  const f = g.battle?.field
  if (!f) return []
  const live = f.out.filter((id) => healthy(g, id))
  const groups: Id[][] = []
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) groups.push([live[i], live[j]])
  if (live.length === 3) groups.push([...live])
  const all = groups.map((actors): TogetherOption => {
    const s = surroundings(g, midpoint(actors.map((id) => spotOf(g, f, id))))
    const best = bestComboFor(actors.map(elementOf), s)
    if (!best) return { actors, combo: null, ready: false, hint: null }
    return { actors, combo: best.combo, ready: best.ready, hint: best.ready ? null : best.combo.needs(s) }
  })
  const found = (o: TogetherOption) => !!o.combo && !!g.together?.includes(o.combo.id)
  const rank = (o: TogetherOption) => (!o.combo ? 3 : o.ready ? (found(o) ? 0 : 1) : 2)
  const combos = all.filter((o) => o.combo).sort((a, b) => rank(a) - rank(b))
  // The plain team-up: the pair (never the triple) whose best moves add up to the most, among those that make no combo here.
  const power = (o: TogetherOption) => o.actors.reduce((t, id) => t + Math.max(...fieldMoves(g, id).map((m) => m.damage)), 0)
  const pairs = all.filter((o) => o.actors.length === 2 && !o.ready)
  const best = pairs.reduce<TogetherOption | null>((top, o) => (!top || power(o) > power(top) ? o : top), null)
  return best ? [...combos, { actors: best.actors, combo: null, ready: false, hint: null }] : combos
}

// ---------- acting ----------

const fail = (log: string): Outcome => ({ log, events: [] })

/** The wild one wins nothing: the team rests. */
function rested(g: Game, events: FxEvent[]): Outcome {
  const log = teamBreak(g)
  events.push({ kind: 'end', result: 'rested' })
  return { log, events }
}
function won(g: Game, events: FxEvent[], message: string): Outcome {
  events.push({ kind: 'faint', who: 'foe' }, { kind: 'end', result: 'won' })
  return { log: finish(g, message + ' Victory over ' + nameOf(g.battle!.foe) + '!'), events }
}

function nearestOut(g: Game, f: FieldState): Id | null {
  let best: Id | null = null,
    d = Infinity
  for (const id of f.out) {
    if (!healthy(g, id)) continue
    const k = dist(spotOf(g, f, id), f.foeAt)
    if (k < d) {
      d = k
      best = id
    }
  }
  return best
}

/** Anyone healthy who is not out yet steps in, on the player's side, until the ring is full. */
function refill(g: Game, f: FieldState): Mon[] {
  const joined: Mon[] = []
  const toPlayer = unit(f.foeAt, g.position, { x: 0, y: 1 })
  for (const m of g.team) {
    if (f.out.length >= MAX_OUT) break
    if (m.hp <= 0 || f.out.includes(m.id)) continue
    f.out.push(m.id)
    const slot = teamSlots(f.centre, toPlayer).find((q) => f.out.every((id) => id === m.id || !f.at[id] || dist(f.at[id]!, q) >= MATE_GAP))
    f.at[m.id] = settle(f, m.id, slot ?? { x: f.centre.x + toPlayer.x * 40, y: f.centre.y + toPlayer.y * 40 })
    joined.push(m)
  }
  return joined
}
/** The lead must be a healthy companion (a save is not valid otherwise). Prefer one in the ring. */
function fixLead(g: Game, f: FieldState) {
  if (healthy(g, g.lead)) return
  const next = f.out.find((id) => healthy(g, id)) ?? g.team.find((m) => m.hp > 0)?.id
  if (next) g.lead = next
}

/** The wild one's turn. Returns its log line, or the final outcome when the team falls. */
function foeTurn(g: Game, events: FxEvent[], opts: { dodged?: boolean; held?: boolean }): { log: string; over?: Outcome } {
  const b = g.battle!
  const f = b.field!
  const foe = b.foe
  const foeName = nameOf(foe)
  const end = (log: string) => {
    b.turn++
    f.stepped = false
    b.log = log
    return { log }
  }
  if (f.dazed > 0) {
    f.dazed--
    return end(foeName + ' is dazzled and misses its turn.')
  }
  const plan = foeMove(g)!
  let lead = ''
  // It may walk to the spot that suits this move best (not when it was just knocked back).
  if (!opts.held) {
    const here = boostFor(foe.id, plan.name, surroundings(g, f.foeAt))
    let best = { at: f.foeAt, boost: here }
    for (const reach of [FOE_WALK / 2, FOE_WALK])
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        const cand = settle(f, 'foe', { x: f.foeAt.x + Math.cos(a) * reach, y: f.foeAt.y + Math.sin(a) * reach })
        if (dist(cand, f.foeAt) > FOE_WALK + 1) continue
        if (f.out.some((id) => dist(spotOf(g, f, id), cand) < FOE_GAP)) continue
        const boost = boostFor(foe.id, plan.name, surroundings(g, cand))
        if (boost.factor > best.boost.factor + 0.05) best = { at: cand, boost }
      }
    if (best.at !== f.foeAt) {
      events.push({ kind: 'walk', who: 'foe', from: f.foeAt, to: best.at })
      f.foeAt = best.at
      lead = foeName + ' stepped over, and ' + plan.name + ' is stronger there. ' + best.boost.why + ' '
    }
  }
  const targetId = nearestOut(g, f)
  if (!targetId) return { log: '', over: rested(g, events) }
  const target = mon(g, targetId)!
  const s = surroundings(g, f.foeAt)
  const boost = boostFor(foe.id, plan.name, s)
  const sky = skyFactorAt(g, foe.id, plan.name, f.foeAt, s.altitude)
  const total = clamp((sky?.factor ?? 1) * boost.factor, 0.5, 2)
  const damage = Math.max(1, Math.round(plan.base * total))
  const from = f.foeAt,
    to = spotOf(g, f, targetId)
  events.push({
    kind: 'move',
    by: 'foe',
    name: plan.name,
    element: elementOf(foe.id),
    from,
    to,
    source: boost.source,
    sourceKind: boost.sourceKind,
    boosted: boost.factor >= BOOSTED,
    damage,
  })
  const blocked = opts.dodged ? damage : Math.min(f.shield, damage)
  if (!opts.dodged) f.shield = 0
  const dealt = Math.min(target.hp, damage - blocked)
  target.hp -= dealt
  events.push({ kind: 'hit', target: targetId, amount: dealt, blocked, missed: !!opts.dodged })
  let log = lead + foeName + ' used ' + plan.name + ' on ' + shownName(target, g) + '.'
  if (boost.factor >= BOOSTED) log += ' ' + boost.why
  log += opts.dodged ? ' Dodged the big hit!' : dealt ? ' Took ' + dealt + ' damage.' : ' Hit blocked!'
  if (target.hp > 0) return end(log)

  events.push({ kind: 'faint', who: targetId })
  f.out = f.out.filter((id) => id !== targetId)
  delete f.at[targetId]
  if (!g.team.some((m) => m.hp > 0)) return { log, over: rested(g, events) }
  const joined = refill(g, f)
  fixLead(g, f)
  log += ' ' + shownName(target, g) + ' needs rest.'
  if (joined.length) log += ' Go, ' + joined.map((j) => shownName(j, g)).join(' and ') + '!'
  for (const m of joined) events.push({ kind: 'walk', who: m.id, from: f.centre, to: f.at[m.id]! })
  return end(log)
}

function addParticipant(g: Game, id: Id) {
  const party = g.battle!.participants
  if (!party.includes(id)) party.push(id)
}

function doStep(g: Game, f: FieldState, actor: Id, to: Point): Outcome {
  const m = mon(g, actor)
  if (!m || !f.out.includes(actor) || m.hp <= 0) return fail('Choose a companion that is in the ring.')
  if (f.stepped) return fail('Already stepped this turn. Now choose a move.')
  if (!Number.isFinite(to?.x) || !Number.isFinite(to?.y)) return fail('Choose a spot in the ring.')
  const from = spotOf(g, f, actor)
  const spot = settle(f, actor, to)
  f.at[actor] = spot
  f.stepped = true
  let log = shownName(m, g) + ' stepped over.'
  const lit = fieldMoves(g, actor).find((mv) => mv.boost.factor >= BOOSTED)
  if (lit) log += ' ' + lit.name + ' lights up: ' + lit.boost.label + '.'
  g.battle!.log = log
  return { log, events: [{ kind: 'walk', who: actor, from, to: spot }] }
}

function doMove(g: Game, f: FieldState, actor: Id, index: number): Outcome {
  const b = g.battle!
  const m = mon(g, actor)
  if (!m || !f.out.includes(actor) || m.hp <= 0) return fail('Choose a companion that is in the ring.')
  const list = fieldMoves(g, actor)
  const mv = list[index]
  if (!mv) return fail('Choose a move that ' + shownName(m, g) + ' knows.')
  addParticipant(g, actor)
  const events: FxEvent[] = []
  const damage = Math.min(mv.damage, b.foe.hp)
  const boosted = mv.boost.factor >= BOOSTED
  events.push({
    kind: 'move',
    by: actor,
    name: mv.name,
    element: mv.boost.element,
    from: spotOf(g, f, actor),
    to: f.foeAt,
    source: mv.boost.source,
    sourceKind: mv.boost.sourceKind,
    boosted,
    damage,
  })
  b.foe.hp -= damage
  events.push({ kind: 'hit', target: 'foe', amount: damage, blocked: 0 })
  let log = shownName(m, g) + ' used ' + mv.name + ' for ' + damage + '.'
  if (boosted) {
    log += ' ' + mv.boost.why
    if (f.meter < METER_FULL) {
      f.meter++
      log += f.meter >= METER_FULL ? ' Together is ready!' : ''
    }
  }
  // Signature effects of the fourth move, and the guard of the third, as in the old battle.
  let dodged = false
  if (index === 3) {
    const effect = signature(m.id, b)
    if (effect.self) {
      const amount = heal(m, effect.self)
      if (amount) events.push({ kind: 'heal', who: m.id, amount })
    }
    if (effect.allies) {
      for (const ally of g.team) {
        if (ally === m) continue
        const amount = heal(ally, effect.allies)
        if (amount && f.out.includes(ally.id)) events.push({ kind: 'heal', who: ally.id, amount })
      }
    }
    dodged = !!effect.dodge
  }
  if (index === 2) f.shield += guard(g)
  if (b.foe.hp <= 0) return won(g, events, log)
  const turn = foeTurn(g, events, { dodged })
  if (turn.over) return turn.over
  return { log: log + ' ' + turn.log, events }
}

function doTogether(g: Game, f: FieldState, actors: Id[]): Outcome {
  const b = g.battle!
  if (
    !Array.isArray(actors) ||
    actors.length < 2 ||
    actors.length > MAX_OUT ||
    new Set(actors).size !== actors.length ||
    !actors.every((id) => f.out.includes(id) && healthy(g, id))
  )
    return fail('Choose two or three companions that are in the ring.')
  if (f.meter < METER_FULL) return fail('The Together meter is not full yet. Use moves that the place boosts.')
  const events: FxEvent[] = []
  const spots = actors.map((id) => spotOf(g, f, id))
  const s = surroundings(g, midpoint(spots))
  const best = bestComboFor(actors.map(elementOf), s)
  const combo = best?.ready ? best.combo : null
  const sum = actors.reduce((total, id) => total + Math.max(...fieldMoves(g, id).map((mv) => mv.damage)), 0)
  const damage = Math.min(b.foe.hp, Math.max(1, Math.round(sum * (combo ? combo.power : TEAM_UP))))
  for (const id of actors) addParticipant(g, id)
  const names = actors.map((id) => shownName(mon(g, id)!, g))
  const joined = names.length === 2 ? names.join(' and ') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1)
  b.foe.hp -= damage
  f.meter = 0
  let found = false
  let log: string
  if (combo) {
    found = !(g.together ?? []).includes(combo.id)
    if (found) (g.together ??= []).push(combo.id)
    log = joined + ' made ' + combo.name + ' for ' + damage + '! ' + combo.why
    if (found) log += ' You found a new together move!'
  } else {
    log = joined + ' teamed up for ' + damage + '.'
    if (best) log += ' ' + best.combo.needs(s)
  }
  events.push({ kind: 'combo', id: combo?.id ?? 'team-up', actors: [...actors], from: spots, to: f.foeAt, damage, found })
  events.push({ kind: 'hit', target: 'foe', amount: damage, blocked: 0 })
  let held = false
  if (combo) {
    switch (combo.effect) {
      case 'dazzle':
        f.dazed = Math.max(f.dazed, 1)
        events.push({ kind: 'dazzle', who: 'foe' })
        log += ' ' + nameOf(b.foe) + ' is dazzled!'
        break
      case 'shield':
        f.shield += LODESTONE_SHIELD
        log += ' The next hit is blocked.'
        break
      case 'heal':
        for (const id of f.out) {
          const amount = heal(mon(g, id)!, BLOOM_HEAL)
          if (amount) events.push({ kind: 'heal', who: id, amount })
        }
        log += ' The team feels better.'
        break
      case 'push': {
        const away = unit(midpoint(spots), f.foeAt)
        const to = settle(f, 'foe', { x: f.foeAt.x + away.x * PUSH, y: f.foeAt.y + away.y * PUSH })
        if (dist(to, f.foeAt) > 1) {
          events.push({ kind: 'walk', who: 'foe', from: f.foeAt, to })
          f.foeAt = to
        }
        held = true
        log += ' ' + nameOf(b.foe) + ' is pushed back.'
        break
      }
      default:
        break
    }
  }
  if (b.foe.hp <= 0) return won(g, events, log)
  const turn = foeTurn(g, events, { held })
  if (turn.over) return turn.over
  return { log: log + ' ' + turn.log, events }
}

/** One thing the player does in a battle on the ground. Returns what happened, for the view to play. */
export function act(g: Game, action: Action): Outcome {
  const b = g.battle
  const f = b?.field
  if (!b || !f) return fail('There is no ring on the ground yet.')
  let out: Outcome
  switch (action.kind) {
    case 'step':
      out = doStep(g, f, action.actor, action.to)
      break
    case 'move':
      out = doMove(g, f, action.actor, action.index)
      break
    case 'together':
      out = doTogether(g, f, action.actors)
      break
    default:
      return fail('Choose something to do.')
  }
  const found = out.events.find((e) => e.kind === 'combo' && e.found)
  if (found && found.kind === 'combo') out.discovered = comboById(found.id)
  return out
}

// ---------- saves ----------

const isPoint = (p: unknown): p is Point =>
  typeof p === 'object' &&
  p !== null &&
  Number.isFinite((p as Point).x) &&
  Number.isFinite((p as Point).y) &&
  Math.abs((p as Point).x) < 1e5 &&
  Math.abs((p as Point).y) < 1e5
const whole = (n: unknown, lo: number, hi: number): n is number => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi

/**
 * Rebuilds the ring from a save, strictly: anything damaged gives undefined and the view starts a fresh ring.
 * Companions out must be on the team and healthy, every spot inside the ring.
 */
export function restoreField(raw: unknown, g: Game): FieldState | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const r = raw as Record<string, unknown>
  if (!isPoint(r.centre) || !isPoint(r.foeAt) || r.radius !== RING_RADIUS) return undefined
  if (!Array.isArray(r.out) || r.out.length < 1 || r.out.length > MAX_OUT) return undefined
  const out: Id[] = []
  for (const id of r.out) {
    if (!ids.includes(id as Id) || out.includes(id as Id)) return undefined
    const m = g.team.find((x) => x.id === id)
    if (!m || m.hp <= 0 || m.hp > maxHp(m)) return undefined
    out.push(id as Id)
  }
  if (typeof r.at !== 'object' || r.at === null) return undefined
  const at: FieldState['at'] = {}
  const inside = (p: Point) => dist(p, r.centre as Point) <= RING_RADIUS + 1
  for (const id of out) {
    const p = (r.at as Record<string, unknown>)[id]
    if (!isPoint(p) || !inside(p)) return undefined
    at[id] = { x: p.x, y: p.y }
  }
  if (!inside(r.foeAt)) return undefined
  if (!whole(r.meter, 0, METER_FULL) || typeof r.stepped !== 'boolean' || !whole(r.dazed, 0, 3) || !whole(r.shield, 0, 99))
    return undefined
  return {
    centre: { x: r.centre.x, y: r.centre.y },
    radius: RING_RADIUS,
    out,
    at,
    foeAt: { x: r.foeAt.x, y: r.foeAt.y },
    meter: r.meter,
    stepped: r.stepped,
    dazed: r.dazed,
    shield: r.shield,
  }
}

