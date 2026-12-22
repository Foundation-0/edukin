/**
 * Passing it on.
 *
 * What the child explained to their kin, the kin one day explains to the small one, and in the child's own words. It is
 * the same fair test the kin once ran for the child (`planShow`), handed out between two bodies: the small one does the
 * part that does not work, first, and looks at what came of it. Then the kin does the part that does.
 *
 * The log decides whether anything is said. The sentence is exactly the one the child picked, and only when this very
 * run showed it (`passLine`). If the wind had other ideas they both look up at the sky, nothing is said at all, and it
 * is for another day.
 *
 * Rules only: `stepPass` moves both bodies on real legs and says what is to be let go. Whoever runs it lets the seeds
 * and leaves go, in the same air and water as everything else, and hands back the facts the log holds of them.
 */
import { distance, type Point } from '../land'
import type { Id } from '../game'
import type { Fact } from '../physics/log'
import type { Vec } from '../physics/num'
import { confirmFor } from '../physics/say'
import { SHOW_IDS, planShow, settles, tagged, type ShowCtx, type ShowId, type ShowStep } from '../physics/shows'
import { hopTime } from '../physics/walker'
import { habitKey, type HabitId, type Known, type LifeStep } from './habits'
import { faceTo, gait, halt, jump, trot, type Life, type LifeWorld } from './kinlife'
import { DAY, SMALL_TROT, embody, isBold, settleIn, type Little } from './little'
import { sayFor } from './show'
import type { Shy } from './shy'

/** The kin and the small one look at each other. */
type Regard = { do: 'look'; at: 'other'; s: number }
export type PassStep =
  | { who: 'kin'; step: LifeStep | Regard }
  | { who: 'small'; step: LifeStep | Regard }
  /** They come together at a place; or both hop. */
  | { who: 'both'; step: { do: 'meet'; at: Vec } | { do: 'hop'; n: number } }
  /** Its head follows the seed so far back that it falls over. Only if a seed did go up. */
  | { who: 'small'; step: { do: 'gape' } }

/** The kin and the small one are this near each other for it, and the child is no farther from them. */
export const PASS_NEAR = 250
/** All of it happens this near the child or it is not begun: a place at the edge of the reach would end it half way. */
export const PASS_SEEN = 200

/**
 * What the kin would tell the small one now, or null. `calm`: nobody sleeps, nothing else is going on, and something
 * meant to be seen may begin (`mayBegin(calm, 'tender', now)`). `fresh` is `mayBeNew`: it matters only the first time.
 * `tried` is the game minute of the last time, whether or not that worked out: once in a day of the valley is enough.
 * With `ctx` an idea whose places are too far from the child gives way to the next one (`passFits`).
 */
export function passDue(i: {
  little?: Little
  known: Partial<Record<HabitId, Known>>
  done: Record<string, number>
  kinId: Id
  minute: number
  near: ShowCtx['near']
  apart: number
  calm: boolean
  fresh?: boolean
  thunder?: boolean
  tried?: number
  ctx?: ShowCtx
}): ShowId | null {
  const l = i.little
  // Under thunder nobody goes out to a tree or to an open field to try something.
  if (!isBold(l) || !i.calm || i.thunder || !(i.apart <= PASS_NEAR)) return null
  const told = Object.values(l.knows)
  if (!told.length && i.fresh === false) return null
  if ([...told, i.tried ?? -Infinity].some((t) => !(i.minute - t >= DAY))) return null
  for (const id of SHOW_IDS) {
    if (l.knows[id] !== undefined || !i.known[id] || i.done[habitKey(i.kinId, id)] === undefined) continue
    if (placed(id, i.near) && (!i.ctx || passFits(id, i.ctx))) return id
  }
  return null
}
const placed = (id: ShowId, near: ShowCtx['near']): boolean =>
  !!(id === 'show-downwind' ? near.clock : id === 'show-lee' ? near.obstacle : id === 'show-rise' ? near.rock : near.bend)

/** Whether every place they would go to for it is near enough to the child. */
export function passFits(id: ShowId, ctx: ShowCtx): boolean {
  const plan = planPass(id, ctx)
  return !!plan && plan.every((p) => (p.step.do !== 'go' && p.step.do !== 'meet') || distance('to' in p.step ? p.step.to : p.step.at, ctx.hero) <= PASS_SEEN)
}

type Go = ShowStep & { do: 'go' }
type Drop = ShowStep & { do: 'drop' }

