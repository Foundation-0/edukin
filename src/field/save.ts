/**
 * Strict restore of everything the field rules keep on a game: the running moment, the Reactions book, the noticing
 * record, the party setup and the Kin book. Anything unknown or damaged is dropped; a damaged moment never costs the
 * save. Old saves lack all of these and load unchanged.
 */
import { ids, maxHp, type Game, type Id } from '../game'
import { guestMon } from './sim'
import { REACTIONS, SIZE } from './surfaces'
import {
  AIRS, GROUNDS, ITEMS, SOILS, TEMPERS, COLS, ROWS, MAX_OUT,
  type Area, type Goal, type Moment, type Need, type Noticing, type Party, type Point, type Seedling, type Unit,
} from './types'
import { HIVES, KINDS, SITE, type Brewing, type EventKind, type ValleyState } from './places'
import { restoreTraces } from './traces'

const num = (x: unknown, lo = -1e6, hi = 1e6): x is number => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi
const isPoint = (p: unknown): p is Point => typeof p === 'object' && p !== null && num((p as Point).x, -1e5, 1e5) && num((p as Point).y, -1e5, 1e5)
const pt = (p: Point): Point => ({ x: p.x, y: p.y })
const NEEDS: Need[] = ['hot', 'coldwet', 'fog', 'mud', 'fright']

/** The Reactions book: known reaction ids, once each, in order. */
export function restoreReactions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const id of raw) if (typeof id === 'string' && id in REACTIONS && !out.includes(id)) out.push(id)
  return out
}

/** The Kin book: species ids of wild kin that were calmed. */
export function restoreCalmed(raw: unknown): Id[] {
  if (!Array.isArray(raw)) return []
  const out: Id[] = []
  for (const id of raw) if (ids.includes(id as Id) && !out.includes(id as Id)) out.push(id as Id)
  return out
}

/** What the moment guide has taught: known lesson ids, once each, in lesson order. */
export const TAUGHT_IDS = ['first', 'pick', 'come', 'bold', 'focus'] as const
export function restoreTaught(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return TAUGHT_IDS.filter((id) => raw.includes(id))
}

export function restoreNoticing(raw: unknown): Noticing {
  const out: Noticing = { right: {} }
  if (typeof raw !== 'object' || raw === null) return out
  const r = raw as Record<string, unknown>
  if (typeof r.right === 'object' && r.right !== null && !Array.isArray(r.right))
    for (const [k, v] of Object.entries(r.right)) if (k.length <= 40 && Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 999) out.right[k] = v as number
  if (typeof r.last === 'string' && r.last.length <= 40) out.last = r.last
  return out
}

/** Team setup: who comes out (on the team, once each, at most three), tempers and held things. */
export function restoreParty(raw: unknown, g: Pick<Game, 'team'>): Party | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const r = raw as Record<string, unknown>
  const owned = new Set(g.team.map((m) => m.id))
  const out: Id[] = []
  if (Array.isArray(r.out)) for (const id of r.out) if (ids.includes(id as Id) && owned.has(id as Id) && !out.includes(id as Id) && out.length < 3) out.push(id as Id)
  const p: Party = { out, temper: {}, held: {} }
  const t = r.temper,
    h = r.held
  if (typeof t === 'object' && t !== null)
    for (const id of ids) {
      const v = (t as Record<string, unknown>)[id]
      if (owned.has(id) && TEMPERS.includes(v as never)) p.temper[id] = v as never
    }
  if (typeof h === 'object' && h !== null)
    for (const id of ids) {
      const v = (h as Record<string, unknown>)[id]
      if (owned.has(id) && ITEMS.includes(v as never)) p.held[id] = v as never
    }
  return p
}

function restoreArea(a: unknown): Area | undefined {
  if (typeof a !== 'object' || a === null) return undefined
  const r = a as Record<string, unknown>
  if (typeof r.name !== 'string' || r.name.length > 40 || !isPoint(r.at) || !num(r.r, 1, 500) || !num(r.fuel, 0, SIZE)) return undefined
  const hits = Array.isArray(r.hits) ? r.hits.filter((i, k, arr) => Number.isInteger(i) && i >= 0 && i < SIZE && arr.indexOf(i) === k) : []
  return { name: r.name, at: pt(r.at), r: r.r as number, fuel: r.fuel as number, hits: hits as number[] }
}

