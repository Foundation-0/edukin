/**
 * Noticing: the learning heart. Near something worth noticing in the land the player can open a small puzzle. Every
 * question and every answer comes from the real feature, the real weather and the team out: reactions are found by
 * actually running the move on a copy of the moment, winds are read from the sky, heights and water from the valley.
 * A wrong answer costs only a few seconds and shows the true reason. A right answer sends a kin to use the feature.
 */
import { boostFor } from '../clash/boosts'
import { goalDef } from './goals'
import { species, type Id } from '../game'
import { moveEffect, moveName, SLOT } from './moves'
import { ARROWS, applyEffect, arrowOf, cellAt, cellCentre, cellsWithin, dist, REACTIONS, surr, windArrow } from './surfaces'
import { rankFor, TEACH } from './teach'
import type { Feature, FeatureKind, Moment, Point, Puzzle, PuzzleKind, PuzzleStep, SourceKind, Unit } from './types'

const WAIT_AFTER_WRONG = 3
export const REACH_TO_NOTICE = 50

const LABEL: Record<FeatureKind, string> = {
  puddle: 'puddle',
  river: 'river water',
  leaves: 'pile of dry leaves',
  sunRock: 'sun-warmed rock',
  iron: 'iron',
  fog: 'fog',
  slope: 'slope',
  frost: 'frost',
  plants: 'plants',
}

/** What is worth noticing within reach of a point, from the real land, the surfaces and the weather. */
export function featuresNear(f: Moment, at: Point, radius = REACH_TO_NOTICE): Feature[] {
  const out: Feature[] = []
  const g = f.grid
  const add = (kind: FeatureKind, p: Point) => out.push({ kind, at: { ...p }, label: 'the ' + LABEL[kind] })
  const nearest = (test: (i: number) => boolean): Point | null => {
    let best: Point | null = null,
      bd = Infinity
    for (const i of cellsWithin(g, at, radius)) {
      if (!test(i)) continue
      const c = cellCentre(g, i)
      const d = dist(c, at)
      if (d < bd) {
        bd = d
        best = c
      }
    }
    return best
  }
  const puddle = nearest((i) => g.ground[i] === 'puddle' || g.ground[i] === 'wet')
  if (puddle) add('puddle', puddle)
  const river = nearest((i) => g.ground[i] === 'water' || g.ground[i] === 'flood')
  if (river) add('river', river)
  const leaves = nearest((i) => g.ground[i] === 'leaves' || g.ground[i] === 'grass')
  if (leaves) add('leaves', leaves)
  const frost = nearest((i) => g.ground[i] === 'frost' || g.ground[i] === 'ice')
  if (frost) add('frost', frost)
  const mist = nearest((i) => g.air[i] !== 'none')
  if (mist) add('fog', mist)
  else if (f.sky.fog) add('fog', at)
  const s = surr(f, at)
  const sun = f.sky.sunElevation >= 10 && f.sky.cover < 0.6 && f.sky.rain <= 0
  if (s.ground.nearRock && sun && dist(s.ground.nearRock, at) <= radius) add('sunRock', s.ground.nearRock)
  if (s.metal && dist(s.metal, at) <= radius) add('iron', s.metal)
  if (s.ground.slope >= 0.08) add('slope', at)
  if (s.plants.near && dist(s.plants.near, at) <= radius) add('plants', s.plants.near)
  return out
}

const SOURCES: Partial<Record<FeatureKind, SourceKind[]>> = {
  river: ['river'],
  sunRock: ['rock'],
  iron: ['metal'],
  fog: ['mist'],
  slope: ['slope'],
  plants: ['plants', 'flowers', 'leaves'],
  leaves: ['leaves'],
}