/** The parts of a show, by the tag of what is let go in them: where one stands for it, and what it is. */
function parts(id: ShowId, ctx: ShowCtx) {
  const show = planShow(id, ctx)
  if (!show) return null
  const part = (fits: (tag: string) => boolean): { go: Go; drop: Drop } => {
    const i = show.findIndex((s) => s.do === 'drop' && fits(s.tag))
    return { go: show.slice(0, i).reverse().find((s): s is Go => s.do === 'go')!, drop: show[i] as Drop }
  }
  return { show, part, gos: show.filter((s): s is Go => s.do === 'go') }
}
const until = (fact: 'landed' | 'rose' | 'floated', tag: string, count: number, timeout: number): LifeStep => ({ do: 'until', fact, tag, count, timeout })
const kin = (step: LifeStep | Regard): PassStep => ({ who: 'kin', step })
const small = (step: LifeStep | Regard): PassStep => ({ who: 'small', step })
const REGARD: Regard = { do: 'look', at: 'other', s: 0.9 }
/** Beside a clock and a little upwind, as in the show, so that the clock can be seen. */
const byClock = (c: Vec, down: Vec): Vec => {
  const m = Math.hypot(down.x, down.y)
  return m > 1e-9 ? { x: c.x - (down.x / m) * BY_CLOCK, y: c.y - (down.y / m) * BY_CLOCK } : c
}
const BY_CLOCK = 15
/** How far up the bank from the kin the small one stands, so that two bodies are to be seen there. */
const APART = 16

/** The part of it that does not work, for the small one, and the part that does, for the kin. */
function split(id: ShowId, ctx: ShowCtx) {
  const p = parts(id, ctx)
  if (!p) return null
  const { part } = p
  if (id === 'show-lee') return { ...p, wrong: part((t) => t === 'show-lee:open'), right: part((t) => t === 'show-lee:lee') }
  if (id === 'show-rise') return { ...p, wrong: part((t) => t === 'show-rise:grass'), right: part((t) => t === 'show-rise:rock') }
  if (id === 'show-outside') return { ...p, wrong: part((t) => t.endsWith(':in')), right: part((t) => t.endsWith(':out')) }
  return { ...p, wrong: undefined, right: undefined }
}

/**
 * The show of an idea, handed out between two bodies. Places and tags are those of `planShow`, so `lineFor` and
 * `confirmFor` read the facts as they always do. Null when its place is not in reach.
 */
export function planPass(id: ShowId, ctx: ShowCtx): PassStep[] | null {
  const s = split(id, ctx)
  if (!s) return null
  const together = (at: Vec): PassStep[] => [{ who: 'both', step: { do: 'meet', at: { x: at.x, y: at.y } } }, kin({ do: 'say' })],
    { wrong, right } = s
  if (id === 'show-downwind') {
    const [clock, guess] = s.gos.map((g) => g.to),
      shake = s.show.find((q) => q.do === 'shake')!
    return [
      // As far on the wrong side of the clock as the kin runs on the right one.
      small({ do: 'go', to: { x: 2 * clock.x - guess.x, y: 2 * clock.y - guess.y } }),
      kin({ do: 'go', to: byClock(clock, ctx.down) }),
      kin(shake),
      kin({ do: 'go', to: guess }),
      small(until('landed', id, 3, 16)),
      small(REGARD),
      ...together(guess),
    ]
  }
  if (!wrong || !right) return null
  if (id === 'show-outside') {
    const up = { x: wrong.go.to.x, y: wrong.go.to.y - APART },
      [start, end] = s.gos.map((g) => g.to)
    return [
      small({ do: 'go', to: up }),
      kin({ do: 'go', to: start }),
      small(wrong.drop),
      kin(right.drop),
      small({ do: 'go', to: { x: end.x, y: end.y - APART } }),
      kin({ do: 'go', to: end }),
      small(until('floated', id, 2, 30)),
      small(REGARD),
      ...together(end),
    ]
  }
  // The kin waits at its own place meanwhile, so that both seeds fly in much the same wind.
  const tries: PassStep[] = [
    small(wrong.go),
    kin(right.go),
    small(wrong.drop),
    small(until('landed', wrong.drop.tag, 1, 14)),
    small(REGARD),
    kin(right.drop),
  ]
  return id === 'show-lee'
    ? [...tries, kin(until('landed', right.drop.tag, 1, 14)), ...together(right.go.to)]
    : [...tries, kin(until('rose', right.drop.tag, 1, 14)), { who: 'small', step: { do: 'gape' } }, ...together(right.go.to)]
}

