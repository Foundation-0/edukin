/**
 * The moment guide: how a new player is eased into kin moments (docs/kin-moments-pacing.md). The first moment in a save
 * is a calm with one kin, walked through in five steps. After that each moment teaches one more control (1/2/3, Q, R,
 * F), then the guide stops. What has been taught is `Game.taught`. Pure: the view draws the lines and the buttons.
 */
import { species, type Game, type Id, type Mon } from '../game'
import { NEED_WHY, NEED_WANTS, needFor } from './goals'
import { movesFor } from './moves'
import { startCalm } from './sim'
import { cellAt, cellsWithin, cellCentre, setGround } from './surfaces'
import { TAUGHT_IDS } from './save'
import type { Moment, Point, Puzzle } from './types'

export { TAUGHT_IDS }
export type Taught = (typeof TAUGHT_IDS)[number]
/** Controls taught after the first moment, in the order they come. */
export const CONTROL_ORDER: Taught[] = ['pick', 'come', 'bold', 'focus']

export const isTaught = (g: Pick<Game, 'taught'>, id: Taught) => !!g.taught?.includes(id)
export function markTaught(g: Pick<Game, 'taught'>, id: Taught) {
  if (isTaught(g, id)) return
  const have = new Set(g.taught ?? [])
  have.add(id)
  g.taught = TAUGHT_IDS.filter((t) => have.has(t))
}
/** "Skip tips": everything counts as taught. */
export const skipTips = (g: Pick<Game, 'taught'>) => void (g.taught = [...TAUGHT_IDS])
export const guideDone = (g: Pick<Game, 'taught'>) => TAUGHT_IDS.every((t) => isTaught(g, t))

export interface Lesson {
  id: Taught
  line: string
}
const NUMBER_WORD = ['', 'One', 'Two', 'Three']
/** The one control to teach in this moment, or null when everything is taught. `touch` says tap instead of press. */
export function lessonFor(g: Pick<Game, 'taught'>, allies: number, touch = false): Lesson | null {
  const press = touch ? 'Tap' : 'Press'
  for (const id of CONTROL_ORDER) {
    if (isTaught(g, id)) continue
    if (id === 'pick') {
      if (allies < 2) continue
      const keys = allies === 2 ? '1 or 2' : '1, 2 or 3'
      return { id, line: `${NUMBER_WORD[Math.min(3, allies)]} kin came this time. ${press} ${keys} to choose who goes.` }
    }
    if (id === 'come') return { id, line: `${press} Q to call your kin back to you.` }
    if (id === 'bold') return { id, line: `${press} R to make your kin bold or steady.` }
    return { id, line: `${press} F to make your kin work together.` }
  }
  return null
}

// ---- The guided first moment ----------------------------------------------------------------------------------------

export interface GuideStep {
  id: 'calm' | 'watch' | 'walk' | 'ask' | 'calms'
  line: string
  /** A "Next" button ends the step (it is just reading). */
  next?: boolean
}
export const GUIDE_STEPS: GuideStep[] = [
  { id: 'calm', line: 'That wild kin is too hot. The heart bar shows how calm it is.', next: true },
  { id: 'watch', line: 'Your kin will try to help on their own. Watch.' },
  { id: 'walk', line: 'It helped a little, but not enough. You can help too. Something near here can cool it down. Walk to the glow and press E.' },
  { id: 'ask', line: 'Pick the answer you think is right.' },
  { id: 'calms', line: 'Yes! Watch your kin use it.' },
]
/** The guided calm cannot go past this until the player has answered. */
export const GUIDE_CAP = 55
/** How long the guide waits at a step before it says the line again, in seconds. */
export const GUIDE_REPEAT = 60
/** Calm points a second after the right answer, so the guided moment always ends. */
export const GUIDE_RISE = 5

const COOLING = NEED_WANTS.hot

/** The kin to bring out for the guided moment: one that can cool a hot kin if the team has one, else the lead. */
export function guideHelper(g: Pick<Game, 'team' | 'lead'>): Mon | undefined {
  const up = g.team.filter((m) => m.hp > 0)
  const can = (m: Mon) => movesFor(m.id, Math.min(4, m.mastery + 1), COOLING).length > 0
  return up.find((m) => can(m) && m.id === g.lead) ?? up.find(can) ?? up.find((m) => m.id === g.lead) ?? up[0]
}

/**
 * A guided calm: a hot wild kin and one of the player's kin. It cannot be lost (no accidents, a long limit) and a kin
 * with nothing to help with is still brought. A need that the sky does not give is forced.
 */