/** What a player sees happen, in plain words, for every reaction a move can set off (and for a fire that starts). */
export const OUTCOME: Record<string, string> = {
  spread: 'The fire spreads',
  wetStops: 'The fire stops',
  rainOut: 'The rain puts it out',
  steam: 'Steam rises',
  charged: 'The water is charged',
  freeze: 'It freezes',
  mud: 'It turns to mud',
  rockslide: 'Rocks roll downhill',
  rocksSplash: 'The water splashes up',
  vines: 'Shoots tangle up',
  mist: 'Mist forms',
  melt: 'The ice melts',
  bank: 'Earth piles up',
  divert: 'The water runs around it',
  floodRuns: 'The water runs downhill',
  cover: 'It stays warmer underneath',
  rockHeat: 'The rock gives its warmth back',
  freezeHeat: 'The ice keeps the bud warm',
  calm: 'The kin settles down',
  ash: 'It burns down to ash',
  drift: 'The cloud drifts along',
  fire: 'It catches fire',
  nothing: 'Nothing much',
}
/** Wrong guesses that make sense beside a feature (a child could really think them), never the true ones. */
const GUESSES: Record<FeatureKind, string[]> = {
  puddle: ['steam', 'mud', 'charged', 'mist', 'freeze'],
  river: ['steam', 'mud', 'charged', 'mist', 'freeze'],
  leaves: ['spread', 'vines', 'mud', 'steam'],
  plants: ['spread', 'vines', 'mud', 'steam'],
  fog: ['drift', 'mist', 'steam'],
  frost: ['melt', 'cover', 'freeze'],
  slope: ['rockslide', 'mud', 'bank', 'floodRuns'],
  sunRock: ['steam', 'rockHeat', 'mist'],
  iron: ['charged', 'steam', 'mud'],
}
const FILL = ['steam', 'mist', 'mud', 'vines', 'charged']
const VERB: Record<string, string> = {
  zap: 'zaps',
  ignite: 'heats',
  drench: 'splashes',
  mist: 'breathes mist on',
  flood: 'floods',
  roll: 'rolls stones over',
  vines: 'sprouts shoots on',
  warm: 'warms',
  bank: 'piles earth on',
  gust: 'blows on',
}
export interface Outcome {
  /** The first reaction set off, or null. */
  reaction: string | null
  /** Every reaction the move set off here (a true outcome is any of these, or a fire starting). */
  reactions: string[]
  why: string | null
  /** The one true sentence for each reaction. */
  whys: Record<string, string>
  fire: boolean
}
/** What a move would do at a place, found by running it on a copy of the moment. */
export function previewOutcome(f: Moment, u: Unit, move: number, at: Point): Outcome {
  const copy: Moment = structuredClone(f)
  copy.events = []
  copy.told = {}
  const effect = moveEffect(u.species, move)
  applyEffect(copy, effect, at, { by: u.key, flint: u.held === 'flint', wire: u.held === 'wire' })
  // The goal's own rules run too (a cover over a seedling, a bank against a rising river), as when the move really lands.
  goalDef(copy).onEffect(copy, effect, at, copy.units.find((x) => x.key === u.key) ?? null)
  const reactions: string[] = [],
    whys: Record<string, string> = {}
  for (const e of copy.events)
    if (e.kind === 'reaction' && !reactions.includes(e.id)) {
      reactions.push(e.id)
      whys[e.id] = e.why
    }
  const fire = copy.events.some((e) => e.kind === 'surface' && e.layer === 'ground' && e.to === 'fire')
  return { reaction: reactions[0] ?? null, reactions, why: reactions.length ? whys[reactions[0]] : null, whys, fire }
}

interface Feeder {
  unit: Unit
  move: number
  /** The reaction the question is about (the one that best serves the goal), or null for a boost. */
  reaction: string | null
  /** Everything that really happens when it uses the move here. */
  reactions: string[]
  why: string
  fire: boolean
}
/** The goal a moment is for, as the key of the goal-to-reaction table (a calm goes by its need). */
const goalKey = (f: Moment): string => (f.goal.kind === 'calm' ? f.goal.need : f.goal.kind)

/**
 * Who can use a feature, and how. Each kin gives the move whose reaction serves the moment's goal best (bank or divert for
 * a flood, cover for frost...), so the question is about what the scene is about. Best first.
 */
