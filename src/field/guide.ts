/**
 * The moment guide: how a new player is eased into kin moments (docs/kin-moments-pacing.md). The first moment in a save
 * is a calm with one kin, walked through in five steps. After that each moment teaches one more control (1/2/3, Q, R,
 * F), then the guide stops. What has been taught is `Game.taught`. Pure: the view draws the lines and the buttons.
 */
import { species, type Game, type Id, type Mon } from '../game'
import { NEED_WANTS, hazard } from './goals'
import { SLOT, movesFor } from './moves'
import { startCalm } from './sim'
import { EFFECT_RADIUS, cellAt, cellsWithin, cellCentre, setGround } from './surfaces'
import { CALM_TEACH } from './teach'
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
      // One kin is sent the same way, so it comes first here too: what it can do before how to call it back.
      if (allies < 2) return { id, line: touch ? 'Tap your kin, then tap where it should help.' : 'Press 1 to choose your kin. Press it again where you want it to help.' }
      const keys = allies === 2 ? '1 or 2' : '1, 2 or 3'
      const came = `${NUMBER_WORD[Math.min(3, allies)]} kin came this time.`
      return { id, line: touch ? `${came} Tap a kin, then tap where it should help.` : `${came} ${press} ${keys} to choose one. Press it again where you want it to help.` }
    }
    // On a touch screen the buttons carry words, so the line names the word on the button.
    if (id === 'come') return { id, line: touch ? 'Tap Come to call your kin back to you.' : 'Press Q to call your kin back to you.' }
    if (id === 'bold') return { id, line: touch ? 'Tap Bold to make your kin bold or steady.' : 'Press R to make your kin bold or steady.' }
    return { id, line: touch ? 'Tap Together to make your kin work together.' : 'Press F to make your kin work together.' }
  }
  return null
}

// ---- The guided first moment ----------------------------------------------------------------------------------------

export interface GuideStep {
  id: 'calm' | 'watch' | 'predict' | 'walk' | 'calms'
  line: string
  /** What it says when no help was seen: the kin has no move that cools. */
  unhelped?: string
  /** A "Next" button ends the step (it is just reading). */
  next?: boolean
}
/** The steps' indexes, for the view. */
export const STEP = { calm: 0, watch: 1, predict: 2, walk: 3, calms: 4 } as const
export const GUIDE_STEPS: GuideStep[] = [
  { id: 'calm', line: 'That wild kin is too hot. The heart bar shows how calm it is.', next: true },
  { id: 'watch', line: 'Your kin will try to help on their own. Watch.' },
  { id: 'predict', line: 'It helped a little, but not enough. Think first. What will cool it?', unhelped: 'Your kin does not know how to help yet. Think first. What will cool the wild one?' },
  { id: 'walk', line: 'Yes! Water carries heat away. Walk to the glow and press E.' },
  { id: 'calms', line: 'Watch your kin use it.' },
]
/** A step's line; on a touch screen it says tap, because there is no E key. `helped`: the kin's own try really did something. */
export const guideLine = (st: GuideStep, touch: boolean, helped = true): string => {
  const line = (!helped && st.unhelped) || st.line
  return touch ? line.replace('press E', 'tap it') : line
}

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
  if (w) w.cd[0] = GUIDED_COOLDOWN
  // The first kin is gentle: it stays near and never frightens the wild one.
  for (const u of m.units) if (u.side === 'ally') u.temper = 'steady'
  return m
}

/** Whether this moment is the guided first one (a calm that has the guide's cap on it). */
export const GUIDED_LIMIT = 900
/** The wild kin's accident cooldown in the guided moment: longer than the moment can last, even if it counts down twice. */
export const GUIDED_COOLDOWN = GUIDED_LIMIT * 2 + 200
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

/** What each wrong idea gets as a true line. */
export const WRONG_HINT: Record<string, string> = {
  sun: 'The Sun adds heat, so waiting in it does not cool anyone.',
  rock: 'A rock warmed by the Sun holds heat, so it does not cool anyone.',
}
const OPTIONS = [
  { key: 'water', text: 'The puddle', icon: 'drop' },
  { key: 'sun', text: 'The Sun', icon: 'sun' },
  { key: 'rock', text: 'A warm rock', icon: 'rock' },
]

/**
 * The prediction, asked before anything glows: what will cool it? Three pictures. The right one lights the puddle; a
 * wrong one is tried on screen for a moment (see `trialSpot`), then the question comes back.
 */
