import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../src/game'
import { distance, river, riverWidth, type Point } from '../src/land'
import { freshLiving } from '../src/living/state'
import { eventLog, type Fact } from '../src/physics/log'
import { mulberry32 } from '../src/physics/num'
import { SHOW_FIRST_AFTER, SHOW_GAP, SHOW_IDS, shelterSpots, type ShowId } from '../src/physics/shows'
import { H } from '../src/physics/units'
import { restorePlay } from '../src/play/save'
import type { AskRow } from '../src/play/show'
import { createPlayView, type PlayEnv, type PlayHooks } from '../src/play/view'
import { bend, dry, inSight, obstacles, ROCKS, route, valley } from './valley-fields'

// The companion's own small experiments on the map the child walks on: its trees, rocks and river, in the almanac's own
// weather. The kin thinks a try through before it wonders, so what it means to show has to come out.

/** Dry days from spring to autumn, near noon, the same ones each time. */
function days(n: number) {
  const r = mulberry32(11),
    out: { seed: number; minute: number }[] = []
  while (out.length < n) {
    const seed = Math.floor(r() * 1e6),
      minute = Math.floor(100 + r() * 180) * 1440 + 700 + Math.floor(r() * 240),
      { weather } = valley(seed, minute).sky
    if (!weather.rain && !weather.fog) out.push({ seed, minute })
  }
  return out
}

const HERS = { t: 0, id: 0, what: 'seed', by: 'hero', x: 0, y: 0 } as const
/** What the child's own play has met, for each show. */
const EARN: Record<ShowId, Fact> = {
  'show-downwind': { ...HERS, kind: 'landed', far: 60 },
  'show-lee': { ...HERS, kind: 'released', wind: 0.5, open: 4 },
  'show-rise': { ...HERS, kind: 'rose', up: 9 },
  'show-outside': { ...HERS, kind: 'splashed', what: 'pebble' },
}

/** One day in the valley, and a child with a companion in it. */
function day(o: { seed: number; minute: number }) {
  const v = valley(o.seed, o.minute),
    trees = obstacles(v.sky.dayOfYear).filter((s) => s.kind === 'tree'),
    g = Object.assign(newGame({ x: 0, y: 0 }), { living: freshLiving(o.seed), play: restorePlay(undefined) }) as PlayHooks['game']
  g.living.t = o.minute
  g.play.firsts['first-friend'] = 1
  g.team.push({ ...(g.team[0] ?? {}), id: 'pip' } as (typeof g.team)[number])
  let row: AskRow | null = null
  const view = createPlayView({
    game: g,
    persist: () => {},
    sound: () => {},
    befriended: () => {},
    first: () => {},
    choices: (r) => (row = r),
  })
  const env: PlayEnv = {
    hero: { x: 0, y: 0 },
    moving: false,
    facing: 'down',
    sky: v.sky,
    wall: 0,
    sim: 0,
    fields: v.at(() => env.sim),
    log: eventLog(),
    cam: { x: 0, y: 0 },
    w: 580,
    h: 400,
    wet: 0,
    dewy: 0,
    reduced: true,
    open: dry,
    clear: inSight,
    lead: 'pip',
    partner: { x: -32, y: 0 },
    hold: false,
    ground: { trees, rocks: ROCKS, curve: bend, clear: inSight, route, ahead: (clock) => v.at(clock) },
  }
  const show = () => view.debug.state().show
  const step = () => {
    env.sim += H
    env.wall += H
    env.cam = { x: env.hero.x - env.w / 2, y: env.hero.y - env.h / 2 }
    view.step(H, env)
    const at = view.partner()
    if (at) env.partner = { x: at.x, y: at.y }
  }
  let way: Point[] = [],
    look = 0
  /** The child goes along with the kin, a little behind it. */
  function follow() {
    const { hero } = env,
      kin = env.partner
    env.moving = false
    if (distance(kin, hero) < (way.length ? 50 : 90)) way = []
    else if (!way.length && env.sim > look) {
      look = env.sim + 0.5
      way = route(hero, kin)
    }
    while (way.length && distance(way[0], hero) < 3) way.shift()
    if (!way.length) return
    const k = Math.min(1, (110 * H) / distance(way[0], hero))
    env.hero = { x: hero.x + (way[0].x - hero.x) * k, y: hero.y + (way[0].y - hero.y) * k }
    env.moving = true
  }
  return {
    v,
    trees,
    /** The kin takes its time to look down the whole river. */
    lookRound: () => {
      for (let i = 0; i < 25 / H; i++) step()
    },
    /**
     * The child is somewhere, and its own play has earned this show and no other. Does the kin begin to wonder? `now`: it
     * thinks of all the places in reach at once, and not of a few at a time.
     */
    offered(id: ShowId, hero: Point, now = false): boolean {
      view.hush()
      row = null
      way = []
      g.play.blown = {}
      g.play.shown = SHOW_IDS.filter((x) => x !== id)
      env.hero = hero
      env.moving = false
      env.partner = [32, -32, 0].map((d) => ({ x: hero.x + d, y: hero.y })).find((p) => dry(p.x, p.y))!
      env.sim += SHOW_FIRST_AFTER + SHOW_GAP
      if (now) return view.show(id, env)
      for (let i = 0; i < 2; i++) env.log.push({ ...EARN[id], t: env.sim })
      for (let i = 0; i < 9 / H && !show(); i++) step()
      return !!show()
    },
    /** The child says yes some seconds later and comes along. Did it come out so that there is a reason to ask for? */
    watched(after: number): boolean {
      for (let i = 0; i < after / H; i++) step()
      view.answer(env)
      for (let i = 0; i < 120 / H && show(); i++) {
        follow()
        step()
        if (row || show()?.phase === 'predict') return true
      }
      return false
    },
  }
}