/** What follows once it has been said: the small one does the part that works, and both hop. */
export function planAgain(id: ShowId, ctx: ShowCtx): PassStep[] | null {
  const s = split(id, ctx)
  if (!s) return null
  const glad: PassStep = { who: 'both', step: { do: 'hop', n: 2 } }
  if (id === 'show-downwind') {
    const [clock, guess] = s.gos.map((g) => g.to)
    return [small({ do: 'go', to: guess }), kin({ do: 'go', to: byClock(clock, ctx.down) }), kin(s.show.find((q) => q.do === 'shake')!), small(until('landed', id, 2, 12)), glad]
  }
  if (!s.right) return null
  const { go, drop } = s.right,
    fact = id === 'show-rise' ? 'rose' : id === 'show-lee' ? 'landed' : 'floated',
    run: PassStep[] = id === 'show-outside' ? [small({ do: 'go', to: s.gos[1].to })] : []
  return [small(go), small(drop), ...run, small(until(fact, drop.tag, 1, 14)), glad]
}

/** The child's own sentence, to the letter, or null when this run did not show it. */
export function passLine(id: ShowId, known: Known, facts: readonly Fact[]): string | null {
  return confirmFor(id, facts) !== null ? known.line : null
}

// ---------- the two of them doing it ----------

export interface Pass {
  id: ShowId
  /** The world it was planned in: the small one's own try is at the same places. */
  ctx: ShowCtx
  plan: PassStep[]
  i: number
  /** Seconds in this step, and in all. */
  t: number
  age: number
  /** `try` the test, `talk` the sentence or the look at the sky, `again` the small one's own try, `done`. */
  phase: 'try' | 'talk' | 'again' | 'done'
  /**
   * The numbers of the bodies let go in this run. Whoever lets them go adds them here: the facts of anything else, an
   * older show by the same tree, say nothing about this one.
   */
  mine: number[]
  line: string | null
  small: Life
  hops: number
  /** How far over backwards the small one is: 0 upright, 1 on its back. For its picture. */
  over: number
  /** Which part of falling over it is at. */
  fall: number
}

export interface PassWorld extends Pick<LifeWorld, 'open' | 'grip' | 'route'> {
  kinId?: Id
  hero: Point
  known: Known
  /** What the log holds since the run began. */
  facts: readonly Fact[]
  /** There is thunder about: they stop at once, and nobody stays by a tree. */
  thunder?: boolean
  /** Where a body of this run is now, to look after it. */
  body?: (n: number) => (Point & { h: number }) | undefined
  /**
   * Whether this is a fair moment to let this go, in the child's view. Without it, it always is. Nobody waits for ever: after `LULL` seconds
   * it is let go all the same, and the log says what came of it.
   */
  fair?: (step: Drop, first: boolean) => boolean
}
export type PassEvent =
  /** To be let go now, as the kin of a show does it (`by: 'show'`). The number goes into `mine`. */
  | { kind: 'drop'; what: 'seed' | 'leaf'; at: Point; h: number; tag: string }
  | { kind: 'shake'; at: Point; tag: string }
  /** The child's words, for the bubble and for `say`; and the empty line that takes them away. */
  | { kind: 'say'; line: string }
  /** The small one has it now. */
  | { kind: 'told'; id: ShowId }
  | { kind: 'toppled'; at: Point }
  /** It worked for the small one too: the kin runs its lap (`prance`). */
  | { kind: 'proud' }
  | { kind: 'over'; told: boolean }

/** Seconds the first and the second wait for a fair moment; and before what is held is let go. */
export const LULL = 12
const LULL_AGAIN = 7
const HOLD = 0.4
/** How near one must stand to what one lets go, or shakes. A leaf is tossed. */
const TOUCH = 48
const TOSS = 95
/** Never longer than this in all, before the small one's own try and with it. */
export const PASS_MAX = 65
export const AGAIN_MAX = 25
/** With nothing to say, they look at the sky for so long. */
const SKY = 2.2
/** They sit this far apart as they talk. */
const SIDE = 24
/** How high it hops as it falls over, how fast it goes backwards, and how long it lies there. */
const TOPPLE = 9
const TOPPLE_V = 34
const ON_BACK = 0.9