function restoreGoal(raw: unknown): Goal | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const r = raw as Record<string, unknown>
  if (!num(r.limit, 1, 3600)) return undefined
  const limit = r.limit as number
  if (r.kind === 'calm') {
    if (!NEEDS.includes(r.need as Need) || !num(r.calm, 0, 100) || r.wild !== 'wild' || !Number.isInteger(r.met) || (r.met as number) < 0 || (r.met as number) > 99) return undefined
    return { kind: 'calm', need: r.need as Need, calm: r.calm as number, wild: 'wild', met: r.met as number, limit }
  }
  if (r.kind === 'fire' || r.kind === 'flood') {
    if (!Array.isArray(r.areas) || r.areas.length < 1 || r.areas.length > 4) return undefined
    const areas = r.areas.map(restoreArea)
    if (areas.some((a) => !a)) return undefined
    if (r.kind === 'fire') return { kind: 'fire', areas: areas as Area[], limit, ...(num(r.out, 0, 1e4) ? { out: r.out as number } : {}) }
    if (!num(r.rise, -1e4, 1e4)) return undefined
    return { kind: 'flood', areas: areas as Area[], rise: r.rise as number, limit }
  }
  if (r.kind === 'frost') {
    if (!Array.isArray(r.seedlings) || r.seedlings.length < 1 || r.seedlings.length > 12) return undefined
    const out: Seedling[] = []
    for (const s of r.seedlings as Record<string, unknown>[]) {
      if (typeof s !== 'object' || s === null || !isPoint(s.at) || !num(s.temp, -80, 80) || !num(s.cover, 0, 1e4) || !num(s.spray, 0, 1e4) || !num(s.hurt, 0, 1e4) || typeof s.lost !== 'boolean' || typeof s.rock !== 'boolean') return undefined
      out.push({ at: pt(s.at), temp: s.temp as number, cover: s.cover as number, spray: s.spray as number, hurt: s.hurt as number, lost: s.lost, rock: s.rock, ...(s.wait === true ? { wait: true } : {}) })
    }
    return { kind: 'frost', seedlings: out, limit }
  }
  return undefined
}

function restoreUnit(raw: unknown, g: Pick<Game, 'team'>, guest?: Id): Unit | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const u = raw as Record<string, unknown>
  if (!ids.includes(u.species as Id) || (u.side !== 'ally' && u.side !== 'wild')) return undefined
  if (u.side === 'ally') {
    // The wild helper of the place is not on the team: it is checked against a fresh young kin of its kind.
    const m = g.team.find((x) => x.id === u.species) ?? (guest && u.species === guest ? guestMon(guest) : undefined)
    if (!m || u.key !== u.species) return undefined
    if (!num(u.hp, 0, maxHp(m)) || u.maxHp !== maxHp(m)) return undefined
  } else if (u.key !== 'wild') return undefined
  if (!isPoint(u.pos) || !num(u.level, 1, 999) || !Number.isInteger(u.moves) || (u.moves as number) < 1 || (u.moves as number) > 4) return undefined
  if (!num(u.stamina, 0, 1000) || !num(u.maxStamina, 1, 1000) || (u.stamina as number) > (u.maxStamina as number)) return undefined
  if (!Array.isArray(u.cd) || u.cd.length !== 4 || !u.cd.every((c) => num(c, 0, 600))) return undefined
  if (!TEMPERS.includes(u.temper as never) || (u.held !== null && !ITEMS.includes(u.held as never))) return undefined
  if (!num(u.shield, 0, 999) || !num(u.stun, 0, 600) || typeof u.downed !== 'boolean' || typeof u.evolved !== 'boolean' || !num(u.hp, 0, 1e6)) return undefined
  // A wild kin is always at 1 of 1, up and holding nothing; for a kin of the team, down means zero health and back.
  const wild = u.side === 'wild'
  const hp = wild ? 1 : (u.hp as number)
  const downed = wild ? false : hp <= 0
  return {
    key: u.key as string, side: u.side, species: u.species as Id, level: u.level as number, evolved: u.evolved, moves: u.moves as number,
    pos: pt(u.pos), vel: { x: 0, y: 0 }, hp, maxHp: wild ? 1 : (u.maxHp as number), stamina: u.stamina as number, maxStamina: u.maxStamina as number,
    plan: { kind: 'idle', until: 0 }, thinkIn: 0.1, cd: [...(u.cd as number[])], temper: u.temper as never, held: (wild ? null : (u.held ?? null)) as never,
    casting: null, shield: u.shield as number, stun: u.stun as number, downed,
  }
}