function feeders(f: Moment, ft: Feature): Feeder[] {
  const out: (Feeder & { rank: number })[] = []
  const key = goalKey(f)
  for (const u of f.units) {
    if (u.side !== 'ally' || u.downed) continue
    let best: (Feeder & { rank: number }) | null = null
    for (let m = 0; m < u.moves; m++) {
      if (moveEffect(u.species, m) === 'none') continue
      const o = previewOutcome(f, u, m, ft.at)
      if (!o.reaction && !o.fire) continue
      let main = o.reaction,
        rank = main ? rankFor(key, main) : 99
      for (const r of o.reactions) if (rankFor(key, r) < rank) (main = r), (rank = rankFor(key, r))
      if (!best || rank < best.rank) {
        best = {
          unit: u,
          move: m,
          reaction: main,
          reactions: [...o.reactions],
          why: (main ? o.whys[main] : null) ?? o.why ?? 'Dry leaves and grass catch fire easily.',
          fire: o.fire,
          rank,
        }
      }
    }
    if (!best) {
      for (let m = 0; m < u.moves; m++) {
        if (moveEffect(u.species, m) === 'none') continue
        const b = boostFor(u.species, moveName(u.species, m), surr(f, ft.at))
        if (b.factor >= 1.15 && (SOURCES[ft.kind] ?? []).includes(b.sourceKind) && b.why.length <= 110) {
          best = { unit: u, move: m, reaction: null, reactions: [], why: b.why, fire: false, rank: 99 }
          break
        }
      }
    }
    if (best) out.push(best)
  }
  return out.map((x, i) => ({ x, i })).sort((a, b) => a.x.rank - b.x.rank || a.i - b.i).map(({ x }) => x)
}

const nameOf = (id: string) => species[id as Id]?.name ?? 'The kin'
const dirName = (i: number) => ARROWS[i]
const ARROW_CHAR = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖']
const bearing = (from: Point, to: Point) => ((Math.atan2(to.x - from.x, -(to.y - from.y)) * 180) / Math.PI + 360) % 360