test('real map: a show that is offered shows what it is meant to, nearly every time', (t) => {
  const r = mulberry32(5),
    score = Object.fromEntries(SHOW_IDS.map((id) => [id, { offered: 0, shown: 0 }])),
    seen = (at: () => Point) => {
      for (;;) {
        const p = at()
        if (inSight(p.x, p.y)) return p
      }
    },
    /** Somewhere near one of these. */
    by = (list: readonly Point[]) =>
      seen(() => {
        const p = list[Math.floor(r() * list.length)]
        return { x: p.x + (r() - 0.5) * 200, y: p.y + (r() - 0.5) * 200 }
      })
  const go = (d: ReturnType<typeof day>, id: ShowId, hero: Point, now = false) => {
    if (!d.offered(id, hero, now)) return
    score[id].offered++
    if (d.watched(r() * 6)) score[id].shown++
  }
  for (const [n, at] of days(50).entries()) {
    const d = day(at)
    // Few trees both break the wind and leave the spots beside and behind them in plain sight. On many days none does.
    const air = d.v.at(() => 100),
      speed = (w: Point) => Math.hypot(w.x, w.y),
      screens = d.trees.filter((s) =>
        ([1, -1] as const).some((side) => {
          const { open, lee } = shelterSpots(s, d.v.down, side)
          return (
            inSight(lee.x, lee.y) &&
            inSight(open.x, open.y) &&
            speed(air.wind(lee.x, lee.y, 2)) < 0.5 * speed(air.wind(open.x, open.y, 2))
          )
        }),
      )
    for (let k = 0; k < 20 && screens.length; k++) go(d, 'show-lee', by(screens), true)
    if (n >= 26) continue
    d.lookRound()
    for (let k = 0; k < 2; k++) {
      go(d, 'show-downwind', seen(() => ({ x: (r() - 0.5) * 2200, y: (r() - 0.5) * 1700 })))
      go(d, 'show-rise', by(ROCKS))
    }
    go(
      d,
      'show-outside',
      seen(() => {
        const y = -650 + r() * 1450
        return { x: river(y) + (r() < 0.5 ? -1 : 1) * (riverWidth(y) + 14 + r() * 60), y }
      }),
    )
  }
  const told = JSON.stringify(score),
    sum = (k: 'offered' | 'shown') => Object.values(score).reduce((n, s) => n + s[k], 0)
  assert.ok(score['show-downwind'].offered >= 15 && score['show-outside'].offered >= 13, told)
  assert.ok(score['show-lee'].offered >= 5 && score['show-rise'].offered >= 8, told)
  assert.ok(sum('shown') >= 0.9 * sum('offered'), told)
  for (const s of Object.values(score)) assert.ok(s.shown >= 0.8 * s.offered, told)
  t.diagnostic(told)
})