export function freshPass(id: ShowId, ctx: ShowCtx, little: Shy): Pass | null {
  const plan = passFits(id, ctx) ? planPass(id, ctx) : null
  return plan && { id, ctx, plan, i: 0, t: 0, age: 0, phase: 'try', mine: [], line: null, small: embody(little), hops: 0, over: 0, fall: 0 }
}

/** It ends here, from the inside or because something higher wants a body: what is left to do then. */
export function endPass(p: Pass): PassEvent[] {
  if (p.phase === 'done') return []
  const out: PassEvent[] = [{ kind: 'over', told: p.line !== null }]
  // Cut short in the middle of the sentence, that goes away as well.
  if (p.line !== null && p.phase === 'talk') out.unshift({ kind: 'say', line: '' })
  p.phase = 'done'
  p.over = 0
  return out
}

/** One step for both of them. The small one is not stepped by `stepLittle` meanwhile, nor the kin by `stepLife`. */
export function stepPass(p: Pass, k: Life, little: Shy, h: number, w: PassWorld): PassEvent[] {
  const out: PassEvent[] = []
  if (p.phase === 'done') return out
  p.t += h
  p.age += h
  const over = () => void out.push(...endPass(p))
  // A child who goes off has missed nothing. The kin goes with them.
  if (w.thunder || distance(w.hero, k) > PASS_NEAR || p.age > (p.phase === 'try' ? PASS_MAX : PASS_MAX + AGAIN_MAX)) over()
  else if (p.phase === 'talk') talk(p, k, h, w, out, over)
  else act(p, k, h, w, out, over)
  settleIn(little, p.small)
  return out
}

const rest = (b: Life, h: number, w: PassWorld, id?: Id) => {
  halt(b, h, w)
  gait(b, h, id, false)
}
const next = (p: Pass, k: Life, n = 1) => {
  p.i += n
  p.t = p.hops = p.fall = 0
  k.way = p.small.way = undefined
}
const mineOf = (p: Pass, w: PassWorld) => w.facts.filter((f) => p.mine.includes(f.id) && tagged(f, p.id))

function talk(p: Pass, k: Life, h: number, w: PassWorld, out: PassEvent[], over: () => void) {
  rest(k, h, w, w.kinId)
  rest(p.small, h, w)
  if (p.line === null) {
    if (p.t >= SKY) over()
    return
  }
  faceTo(k, p.small)
  faceTo(p.small, k)
  if (p.t < sayFor(p.line)) return
  const plan = planAgain(p.id, p.ctx)
  if (!plan) return over()
  out.push({ kind: 'say', line: '' })
  Object.assign(p, { plan, phase: 'again', i: 0, mine: [] })
  next(p, k, 0)
}