/**
 * Rebuilds a moment from a save, strictly. Wind-ups, rolling rocks, events and any open puzzle are dropped (the
 * moment resumes at a calm instant). Returns undefined if anything essential is damaged.
 */
export function restoreMoment(raw: unknown, g: Game): Moment | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const r = raw as Record<string, unknown>
  if (r.v !== 1 || !num(r.time, 0, 1e5) || !num(r.rng, 0, 4294967295) || !Number.isInteger(r.rng) || !num(r.t0, 0, 1e9) || !num(r.seed, -1e9, 1e9)) return undefined
  if (!isPoint(r.centre) || !isPoint(r.player) || r.over !== null) return undefined
  const goal = restoreGoal(r.goal)
  if (!goal) return undefined
  const sky = r.sky as Record<string, unknown>
  if (typeof sky !== 'object' || sky === null) return undefined
  for (const k of ['sunElevation', 'sunAzimuth', 'cover', 'rain', 'windSpeed', 'windFrom', 'air', 'dewGap', 'moonLit', 'moonAzimuth']) if (!num(sky[k], -1e4, 1e4)) return undefined
  for (const k of ['sunny', 'thunder', 'fog', 'night', 'moonUp']) if (typeof sky[k] !== 'boolean') return undefined
  if (!Array.isArray(r.units) || r.units.length < 1 || r.units.length > 4) return undefined
  const guest = ids.includes(r.guest as Id) && !g.team.some((m) => m.id === r.guest) ? (r.guest as Id) : undefined
  const units = r.units.map((u) => restoreUnit(u, g, guest))
  if (units.some((u) => !u)) return undefined
  // No more than three of the team come out; extra allies in a damaged record are dropped.
  let seen = 0
  const us = (units as Unit[]).filter((u) => u.side !== 'ally' || ++seen <= MAX_OUT)
  if (new Set(us.map((u) => u.key)).size !== us.length || !us.some((u) => u.side === 'ally')) return undefined
  if ((goal.kind === 'calm') !== us.some((u) => u.side === 'wild')) return undefined
  const gr = r.grid as Record<string, unknown>
  if (typeof gr !== 'object' || gr === null || !isPoint(gr.origin)) return undefined
  const arr = (k: string, test: (v: unknown) => boolean) => Array.isArray(gr[k]) && (gr[k] as unknown[]).length === SIZE && (gr[k] as unknown[]).every(test)
  const nn = (v: unknown) => num(v, 0, 1e4)
  const unit = (v: unknown) => num(v, -1, 1)
  if (
    !arr('ground', (v) => GROUNDS.includes(v as never)) || !arr('timer', (v) => num(v, -1e4, 1e4)) || !arr('charge', nn) ||
    !arr('air', (v) => AIRS.includes(v as never)) || !arr('airT', (v) => num(v, -1e4, 1e4)) || !arr('soil', (v) => SOILS.includes(v as never)) ||
    !arr('downX', unit) || !arr('downY', unit) || !arr('slope', nn)
  )
    return undefined
  void COLS
  void ROWS
  const p = r.picked
  const picked = Array.isArray(p) ? (p.filter((id, i, a) => ids.includes(id as Id) && a.indexOf(id) === i && us.some((u) => u.key === id)) as Id[]) : []
  const rec = (x: unknown): Record<string, number> => {
    const o: Record<string, number> = {}
    if (typeof x === 'object' && x !== null) for (const [k, v] of Object.entries(x)) if (num(v)) o[k] = v
    return o
  }
  void rec
  const book = (x: unknown) => restoreReactions(x)
  const kn = r.known as Record<string, unknown>
  const fd = r.found as Record<string, unknown>
  return {
    v: 1,
    goal,
    player: pt(r.player),
    time: r.time as number,
    acc: 0,
    rng: r.rng as number,
    t0: r.t0 as number,
    seed: r.seed as number,
    centre: pt(r.centre),
    sky: { ...(sky as unknown as Moment['sky']) },
    units: us,
    ...(guest && us.some((u) => u.key === guest) ? { guest } : {}),
    grid: {
      origin: pt(gr.origin),
      ground: [...(gr.ground as never[])], timer: [...(gr.timer as number[])], charge: [...(gr.charge as number[])],
      air: [...(gr.air as never[])], airT: [...(gr.airT as number[])], soil: [...(gr.soil as never[])],
      downX: [...(gr.downX as number[])], downY: [...(gr.downY as number[])], slope: [...(gr.slope as number[])],
    },
    windups: [], marks: [], rolls: [],
    picked,
    focus: null,
    nextId: Number.isInteger(r.nextId) && (r.nextId as number) > 0 && (r.nextId as number) < 1e9 ? (r.nextId as number) : 1,
    known: { reactions: book(kn?.reactions), combos: Array.isArray(kn?.combos) ? (kn.combos as unknown[]).filter((c): c is string => typeof c === 'string' && c.length < 30) : [] },
    found: { reactions: book(fd?.reactions), combos: Array.isArray(fd?.combos) ? (fd.combos as unknown[]).filter((c): c is string => typeof c === 'string' && c.length < 30) : [] },
    noticing: restoreNoticing(r.noticing),
    puzzle: null,
    noticeWait: num(r.noticeWait, 0, 60) ? (r.noticeWait as number) : 0,
    told: {},
    events: [],
    over: null,
    score: num(r.score, 0, 1) ? (r.score as number) : 0,
  }
}