export function guidePuzzle(f: Moment, glow: Point): Puzzle {
  const helper = f.units.find((u) => u.side === 'ally')
  const order = OPTIONS.map((o) => ({ o, k: mix(f) })).sort((a, b) => a.k - b.k).map((x, i) => ({ id: 'g' + i, key: x.o.key, text: x.o.text, icon: x.o.icon }))
  const right = order.find((x) => x.key === 'water')!.id
  const slot = helper ? movesFor(helper.species, helper.moves, COOLING)[0] : undefined
  return {
    id: 'p' + f.nextId++,
    kind: 'what',
    concept: 'guide:cool',
    feature: { kind: 'puddle', at: { ...glow }, label: 'the puddle' },
    step: 0,
    steps: [{ prompt: 'It is too hot. What do you think will cool it?', options: order.map(({ id, text, icon }) => ({ id, text, icon })) }],
    right: [right],
    reasons: [CALM_TEACH['hot:drench'].right],
    dash: helper && slot !== undefined ? { who: helper.key, move: slot } : null,
  }
}
/** Option id -> the key it stands for ('water', 'sun' or 'rock'). */
export function guideKey(p: Puzzle, choice: string): string {
  const text = p.steps[0].options.find((o) => o.id === choice)?.text
  return OPTIONS.find((o) => o.text === text)?.key ?? 'sun'
}
/** What a wrong guess shows: one plain line of what was seen, and the true reason. */
export function guideHint(p: Puzzle, choice: string, helperName: string): string {
  return `${helperName} tried it. The calm bar did not move. ${WRONG_HINT[guideKey(p, choice)] ?? 'That does not cool it.'}`
}
/** Where the helper goes to try a wrong idea: a spot beside the wild kin, a different side for each idea. */
export function trialSpot(f: Moment, hero: Point, key: string): Point {
  const w = f.units.find((u) => u.side === 'wild')
  const from = w ? w.pos : f.centre
  const dx = hero.x - from.x,
    dy = hero.y - from.y,
    d = Math.hypot(dx, dy) || 1
  const o = f.grid.origin
  // The Sun patch lies on the hero's side. The rock lies on the other side and a little nearer the screen, so the kin does
  // not stand in front of it.
  const x = key === 'rock' ? from.x + (dx > 0 ? -32 : 32) : from.x + (dx / d) * 34,
    y = key === 'rock' ? from.y + 12 : from.y + (dy / d) * 34
  return { x: Math.min(o.x + 24 * 16 - 8, Math.max(o.x + 8, x)), y: Math.min(o.y + 24 * 16 - 8, Math.max(o.y + 8, y)) }
}

// ---- The helper goes to the puddle ----------------------------------------------------------------------------------

/**
 * What the helper does after the right idea. A kin with a real cooling move dashes and uses it. A kin with none (the
 * Spriglet) walks to the puddle and kicks water from it for this moment: the splash is a real windup that lands on the
 * puddle and meets the same calming rule as any other move.
 */
export interface Go {
  kind: 'dash' | 'lend'
  helper: string
  at: Point
  /** Lend only: the splash has been thrown. */
  cast: boolean
}
const REACH = 22

/** How near a kin goes to look at the one in trouble. */
const LOOK = 32
/**
 * The watch step for a kin with no cooling move: it walks up to the wild one to see what is wrong, and stays by it.
 * True once it stands there. Always false for a kin that can cool, which tries by itself. Call it every frame.
 */
export function guideVisit(f: Moment, helper: string): boolean {
  const u = f.units.find((x) => x.key === helper),
    w = f.units.find((x) => x.side === 'wild')
  if (!u || !w || u.downed || movesFor(u.species, u.moves, COOLING).length) return false
  const d = Math.hypot(u.pos.x - w.pos.x, u.pos.y - w.pos.y) || 1,
    there = d <= LOOK + 8
  u.plan = there ? { kind: 'idle', until: f.time + 1 } : { kind: 'move', to: { x: w.pos.x + ((u.pos.x - w.pos.x) / d) * LOOK, y: w.pos.y + ((u.pos.y - w.pos.y) / d) * LOOK }, until: f.time + 1 }
  u.thinkIn = 1
  return there
}

export function guideGo(f: Moment, glow: Point): Go | null {
  const u = f.units.find((x) => x.side === 'ally' && !x.downed)
  if (!u) return null
  const slot = movesFor(u.species, u.moves, COOLING)[0]
  if (slot !== undefined) {
    u.cd[slot] = 0
    u.stamina = Math.max(u.stamina, SLOT[slot].cost)
    u.plan = { kind: 'work', move: slot, to: { ...glow }, who: 'dash', until: f.time + 10 }
    u.thinkIn = 10
    return { kind: 'dash', helper: u.key, at: { ...glow }, cast: false }
  }
  u.plan = { kind: 'move', to: { ...glow }, until: f.time + 10 }
  u.thinkIn = 10
  return { kind: 'lend', helper: u.key, at: { ...glow }, cast: false }
}
/** Every frame after `guideGo`: a lent splash is thrown once the helper is at the puddle. True once it has been thrown. */
export function goTick(f: Moment, go: Go): boolean {
  if (go.kind !== 'lend' || go.cast) return go.cast
  const u = f.units.find((x) => x.key === go.helper)
  if (!u || u.downed) return false
  if (Math.hypot(u.pos.x - go.at.x, u.pos.y - go.at.y) > REACH && f.time < (u.plan.until ?? 0)) return false
  hazard(f, u.key, 'Splash', 'drench', u.pos, go.at, EFFECT_RADIUS.drench, 0, 0.8)
  go.cast = true
  u.plan = { kind: 'idle', until: f.time + 2 }
  u.thinkIn = 2
  return true
}

/** The end card's lines for the guided moment: what happened, and only what happened. */
export function guideEndLines(helperName: string, wildName: string, splashed: boolean): string[] {
  if (!splashed) return [`You found the puddle. ${wildName} settled down.`]
  return [`You found the puddle, and ${helperName} splashed water on ${wildName}.`, CALM_TEACH['hot:drench'].right]
}