function act(p: Pass, k: Life, h: number, w: PassWorld, out: PassEvent[], over: () => void) {
  const now = p.plan[p.i]
  if (!now) {
    if (p.phase === 'again') out.push({ kind: 'proud' })
    return over()
  }
  // Being glad about its own try is for when that worked. If not, they leave it there, and nobody minds.
  if (p.phase === 'again' && now.who === 'both' && !mineOf(p, w).some((f) => f.kind === (p.id === 'show-rise' ? 'rose' : p.id === 'show-outside' ? 'floated' : 'landed')))
    return over()
  const s = now.step
  if (s.do === 'go') {
    // Two that have somewhere to go set off together.
    const then = p.plan[p.i + 1],
      with0 = then && then.who !== now.who && then.step.do === 'go' ? then.step : undefined,
      go = (who: PassStep['who'], to: Vec) => (who === 'kin' ? trot(k, to, h, { ...w, id: w.kinId }) : trot(p.small, to, h, w, SMALL_TROT)),
      there = go(now.who, s.to),
      other = with0 ? go(then.who, with0.to) : (rest(now.who === 'kin' ? p.small : k, h, w, now.who === 'kin' ? undefined : w.kinId), true)
    if ((there && other) || p.t > 14) next(p, k, with0 ? 2 : 1)
    return
  }
  if (s.do === 'meet') {
    // The small one sits to the side it is on. In a tight place on the other.
    const side = p.small.x < s.at.x ? -1 : 1,
      at = [side, -side].map((q) => ({ x: s.at.x + q * SIDE, y: s.at.y })).find((q) => w.open(q.x, q.y)) ?? s.at,
      a = trot(k, s.at, h, { ...w, id: w.kinId }),
      b = trot(p.small, at, h, w, SMALL_TROT)
    if ((a && b) || p.t > 6) next(p, k)
    return
  }
  const b = now.who === 'small' ? p.small : k,
    o = b === k ? p.small : k
  if (s.do === 'gape') return gape(p, k, h, w, out)
  rest(k, h, w, w.kinId)
  rest(p.small, h, w)
  /** A body of this run that is still on its way. */
  const flying = p.mine.map((n) => w.body?.(n)).find((q) => q)
  for (const q of [k, p.small]) if (flying) faceTo(q, flying)
  switch (s.do) {
    case 'look':
      faceTo(b, s.at === 'other' ? o : s.at === 'hero' ? w.hero : s.at)
      faceTo(o, b)
      if (p.t >= s.s) next(p, k)
      return
    case 'hop':
      if (k.hop > 0 || p.small.hop > 0 || k.vz !== 0 || p.small.vz !== 0) return
      if (p.hops++ >= s.n) return next(p, k)
      if (now.who !== 'small') jump(k, 8)
      if (now.who !== 'kin') jump(p.small, 9)
      return
    case 'drop':
    case 'shake': {
      faceTo(b, s.at)
      if (distance(b, s.at) > (s.do === 'drop' && s.what === 'leaf' ? TOSS : TOUCH)) return over()
      if (p.t < HOLD) return
      const first = !p.plan.slice(0, p.i).some((q) => q.step.do === 'drop')
      // Over the rock it is the second seed that needs a lull, and a good one.
      if (s.do === 'drop' && w.fair && p.t < (first || p.id === 'show-rise' ? LULL : LULL_AGAIN) && !w.fair(s, first)) return
      jump(b, 6)
      out.push(
        s.do === 'shake'
          ? { kind: 'shake', at: { x: s.at.x, y: s.at.y }, tag: s.tag }
          : { kind: 'drop', what: s.what, at: { x: s.at.x, y: s.at.y }, h: s.h, tag: s.tag },
      )
      next(p, k)
      // The second leaf goes with the first.
      if (s.do === 'drop' && s.what === 'leaf' && p.plan[p.i]?.step.do === 'drop') p.t = HOLD
      return
    }
    case 'until': {
      const facts = mineOf(p, w).filter((f) => tagged(f, s.tag)),
        got = facts.filter((f) => settles(s.fact, f.kind)).length,
        // The one over the rock came down without having gone up: there is no more to wait for.
        fell = s.fact === 'rose' && facts.some((f) => f.kind === 'landed')
      if (got < s.count && !fell && p.t < s.timeout) return
      return next(p, k)
    }
    case 'say': {
      const line = passLine(p.id, w.known, mineOf(p, w))
      p.line = line
      p.phase = 'talk'
      p.t = 0
      if (line !== null) out.push({ kind: 'say', line }, { kind: 'told', id: p.id })
      return
    }
    default:
      return next(p, k)
  }
}

/** Its nose follows the seed, up and up and over: a real hop backwards, and it lands on its back. */
function gape(p: Pass, k: Life, h: number, w: PassWorld, out: PassEvent[]) {
  const s = p.small
  rest(k, h, w, w.kinId)
  if (!mineOf(p, w).some((f) => f.kind === 'rose')) {
    rest(s, h, w)
    return next(p, k)
  }
  const air = hopTime(TOPPLE)
  if (p.fall === 0) {
    rest(s, h, w)
    p.over = Math.min(0.2, p.t * 0.25)
    if (p.t < 0.8) return
    p.fall = 1
    p.t = 0
    s.vz = 0
    jump(s, TOPPLE)
  }
  if (p.fall === 1) {
    // In the air nothing steers it.
    const x = s.x - s.face * TOPPLE_V * h
    if (w.open(x, s.y)) s.x = x
    gait(s, h, undefined, false)
    p.over = Math.min(1, 0.2 + (0.8 * p.t) / air)
    if (s.hop > 0) return
    p.fall = 2
    p.t = 0
    p.over = 1
    out.push({ kind: 'toppled', at: { x: s.x, y: s.y } })
    return
  }
  rest(s, h, w)
  if (p.t < ON_BACK) return
  if (p.fall === 2) {
    p.fall = 3
    jump(s, TOPPLE)
  }
  p.over = Math.max(0, 1 - (p.t - ON_BACK) / air)
  if (p.over <= 0 && s.hop <= 0) {
    p.over = 0
    next(p, k)
  }
}