export function startGuidedCalm(g: Game, wild: Mon, at: Point): Moment | null {
  const helper = guideHelper(g)
  if (!helper) return null
  const real = startCalm(g, wild, at, { need: 'hot', out: [helper.id] })
  const m = real ?? startCalm(g, wild, at, { need: 'hot', out: [helper.id], force: true })
  if (!m) return null
  if (m.goal.kind === 'calm') m.goal.limit = GUIDED_LIMIT
  const w = m.units.find((u) => u.side === 'wild')
  // A worried wild kin does things by accident; not on the first day.
  if (w) w.cd[0] = 590
  // The first kin is gentle: it stays near and never frightens the wild one.
  for (const u of m.units) if (u.side === 'ally') u.temper = 'steady'
  return m
}

/** Whether this moment is the guided first one (a calm that has the guide's cap on it). */
export const GUIDED_LIMIT = 900
export const isGuided = (g: Pick<Game, 'taught'>, f: Moment | undefined) =>
  !!f && f.goal.kind === 'calm' && f.goal.limit === GUIDED_LIMIT && !isTaught(g, 'first')

/**
 * Puts a small puddle on the far side of the wild kin from the player, close enough to the wild kin that water from
 * it reaches. Returns where it is: the one thing that glows.
 */
export function plantGuide(f: Moment, hero: Point): Point {
  const w = f.units.find((u) => u.side === 'wild')
  const from = w ? w.pos : f.centre
  let dx = from.x - hero.x,
    dy = from.y - hero.y
  const d = Math.hypot(dx, dy) || 1
  dx /= d
  dy /= d
  let at = { x: from.x + dx * 38, y: from.y + dy * 38 }
  // Stay on the grid and off open water.
  const o = f.grid.origin
  at = { x: Math.min(o.x + 24 * 16 - 24, Math.max(o.x + 24, at.x)), y: Math.min(o.y + 24 * 16 - 24, Math.max(o.y + 24, at.y)) }
  const i = cellAt(f.grid, at)
  const c = i >= 0 ? cellCentre(f.grid, i) : at
  // Clear the seeded land of other puddles so the glow is the only one.
  for (const j of cellsWithin(f.grid, from, 120)) if (f.grid.ground[j] === 'puddle' || f.grid.ground[j] === 'wet') setGround(f, j, 'bare')
  for (const j of cellsWithin(f.grid, c, 12)) if (f.grid.ground[j] !== 'water') setGround(f, j, 'puddle')
  return { x: c.x, y: c.y }
}

const mix = (f: Moment) => {
  f.rng = (f.rng + 0x6d2b79f5) >>> 0
  let t = f.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** What each wrong answer says: kind, and true. */
export const WRONG_HINT: Record<string, string> = {
  sun: 'Not quite. The Sun adds heat, so waiting in it does not cool anyone down. Try again.',
  rock: 'Not quite. A rock warmed by the Sun holds heat, so it does not cool anyone down. Try again.',
}
const OPTIONS = [
  { key: 'water', text: 'Splash water from the puddle' },
  { key: 'sun', text: 'Wait in the Sun' },
  { key: 'rock', text: 'Stand by a warm rock' },
]

/** The one question of the guided moment. The right answer sends the helper to the puddle. */
export function guidePuzzle(f: Moment, glow: Point): Puzzle {
  const wildId = f.units.find((u) => u.side === 'wild')?.species
  const helper = f.units.find((u) => u.side === 'ally')
  const order = OPTIONS.map((o) => ({ o, k: mix(f) })).sort((a, b) => a.k - b.k).map((x, i) => ({ id: 'g' + i, key: x.o.key, text: x.o.text }))
  const right = order.find((x) => x.key === 'water')!.id
  const slot = helper ? movesFor(helper.species, helper.moves, COOLING)[0] : undefined
  return {
    id: 'p' + f.nextId++,
    kind: 'what',
    concept: 'guide:cool',
    feature: { kind: 'puddle', at: { ...glow }, label: 'the puddle' },
    step: 0,
    steps: [{ prompt: `${species[(wildId ?? 'ember') as Id].name} is too hot. What will help it cool down?`, options: order.map(({ id, text }) => ({ id, text })) }],
    right: [right],
    reasons: [NEED_WHY.hot],
    dash: helper && slot !== undefined ? { who: helper.key, move: slot } : null,
  }
}
/** Option id -> the key it stands for (to pick the right hint). */
export function guideHint(p: Puzzle, choice: string): string {
  const text = p.steps[0].options.find((o) => o.id === choice)?.text
  const key = OPTIONS.find((o) => o.text === text)?.key ?? 'sun'
  return WRONG_HINT[key] ?? 'Not quite. Try again.'
}

/** The end card's lines for the guided moment: what the player did, and the true reason it worked. */
export function guideEndLines(helperName: string, wildName: string): string[] {
  return [`You found the puddle, and ${helperName} splashed water on ${wildName}.`, NEED_WHY.hot]
}