/**
 * What the valley remembers of its events: the game day of the last one and the one that is brewing. Anything damaged
 * is dropped (no record, so the valley starts afresh); a brewing event must be one of the valley's own, at its place,
 * with a sane time window.
 */
export function restoreValley(raw: unknown): ValleyState | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  if (!Number.isInteger(r.day) || !num(r.day, -1, 1e7)) return undefined
  const last = r.last as Record<string, unknown> | undefined
  const traces = restoreTraces(r.traces)
  const base = {
    day: r.day as number,
    ...(last && typeof last === 'object' && KINDS.includes(last.kind as EventKind) && num(last.t, 0, 1e9) ? { last: { kind: last.kind as EventKind, t: last.t as number } } : {}),
    ...(traces.length ? { traces } : {}),
  }
  if (r.brewing === null) return { ...base, brewing: null }
  const b = r.brewing as Record<string, unknown>
  if (typeof b !== 'object' || b === null || Array.isArray(b)) return { ...base, brewing: null }
  if (!KINDS.includes(b.kind as EventKind) || !isPoint(b.at) || typeof b.line !== 'string' || b.line.length > 120) return { ...base, brewing: null }
  if (!num(b.from, 0, 1e9) || !num(b.until, 0, 1e9) || (b.until as number) <= (b.from as number) || (b.until as number) - (b.from as number) > 1440) return { ...base, brewing: null }
  const kind = b.kind as EventKind,
    at = b.at as Point
  // Fixed places are where they are; the fire's centre lies within a fire's reach of the beehives.
  const home = kind === 'fire' ? HIVES : SITE[kind]
  if (Math.hypot(at.x - home.x, at.y - home.y) > (kind === 'fire' ? 101 : 160)) return { ...base, brewing: null }
  const brewing: Brewing = { kind, at: pt(at), line: b.line, from: b.from as number, until: b.until as number }
  return { ...base, brewing }
}