const pick = <T,>(f: Moment, list: T[]): T => list[Math.floor(rnd(f) * list.length) % list.length]
const rnd = (f: Moment) => {
  f.rng = (f.rng + 0x6d2b79f5) >>> 0
  let t = f.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const shuffle = <T,>(f: Moment, a: T[]): T[] => {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(f) * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

/** "Which of these explains it?": the true reason beside two ideas a child might hold. Null when no reaction is behind it. */
function whyStep(f: Moment, reaction: string | null): (PuzzleStep & { right: string }) | null {
  const t = reaction ? TEACH[reaction] : undefined
  if (!t || t.wrong.length < 2) return null
  const wrong = shuffle(f, t.wrong).slice(0, 2)
  const all = shuffle(f, [{ text: t.right, counter: '' }, ...wrong.map((w) => ({ text: w.line, counter: w.counter }))]).map((o, i) => ({ id: 'w' + i, ...o }))
  const counters: Record<string, string> = {}
  for (const o of all) if (o.counter) counters[o.id] = o.counter
  return { prompt: 'Which of these explains it?', options: all.map(({ id, text }) => ({ id, text })), counters, right: all.find((o) => o.text === t.right)!.id }
}
/** Whether the player has met a reaction (in a book, or in this moment). */
const met = (f: Moment, id: string) => f.known.reactions.includes(id) || f.found.reactions.includes(id)

/** Two wrong outcomes a child could guess, from the same scene, that do not really happen. */
function wrongOutcomes(f: Moment, ft: Feature, truth: string[]): string[] {
  const trueText = new Set(truth.map((k) => OUTCOME[k]))
  const cold = f.sky.air <= 3
  const ok = (k: string) => !trueText.has(OUTCOME[k]) && !truth.includes(k) && (k !== 'freeze' || cold)
  const pool = shuffle(f, GUESSES[ft.kind].filter(ok))
  for (const k of shuffle(f, FILL)) if (pool.length < 2 && ok(k) && !pool.includes(k)) pool.push(k)
  return pool.slice(0, 2).map((k) => OUTCOME[k])
}

function make(f: Moment, kind: PuzzleKind, ft: Feature): Puzzle | null {
  const id = 'p' + f.nextId++
  const base = { id, kind, concept: kind + ':' + ft.kind, feature: ft, step: 0 }
  const fe = feeders(f, ft)
  const allies = f.units.filter((u) => u.side === 'ally' && !u.downed)
  if (kind === 'who') {
    if (!fe.length) return null
    // "Who" is for after the player has met the reaction: the first question about a thing is "what will happen".
    const n = f.noticing.right['feat:' + ft.kind] ?? 0
    if (n < 1 && fe[0].reaction && !met(f, fe[0].reaction)) return null
    const options = allies.map((u) => ({ id: u.key, text: nameOf(u.key) }))
    const rightIds = fe.map((x) => x.unit.key)
    const why = whyStep(f, fe[0].reaction)
    return {
      ...base,
      steps: [{ prompt: `Who can use ${ft.label}?`, options }, ...(why ? [{ prompt: why.prompt, options: why.options, counters: why.counters }] : [])],
      right: why ? [rightIds.join(','), why.right] : [rightIds.join(',')],
      reasons: why ? [fe[0].why, fe[0].why] : [fe[0].why],
      dash: { who: fe[0].unit.key, move: fe[0].move },
    }
  }
  if (kind === 'what') {
    const x = fe.find((y) => y.reaction || y.fire)
    if (!x) return null
    const key = x.reaction ?? 'fire'
    const rightText = OUTCOME[key] ?? OUTCOME.nothing
    // Everything that really happens is true, so none of it is offered as a wrong answer.
    const truth = [...x.reactions, ...(x.fire ? ['fire'] : [])]
    const wrong = wrongOutcomes(f, ft, truth)
    if (wrong.length < 2) return null
    const opts = shuffle(f, [rightText, ...wrong]).map((text, i) => ({ id: 'o' + i, text }))
    return {
      ...base,
      steps: [{ prompt: `If ${nameOf(x.unit.key)} ${VERB[moveEffect(x.unit.species, x.move)] ?? 'uses a move on'} ${ft.label}, what do you think will happen?`, options: opts }],
      right: [opts.find((o) => o.text === rightText)!.id],
      reasons: [x.why],
      dash: { who: x.unit.key, move: x.move },
    }
  }
  if (kind === 'which') {
    if (f.sky.windSpeed < 2) return null
    const to = windArrow(f.sky),
      from = arrowOf(f.sky.windFrom)
    const opts = ARROWS.map((_, i) => ({ id: 'a' + i, text: ARROW_CHAR[i] + ' ' + dirName(i) }))
    const what = ft.kind === 'leaves' || ft.kind === 'plants' ? 'a fire would spread' : 'steam or mist would drift'
    return {
      ...base,
      steps: [{ prompt: `Which way ${what} here today?`, options: opts }],
      right: ['a' + to],
      reasons: [`The wind blows from the ${dirName(from)} toward the ${dirName(to)}, so it carries things ${dirName(to)}.`],
      dash: fe[0] ? { who: fe[0].unit.key, move: fe[0].move } : null,
    }
  }
  // find: where the land is highest, or where the water is
  const s = surr(f, ft.at)
  if (s.water.near && s.water.distance >= 25 && ft.kind !== 'river') {
    const b = arrowOf(bearing(ft.at, s.water.near))
    const opts = ARROWS.map((_, i) => ({ id: 'a' + i, text: ARROW_CHAR[i] + ' ' + dirName(i) }))
    return {
      ...base,
      concept: 'find:water',
      steps: [{ prompt: 'Which way is the nearest water?', options: opts }],
      right: ['a' + b],
      reasons: [`The water is to the ${dirName(b)}, about ${Math.round(s.water.distance * 0.5)} metres away.`],
      dash: fe[0] ? { who: fe[0].unit.key, move: fe[0].move } : null,
    }
  }
  const dirs = [0, 2, 4, 6]
  const alts = dirs.map((d) => {
    const r = (d * 45 * Math.PI) / 180
    return surr(f, { x: ft.at.x + Math.sin(r) * 70, y: ft.at.y - Math.cos(r) * 70 }).altitude
  })
  const order = [...alts.keys()].sort((a, b) => alts[b] - alts[a])
  if (alts[order[0]] - alts[order[1]] < 0.5) return null
  const top = dirs[order[0]]
  const opts = dirs.map((d) => ({ id: 'a' + d, text: ARROW_CHAR[d] + ' ' + dirName(d) }))
  return {
    ...base,
    concept: 'find:high',
    steps: [{ prompt: 'Which way is the higher ground?', options: opts }],
    right: ['a' + top],
    reasons: [`The land is higher to the ${dirName(top)}, about ${Math.round(alts[order[0]] - alts[order[3]])} metres above the lowest side.`],
    dash: fe[0] ? { who: fe[0].unit.key, move: fe[0].move } : null,
  }
}

/** Opens a puzzle for the best feature near `at`, or returns null (nothing to notice, too soon, or none left). */
export function openPuzzle(f: Moment, at: Point): Puzzle | null {
  if (f.puzzle || f.noticeWait > 0) return null
  const features = featuresNear(f, at)
  const last = f.noticing.last
  const tries: { ft: Feature; kind: PuzzleKind; n: number }[] = []
  for (const ft of features) {
    const n = f.noticing.right['feat:' + ft.kind] ?? 0
    const order: PuzzleKind[] = n === 0 ? ['what', 'who'] : n === 1 ? ['who', 'what'] : n === 2 ? ['which', 'find', 'what'] : ['find', 'which', 'what']
    for (const kind of order) tries.push({ ft, kind, n })
  }
  tries.sort((a, b) => a.n - b.n)
  for (const t of tries) {
    if (last === t.kind + ':' + t.ft.kind) continue
    const p = make(f, t.kind, t.ft)
    if (p && p.concept !== last && p.kind + ':' + p.feature.kind !== last) {
      f.puzzle = p
      return p
    }
  }
  return null
}

export interface AnswerResult {
  right: boolean
  /** One true sentence. */
  reason: string
  /** The next question of a two-step puzzle, or null. */
  next: PuzzleStep | null
  done: boolean
}

/** Answers the current step of the open puzzle with an option id. Wrong costs only a few seconds. */
export function answer(f: Moment, puzzleId: string, choice: string): AnswerResult {
  const p = f.puzzle
  if (!p || p.id !== puzzleId) return { right: false, reason: 'That question is closed.', next: null, done: true }
  const rightIds = p.right[p.step].split(',')
  const right = rightIds.includes(choice)
  let reason = p.reasons[p.step]
  const finish = () => {
    f.noticing.last = p.kind + ':' + p.feature.kind
    f.puzzle = null
  }
  if (!right) {
    // A wrong idea is answered with what was on screen that does not fit it, then the true reason.
    const counter = p.steps[p.step].counters?.[choice]
    if (counter) reason = counter + ' ' + reason
    f.noticeWait = WAIT_AFTER_WRONG
    finish()
    return { right: false, reason, next: null, done: true }
  }
  const key = 'feat:' + p.feature.kind
  f.noticing.right[key] = (f.noticing.right[key] ?? 0) + 1
  f.noticing.right[p.concept] = (f.noticing.right[p.concept] ?? 0) + 1
  if (p.step === 0) {
    // The kin goes to the feature and uses it.
    let dash = p.dash
    if (p.kind === 'who') {
      const chosen = f.units.find((u) => u.key === choice)
      const fe = chosen ? feeders(f, p.feature).find((x) => x.unit === chosen) : undefined
      dash = fe ? { who: fe.unit.key, move: fe.move } : dash
    }
    const u = dash ? f.units.find((x) => x.key === dash!.who) : undefined
    if (u && dash && !u.downed) {
      u.cd[dash.move] = 0
      u.stamina = Math.max(u.stamina, SLOT[dash.move].cost)
      u.plan = { kind: 'work', move: dash.move, to: { ...p.feature.at }, who: 'dash', until: f.time + 8 }
      u.thinkIn = 8
    }
  }
  if (p.step + 1 < p.steps.length) {
    p.step++
    return { right: true, reason, next: p.steps[p.step], done: false }
  }
  finish()
  return { right: true, reason, next: null, done: true }
}

/** Counts down the wait after a wrong answer. Called by `step` users or tests with real seconds. */
export function noticeTick(f: Moment, dt: number) {
  f.noticeWait = Math.max(0, f.noticeWait - dt)
}
export { cellAt }
