import { companion, ids, species, type Game, type Id } from '../src/game'
import { freshLiving } from '../src/living/state'
import { oldStart } from './old-start'
import { startCalm, startEvent, type StartOpts, type EventKind } from '../src/field/sim'
import { SIZE, cellAt } from '../src/field/surfaces'
import type { Moment, Point } from '../src/field/types'

export const SEED = 7
export const RIVER: Point = { x: 129, y: 0 }
export const MORNING = 540
export const NIGHT = 120

export function game(team: Id[], t = MORNING, at: Point = RIVER, mastery = 3, level?: number): Game {
  const g = oldStart(at)
  g.team = team.map((id) => {
    const m = companion(id)
    m.mastery = mastery
    if (level) {
      m.level = level
      m.hp = 18 + level * 3
    }
    return m
  })
  g.lead = team[0]
  g.living = freshLiving(SEED)
  g.living.t = t
  return g
}
export const wildKin = (id: Id) => companion(id)

/** A fight on empty, flat, dry, still ground so one reaction can be tested alone. */
export function blank(f: Moment, sky: Partial<Moment['sky']> = {}) {
  const g = f.grid
  for (let i = 0; i < SIZE; i++) {
    g.ground[i] = 'bare'
    g.timer[i] = 0
    g.charge[i] = 0
    g.air[i] = 'none'
    g.airT[i] = 0
    g.soil[i] = 'dirt'
    g.downX[i] = 0
    g.downY[i] = 0
    g.slope[i] = 0
  }
  f.sky = { ...f.sky, rain: 0, fog: false, thunder: false, sunny: true, cover: 0.1, sunElevation: 40, night: false, windSpeed: 0, windFrom: 270, air: 15, dewGap: 8, ...sky }
  f.events = []
  f.windups = []
  f.told = {}
}
export function set(f: Moment, p: Point, kind: Moment['grid']['ground'][number], timer = 0) {
  const i = cellAt(f.grid, p)
  f.grid.ground[i] = kind
  f.grid.timer[i] = timer
  return i
}
export function calmMoment(team: Id[], wild: Id, opts: StartOpts = {}, t = MORNING): Moment {
  const g = game(team, t)
  const f = startCalm(g, wildKin(wild), g.position, { force: true, need: 'hot', ...opts })
  if (!f) throw new Error('no calm')
  return f
}
export function eventMoment(team: Id[], kind: EventKind, opts: StartOpts = {}, t = MORNING): Moment {
  const g = game(team, t)
  // The physics tests measure what this team alone does, so no wild helper comes unless a test asks for one.
  const f = startEvent(g, kind, g.position, { force: true, guest: false, ...opts })
  if (!f) throw new Error('no event ' + kind)
  return f
}
export { ids, species }
