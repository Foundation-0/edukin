/**
 * Playtest presets for battles in the valley: `#playtest=<preset>` on the address starts a separate game, kept under
 * its own storage key, with all six companions on the team at level 8 with every move, the clock held at the
 * preset's minute (seed 7), the hero on the preset's spot and a wild one close by to tap. The real save is never
 * read, written or touched while a playtest game is on. Works in the production build.
 */
import { join, maxHp, newGame, setSaveKey, ids, type Game, type Id } from './game'
import { freshCuriosity } from './curiosity/state'
import { freshLiving } from './living/state'
import type { Point } from './curiosity/types'
import type { Need } from './field/types'
import { TAUGHT_IDS } from './field/save'

export const PLAYTEST_KEY = 'edumon.playtest.v1'
export const PLAYTEST_SEED = 7

export interface Preset {
  id: string
  /** What it shows, in plain words, for the README and the badge. */
  about: string
  at: Point
  /** Game minute the clock is held at. */
  t: number
  foe: Id
  /**
   * A kin moment with a team of three at level 8. A calm starts at once beside the player. A valley event is brewing
   * with its sign up and the arrow on, and the player stands about 350 units from its place, so the tester walks in.
   */
  moment?: MomentSetup
  /** The team when there is no moment (default: all six). */
  team?: Id[]
  /** A fresh save: the moment guide has taught nothing, so the first calm is the guided one. */
  fresh?: boolean
}

export interface MomentSetup {
  kind: 'fire' | 'flood' | 'frost' | 'calm'
  /** Calm: the trouble, and which wild kin is in it. */
  need?: Need
  wild?: Id
  /** The three kin on the team. */
  team: Id[]
}

export const PRESETS: Preset[] = [
  { id: 'river', about: 'Water moves on the river bank, at night under the stars', at: { x: 129, y: 0 }, t: 120, foe: 'stone' },
  { id: 'rainbow', about: 'Rainbow Arc: the river bank with the Sun low behind you', at: { x: 129, y: 0 }, t: 540, foe: 'stone' },
  { id: 'summit', about: 'Wind and rock moves on the summit', at: { x: -260, y: -860 }, t: 720, foe: 'volt' },
  { id: 'lodestone', about: 'Lodestone Pull: spark and earth by the magnet rock', at: { x: -470, y: -40 }, t: 720, foe: 'dew' },
  { id: 'coast', about: 'Moon Tide on the coast path', at: { x: 420, y: 880 }, t: 210, foe: 'volt' },
  { id: 'storm', about: 'A thunderstorm with the river running high', at: { x: 129, y: 0 }, t: 156390, foe: 'stone', team: ['pip', 'luna', 'stone', 'ember', 'dew', 'volt'] },
  { id: 'night', about: 'Frost Lace: a clear cold night with the Moon up', at: { x: 129, y: 0 }, t: 240, foe: 'stone' },
  // Kin moments. Each minute is a real one of the playtest valley (seed 7): its sky allows the moment by the same rules
  // as the main game, at the event's own place (see field/places).
  { id: 'fire', about: 'Smoke over the heath on a dry, breezy afternoon: walk there to meet the fire, heading for the beehives', at: { x: -880, y: -330 }, t: 123260, foe: 'dew', moment: { kind: 'fire', team: ['dew', 'stone', 'pip'] } },
  { id: 'flood', about: 'The river running high at Willow Banks: walk there to keep it off the willow nests', at: { x: 290, y: 10 }, t: 120420, foe: 'stone', moment: { kind: 'flood', team: ['stone', 'pip', 'dew'] } },
  { id: 'frost', about: 'A frost night in the Reed Pond hollow: walk there to save the willow cuttings', at: { x: -356, y: 500 }, t: 15960, foe: 'stone', moment: { kind: 'frost', team: ['pip', 'dew', 'ember'] } },
  { id: 'first', about: 'A fresh game: walk up to the hot Spriglet for the guided first moment', at: { x: 129, y: 0 }, t: 252900, foe: 'pip', team: ['dew', 'pip'], fresh: true },
  { id: 'calm-hot', about: 'Calm a Cindrift that is overheated in the Sun', at: { x: 129, y: 0 }, t: 252900, foe: 'ember', moment: { kind: 'calm', need: 'hot', wild: 'ember', team: ['dew', 'pip', 'luna'] } },
  { id: 'calm-fog', about: 'Calm a Zipfinch lost in the fog', at: { x: 129, y: 0 }, t: 7740, foe: 'volt', moment: { kind: 'calm', need: 'fog', wild: 'volt', team: ['luna', 'pip', 'stone'] } },
  { id: 'calm-mud', about: 'Calm a Rillip stuck in the mud', at: { x: 129, y: 0 }, t: 13700, foe: 'dew', moment: { kind: 'calm', need: 'mud', wild: 'dew', team: ['stone', 'pip', 'ember'] } },
  { id: 'calm-fright', about: 'Calm a Zipfinch frightened by the thunder', at: { x: 129, y: 0 }, t: 156390, foe: 'volt', moment: { kind: 'calm', need: 'fright', wild: 'volt', team: ['luna', 'stone', 'pip'] } },
]

export interface Playtest {
  preset: Preset
}

/** The preset named by the address, if any. */
export function playtestFrom(hash: string): Preset | null {
  const m = /[#&]playtest=([a-z-]+)/.exec(hash)
  return (m && PRESETS.find((p) => p.id === m[1])) || null
}

/** Switches saving to the playtest key. Call before the real save would be read. */
export function enterPlaytest() {
  setSaveKey(PLAYTEST_KEY)
}

/** A fresh game for the preset: everyone emerged and on the team, level 8, every move. */
export function playtestGame(p: Preset): Game {
  const g = newGame(p.at)
  g.curiosity = freshCuriosity()
  g.living = freshLiving(PLAYTEST_SEED)
  g.living.t = p.t
  for (const id of p.moment ? p.moment.team : (p.team ?? ids)) {
    const m = join(g, id, 0)
    m.level = Math.max(m.level, 8)
    m.mastery = 3
    m.hp = maxHp(m)
  }
  g.lead = p.moment ? p.moment.team[0] : (p.team?.[0] ?? 'pip')
  // Every preset but `first` marks the guide done, so the full controls show and can be tested.
  if (!p.fresh) g.taught = [...TAUGHT_IDS]
  return g
}

/** The badge that says this is a playtest game, with a button back to the real save. */
export function showPlaytestBadge(p: Preset) {
  const el = document.createElement('div')
  el.className = 'playtest-badge'
  el.setAttribute('role', 'region')
  el.setAttribute('aria-label', 'Playtest')
  el.innerHTML = `<b>Playtest</b><span>${p.id}</span><button type="button">Leave</button>`
  el.querySelector('button')!.addEventListener('click', () => {
    // Back to the real save: no hash, fresh load.
    location.replace(location.pathname + location.search)
  })
  document.body.append(el)
}
