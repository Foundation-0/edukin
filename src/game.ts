import { ALPHA } from './flags'
import { trailEffect, type Trail } from './trail'
import { restoreNotes, type Entry } from './notes-save'
import { practiceRoute, restorePractice } from './route-science'
import { restoreBeds, type BeanBeds } from './bean-model'
import { jobIds, qualified, type JobId } from './skills'
import { restoreSky, type Sky } from './sky/state'
import type { InstrumentId, Living } from './living/types'
import type { Curiosity, MoveFactor, Place, PlaceId } from './curiosity/types'
import { freshCuriosity, restoreCuriosity } from './curiosity/state'
import { canEvolve } from './curiosity/emergence'
import { moveFactor } from './curiosity/conditions'
import { heightAt, placeAt } from './curiosity/geography'
import { restoreLiving } from './living/state'
import { earnedOrigins, orbCapacity, type DiscoveryId } from './origin-rules'
import { earnedGarden, type ChildId } from './breeding'
import { lessons } from './lessons'
import {
  berryHealing,
  earnedProjects,
  guard,
  projectState,
  rank,
  skillNames,
} from './fieldwork'
import { projects } from './projects'
import type { FieldState } from './clash/types'
import { restoreField } from './clash/engine'
import { restoreTogether } from './clash/combos'
import type { Moment, Noticing, Party } from './field/types'
import type { ValleyState } from './field/places'
import { restoreExplained, type Explained } from './field/teach'
import { restoreLook, type Look } from './look'
import { closeOff, fillIn, mend, mendBook } from './rescue'
import { restoreCalmed, restoreMoment, restoreNoticing, restoreParty, restoreReactions, restoreTaught, restoreValley } from './field/save'
import type { Play } from './play/types'
import { restorePlay } from './play/save'
import { restoreLinked, restoreSightings, type Sighting } from './patterns/save'

export type Id = 'pip' | 'ember' | 'dew' | 'volt' | 'stone' | 'luna'
export const ids: Id[] = ['pip', 'ember', 'dew', 'volt', 'stone', 'luna']
type Species = {
  name: string
  evolution: string
  domain: string
  element: string
  level: number
  moves: [string, string, string, string]
}
export const species: Record<Id, Species> = {
  pip: {
    name: 'Spriglet',
    evolution: 'Canopine',
    domain: 'Botany',
    element: 'Leaf',
    level: 5,
    moves: ['Tail Sweep', 'Sun Sip', 'Twin Leaves', 'Sugar Rush'],
  },
  ember: {
    name: 'Cindrift',
    evolution: 'Pyrocrest',
    domain: 'Heat transfer',
    element: 'Fire',
    level: 5,
    moves: ['Ember Flick', 'Heat Tap', 'Thermal Lift', 'Solar Flare'],
  },
  dew: {
    name: 'Rillip',
    evolution: 'Rainelle',
    domain: 'Water cycle',
    element: 'Water',
    level: 4,
    moves: ['Splash Kick', 'Vapor Veil', 'Cloud Cover', 'Flash Flood'],
  },
  volt: {
    name: 'Zipfinch',
    evolution: 'Voltalon',
    domain: 'Electricity & magnetism',
    element: 'Spark',
    level: 6,
    moves: ['Beak Zap', 'Open Circuit', 'Magnet Lift', 'Coil Surge'],
  },
  stone: {
    name: 'Shardle',
    evolution: 'Geodane',
    domain: 'Rock cycle',
    element: 'Rock',
    level: 6,
    moves: ['Pebble Roll', 'Lava Drop', 'Sand Shield', 'Marble Crush'],
  },
  luna: {
    name: 'Horolune',
    evolution: 'Aeonwing',
    domain: 'Time & gravity',
    element: 'Cosmic',
    level: 8,
    moves: ['Star Dust', 'Peak Pulse', 'Slow Time', 'Orbit Shift'],
  },
}

export type Mon = {
  id: Id
  level: number
  xp: number
  hp: number
  mastery: number
  battles: number
  /** Grown into its second form. Set once, when it has done its lessons and the player found a pattern in its domain. */
  evolved?: boolean
}
export type Battle = {
  foe: Mon
  turn: number
  participants: Id[]
  log: string
  fromProject?: string
  /** Battles in the valley: the ring on the ground. Absent in old saves and in the old fight() path. */
  field?: FieldState
}
export type Game = {
  /** How the player's explorer looks. A save from before the creator has none and keeps the classic explorer. */
  look?: Look
  applied?: string[]
  notes?: Entry[]
  beds?: BeanBeds
  contracts?: JobId[]
  sky?: Sky
  living?: Living
  /** Curious Valley: which companions have emerged, wonders seen, map explored. Restored by curiosity/state. */
  curiosity?: Curiosity
  /** Games begun in the Curious Valley find their instruments in the world; lessons grant none. Old saves lack it. */
  findKit?: boolean
  /** Tools picked up before the first kin, whose question is still to be asked (see main-found.ts). Strictly restored. */
  unasked?: InstrumentId[]
  team: Mon[]
  lead: Id
  position: { x: number; y: number }
  audio: boolean
  /** Music on or off, separately from sound. Absent in older saves, which means on. */
  music?: boolean
  bag: { berries: number; orbs: number }
  battle: Battle | null
  wins: number
  completedProjects: string[]
  garden: ChildId[]
  origins: DiscoveryId[]
  /** Together moves found so far (ids from clash/combos). Strictly restored: unknown ids are dropped. */
  together?: string[]
  /** Field rules (src/field): the moment in progress (a calm or a valley event), strictly restored. */
  moment?: Moment
  /** Valley events (src/field/valley): the game day of the last one and the one brewing. Strictly restored. */
  valley?: ValleyState
  /** Reactions found so far (ids from field/surfaces REACTIONS). Strictly restored: unknown ids are dropped. */
  reactions?: string[]
  /** Right answers per concept in noticing puzzles. Strictly restored. */
  noticing?: Noticing
  /** Team setup: who comes out, tempers, held things. Strictly restored. */
  party?: Party
  /** Wild kin calmed so far (the Kin book). Strictly restored. */
  calmed?: Id[]
  /** What the moment guide has taught so far (see field/guide.ts). Strictly restored; absent means nothing yet. */
  taught?: string[]
  /** What the child explained to a kin: one entry per right pick (see field/teach.ts). Strictly restored. */
  explained?: Explained[]
  /** Play in the valley (src/play): clocks blown, plants sown, first times, the shy kin's trust. Strictly restored. */
  play?: Play
  /**
   * Companions whose evolution the player has watched. A companion that is evolved by the rules but not in this
   * list is still shown in its old form, glowing, until the player taps it and watches it grow. Strictly restored.
   */
  evolutionsSeen?: Id[]
  /** Where the player has met each shared pattern (src/patterns). Strictly restored: unknown or mismatched entries are dropped. */
  sightings?: Sighting[]
  /** Shared patterns the player has worked out are the same in two places (pattern ids from src/patterns/tags). Strictly restored. */
  linked?: string[]
}

/** The companion travelling with the player. Only call it when the team is not empty (see `hasCompanion`). */
export const active = (g: Game) => g.team.find((m) => m.id === g.lead)!
export const hasCompanion = (g: Game) => g.team.length > 0
export const evolved = (m: Mon) => m.mastery === 3 && m.evolved === true
/** The name by the rules: the evolved name as soon as the companion is evolved, whether or not it was watched. */
export const nameOf = (m: Mon) => (evolved(m) ? species[m.id].evolution : species[m.id].name)
// The game the screens belong to, so a picture or a name can ask what the player has seen without being handed it.
let bound: Game | undefined
export function bindGame(g: Game | undefined) {
  bound = g
}
/** Evolved by the rules, and its change has been watched (or the game predates watching). */
export function shownEvolved(m: Mon | Pick<Mon, 'id'>, g: Game | undefined = bound): boolean {
  if (!('mastery' in m) || !evolved(m)) return false
  return !g || g.evolutionsSeen === undefined || g.evolutionsSeen.includes(m.id)
}
/** The name the player has seen: the old name until the evolution has been watched. */
export const shownName = (m: Mon, g?: Game) => (shownEvolved(m, g) ? species[m.id].evolution : species[m.id].name)
/** The companion that evolved by the rules but has not been watched yet, if any. The lead goes first. */
export function awaitingEvolution(g: Game): Mon | undefined {
  const waiting = g.team.filter((m) => evolved(m) && !shownEvolved(m, g))
  return waiting.find((m) => m.id === g.lead) ?? waiting[0]
}
/** The player watched this evolution. Returns whether anything changed. */
export function markEvolutionSeen(g: Game, id: Id): boolean {
  const seen = (g.evolutionsSeen ??= [])
  if (seen.includes(id)) return false
  seen.push(id)
  return true
}
/** Takes the rules' sentence about a growth out of a message, so the surprise is kept for the ceremony. */
export const withoutEvolution = (message: string) =>
  message.replace(/ ?[A-Z][a-z]+ evolved into [A-Z][a-z]+!/g, '').trim()
export const maxHp = (m: Mon) => 18 + m.level * 3 + (evolved(m) ? 10 : 0)
export const xpNeeded = (m: Mon) => 14 + m.level * 2
export const berryCapacity = (g?: Game) => (g?.contracts?.includes('grower') ? 4 : 3)
const supplies = (g?: Game) => ({ berries: berryCapacity(g), orbs: g ? orbCapacity(g) : 6 })

/** A fresh companion of a species at its starting level and full HP. */
export function companion(id: Id): Mon {
  const m = { id, level: species[id].level, xp: 0, hp: 0, mastery: 0, battles: 0 }
  m.hp = maxHp(m)
  return m
}

/**
 * A companion of this species joins the team (once). The first one to join leads. In a Curious Valley game the
 * species also counts as emerged at minute `t`, if it had not already.
 */
export function join(g: Game, id: Id, t = 0): Mon {
  const had = g.team.find((m) => m.id === id)
  if (had) return had
  const m = companion(id)
  if (!g.team.some((x) => x.id === g.lead)) g.lead = id
  g.team.push(m)
  if (g.curiosity && g.curiosity.emerged[id] === undefined) g.curiosity.emerged[id] = t
  return m
}

/**
 * Evolves every companion that is ready by the understanding rule (`canEvolve`: explained two things to it and linked a
 * pattern, or three lessons and a pattern found in its domain). Returns the ones that changed, with a message each.
 */
export function evolveReady(g: Game): { mon: Mon; message: string }[] {
  const changed: { mon: Mon; message: string }[] = []
  for (const m of g.team) {
    if (evolved(m) || !canEvolve(g, m.id).ok) continue
    const oldName = nameOf(m),
      oldMax = maxHp(m)
    // Evolving by understanding does not wait for the lessons: they count as learned.
    m.mastery = 3
    m.evolved = true
    if (m.hp > 0) m.hp += maxHp(m) - oldMax
    changed.push({ mon: m, message: oldName + ' evolved into ' + nameOf(m) + '!' })
  }
  return changed
}

/** New games start with no companion: the first one emerges from what the player notices. */
export function newGame(position = { x: 0, y: 0 }): Game {
  return {
    curiosity: freshCuriosity(),
    findKit: true,
    team: [],
    lead: 'pip',
    position: { ...position },
    audio: true,
    bag: supplies(),
    battle: null,
    wins: 0,
    completedProjects: [],
    garden: [],
    origins: [],
    evolutionsSeen: [],
  }
}

export function guidance(m: Mon, g?: Game) {
  if (evolved(m)) return 'Evolved! Review any prediction or keep battling for XP.'
  if (m.mastery === 3)
    return g ? canEvolve(g, m.id).why : 'Find a pattern in its part of the valley, and it will grow.'
  return 'Learn ' + lessons[m.id][m.mastery].title + ' to unlock ' + species[m.id].moves[m.mastery + 1] + '.'
}

// Preview and resolution share a single calculation. A summary without a
// battle shows base damage and describes the condition for the bonus.
export function signature(id: Id, b?: Battle | null) {
  const bigHit = b != null && b.turn % 3 === 2
  const charge = Math.min(2, (b?.turn ?? 1) - 1)
  switch (id) {
    case 'pip':
      return { hint: 'Heal 6 HP', boost: 0, self: 6 }
    case 'ember':
      return { hint: '+12 vs full HP', boost: b && b.foe.hp === maxHp(b.foe) ? 12 : 0, reason: 'full HP' }
    case 'dew':
      return { hint: 'Allies +4 HP', boost: 0, allies: 4 }
    case 'volt':
      return { hint: '+6/turn, max +12', boost: 6 * charge, reason: 'coil charge' }
    case 'stone':
      return { hint: '+12 vs big hit', boost: bigHit ? 12 : 0, reason: 'pressure' }
    case 'luna':
      return { hint: 'Dodge big hits', boost: 3, dodge: bigHit }
  }
}

/** Where a battle happens: the player's spot, with its height. */
export function battlePlace(g: Game): Place {
  const { x, y } = g.position
  return { x, y, altitude: Math.max(0, heightAt(x, y)) }
}

/** The look of the battle backdrop. Each one is drawn to fit the part of the valley where the meeting happens. */
export type Backdrop = 'meadow' | 'heath' | 'wood' | 'water' | 'falls' | 'cave' | 'mill' | 'summit' | 'grove'
const backdrops: Record<PlaceId, Backdrop> = {
  'echo-cave': 'cave',
  waterfall: 'falls',
  'ridge-summit': 'summit',
  'stepping-stones': 'water',
  'old-mill': 'mill',
  'reed-pond': 'water',
  'coast-path': 'water',
  'old-wood': 'wood',
  heath: 'heath',
  'starfall-ridge': 'summit',
  'crystal-grove': 'grove',
  'willow-banks': 'water',
  'amber-orchard': 'meadow',
  'sunleaf-meadow': 'meadow',
}
/** The backdrop for a place in the valley. */
export const backdropFor = (place: PlaceId): Backdrop => backdrops[place]
/** The backdrop for where the battle is happening, from the player's spot. */
export const battleBackdrop = (g: Game): Backdrop => backdropFor(placeAt(g.position))

/**
 * How today's real sky changes a move, at the battle place and the minute on the game clock. Null when the game
 * has no living world (then every move keeps its base power).
 */
export function factorOf(g: Game | undefined, id: Id, move: string): MoveFactor | null {
  if (!g?.living) return null
  return moveFactor(id, move, Math.floor(g.living.t), g.living.seed, battlePlace(g))
}
export const scaled = (damage: number, f: MoveFactor | null) => (f ? Math.max(1, Math.round(damage * f.factor)) : damage)

export type Move = { name: string; damage: number; hint: string; factor: MoveFactor | null }
/** The companion's known moves at base power, before the sky or the place changes them. */
export function baseMoves(m: Mon, b?: Battle | null, g?: Game): { name: string; damage: number; hint: string }[] {
  const power = Math.min(12, m.level) + (evolved(m) ? 2 : 0)
  const names = species[m.id].moves
  const special = signature(m.id, b)
  const bonus = g?.garden.length ?? 0
  const base = [
    { name: names[0], damage: power + 4 + bonus, hint: bonus ? 'Garden +' + bonus : 'Quick hit' },
    { name: names[1], damage: power + 7, hint: 'Big hit' },
    { name: names[2], damage: power + 2, hint: 'Blocks ' + guard(g) + ' damage' },
    { name: names[3], damage: power + 4 + special.boost, hint: special.hint },
  ].slice(0, m.mastery + 1)
  return base
}
/** Moves the companion knows. In a battle each one's damage follows the real sky (`factorOf`). */
export function moves(m: Mon, b?: Battle | null, g?: Game): Move[] {
  return baseMoves(m, b, g).map((mv) => {
    const factor = b ? factorOf(g, m.id, mv.name) : null
    return { ...mv, damage: scaled(mv.damage, factor), factor }
  })
}

// Each command returns its message even when the encounter just ended.
function say(g: Game, message: string) {
  if (g.battle) g.battle.log = message
  return message
}

/** Experience each kin gets for a finished field moment (the same small amount a project gives). */
export const FIELD_XP = 3

function grow(m: Mon, cause: 'lesson' | 'battle' | 'project') {
  const oldName = nameOf(m)
  const oldMax = maxHp(m)
  if (cause === 'lesson') m.mastery++
  if (cause === 'battle') m.battles++
  m.xp += { lesson: 6, battle: 18, project: FIELD_XP }[cause]
  const messages: string[] = []
  if (m.xp >= xpNeeded(m)) {
    m.xp -= xpNeeded(m)
    m.level++
    messages.push(oldName + ' reached level ' + m.level + '!')
  }
  if (oldName !== nameOf(m)) messages.push(oldName + ' evolved into ' + nameOf(m) + '!')
  if (m.hp > 0) m.hp += maxHp(m) - oldMax
  return messages
}

// A discovery in the field is shared: every teammate gains the same small amount a project gives.
export function fieldXp(g: Game) {
  return g.team.flatMap((m) => grow(m, 'project'))
}

export function answer(g: Game, id: Id, lessonIndex: number, choiceIndex: number) {
  const m = g.team.find((partner) => partner.id === id)
  const lesson = lessons[id]?.[lessonIndex]
  if (!m || !lesson || lessonIndex > m.mastery) return 'Complete the earlier predictions first.'
  if (choiceIndex !== lesson.answer) return 'Try another prediction. ' + lesson.why
  if (lessonIndex < m.mastery) return 'Correct! ' + lesson.why
  const growth = grow(m, 'lesson')
  const grown = evolveReady(g).map((x) => x.message)
  return say(g, [species[id].moves[m.mastery] + ' learned! +6 XP.', ...growth, ...grown].join(' '))
}

export function completeProject(
  g: Game,
  id: string,
  answers: readonly number[],
): {
  status: 'invalid' | 'locked' | 'wrong' | 'done' | 'earned'
  message: string
} {
  const project = projects.find((p) => p.id === id)
  if (!project) return { status: 'invalid', message: 'Choose a field project.' }
  const state = projectState(g, project)
  if (state === 'locked') return { status: state, message: 'Learn both partner lessons first.' }
  if (state === 'done') return { status: state, message: 'You already earned this rank.' }
  if (!Array.isArray(answers) || answers.length !== project.steps.length)
    return { status: 'invalid', message: 'Finish both steps first.' }
  for (const [i, step] of project.steps.entries()) {
    const choice = answers[i]
    if (!Number.isInteger(choice) || choice < 0 || choice >= step.choices.length)
      return { status: 'invalid', message: 'Choose an answer for each step.' }
    if (choice !== step.answer) return { status: 'wrong', message: step.hint }
  }
  g.completedProjects.push(id)
  const growth = project.needs.flatMap((need) =>
    grow(
      g.team.find((m) => m.id === need.id)!,
      'project',
    ),
  )
  const reward = skillNames[project.skill] + ' rank ' + rank(g, project.skill) + '! +3 XP each.'
  const grown = evolveReady(g).map((x) => x.message)
  return { status: 'earned', message: [reward, ...growth, ...grown].join(' ') }
}

/**
 * Whether a wild one of this species can be met. Battles need a companion. In a Curious Valley game a wild kind
 * is only met once it has emerged for the player (now they know what to look for). Saves without curiosity
 * data keep the old rule: Horolune wakes for three species.
 */
export function canEncounter(g: Game, id: Id) {
  if (!g.team.length) return false
  if (g.curiosity) return g.curiosity.emerged[id] !== undefined
  return id !== 'luna' || g.team.length >= 3
}

/** How a species that is not on the team yet comes to the player, in plain words. */
export function howToMeet(g: Game, id: Id) {
  // Nobody hears a kin's name before they meet it (behind #full the old pages list them all).
  if (g.curiosity && ALPHA) return 'Someone you have not met yet shows itself once you learn about its part of the valley.'
  if (g.curiosity) return species[id].name + ' shows itself once you learn about its part of the valley.'
  return canEncounter(g, id) ? species[id].name + ' is waiting to be met.' : 'Gather three companions to meet Horolune.'
}

export function encounter(g: Game, id: Id, fromProject?: string) {
  if (g.battle) return 'Finish this encounter first.'
  if (!g.team.length) return 'You need a companion beside you before you meet a wild one.'
  if (!canEncounter(g, id))
    return g.curiosity ? 'You have not noticed that one yet.' : 'Find three companions to meet Horolune.'
  const foe = companion(id)
  const log = 'Wild ' + nameOf(foe) + ' appeared!'
  g.battle = { foe, turn: 1, participants: [], log }
  if (fromProject && projects.some((p) => p.id === fromProject && p.needs.some((n) => n.id === id))) {
    g.battle.fromProject = fromProject
  }
  return log
}

function participate(g: Game) {
  const party = g.battle!.participants
  if (!party.includes(g.lead)) party.push(g.lead)
}

/** The wild one's move this turn: a strike, a big hit and a light tap in turn, each one of its own moves. */
export function foeMove(g: Game) {
  const b = g.battle
  if (!b) return null
  const k = (b.turn - 1) % 3
  const name = species[b.foe.id].moves[k]
  const factor = factorOf(g, b.foe.id, name)
  const base = b.foe.level + [1, 6, -2][k]
  return { kind: ['Strike', 'Big hit', 'Light tap'][k], name, base, damage: scaled(base, factor), factor }
}

function incoming(g: Game) {
  return foeMove(g)?.damage ?? 0
}

export function intent(g: Game) {
  const f = foeMove(g)
  if (!f) return ''
  return f.kind + ' · ' + f.damage + ' damage'
}

function respond(g: Game, message: string, shield = 0) {
  const b = g.battle!
  const m = active(g)
  const damage = Math.min(m.hp, Math.max(0, incoming(g) - shield))
  b.turn++
  m.hp -= damage
  if (m.hp > 0) return say(g, message + (damage ? ' Took ' + damage + ' damage.' : ' Hit blocked!'))
  const next = g.team.find((partner) => partner.hp > 0)
  if (next) {
    switchLead(g, next.id)
    return say(g, nameOf(m) + ' needs rest. Go, ' + nameOf(next) + '!')
  }
  return teamBreak(g)
}

/** Everyone is out of HP: the encounter ends, the team rests and is restored. */
export function teamBreak(g: Game) {
  g.battle = null
  for (const partner of g.team) partner.hp = maxHp(partner)
  return 'Your team took a break. HP restored. Try again when ready!'
}

export function finish(g: Game, message: string) {
  const { participants } = g.battle!
  g.battle = null
  g.wins++
  const growth = g.team.filter((m) => participants.includes(m.id)).flatMap((m) => grow(m, 'battle'))
  const healing = heal(active(g), (g.sky?.crew.length ?? 0) * 2)
  if (healing) growth.push('Sky crew restored ' + healing + ' HP.')
  growth.push(...evolveReady(g).map((x) => x.message))
  return [message, '+18 XP per participant.', ...growth].join(' ')
}

// A precision trail finishes with the companion's big hit once it knows one. Nothing leaves the wild one at 1 HP.
export function trailMove(g: Game) {
  return active(g).mastery > 0 ? 1 : 0
}

export function fight(g: Game, index: number, trail?: Trail) {
  const b = g.battle
  const m = active(g)
  const move = moves(m, b, g)[index]
  if (!b || !move) return 'Choose an available move in battle.'
  participate(g)
  const path = trailEffect(trail)
  if (trail?.insight && path.plus > 0) {
    const key = practiceRoute(g, m, b.turn)?.key
    if (key && !g.applied?.includes(key)) (g.applied ??= []).push(key)
  }
  const damage = Math.min(move.damage + path.plus, b.foe.hp)
  const effect = index === 3 ? signature(m.id, b) : null
  b.foe.hp -= damage
  // Only credit the part of a bonus that landed before the foe ran out of HP.
  const boost = effect ? scaled(effect.boost, move.factor) : 0
  const extra = effect?.reason && effect.boost ? Math.max(0, damage - (move.damage - boost)) : 0
  const bonus = extra ? ' (+' + extra + ' from ' + effect!.reason + ')' : ''
  let message = path.label + move.name + ' dealt ' + damage + bonus + '.'
  if (effect?.self) {
    const recovered = heal(m, effect.self)
    message += recovered ? ' Healed ' + recovered + ' HP.' : ' Already at full HP.'
  }
  if (effect?.allies) {
    let healed = 0
    for (const ally of g.team) if (ally !== m) healed += heal(ally, effect.allies)
    message += healed ? ' Allies gained ' + healed + ' HP.' : ' Allies at full HP.'
  }
  if (!b.foe.hp) return finish(g, (effect ? message + ' ' : '') + 'Victory over ' + nameOf(b.foe) + '!')
  if (path.evade || effect?.dodge) {
    b.turn++
    return say(g, message + (path.evade ? ' Dodged!' : ' Dodged the big hit!'))
  }
  return respond(g, message, index === 2 ? guard(g) : 0)
}

/**
 * Old engine path, kept only so older saves and tests can still add a companion by hand. No screen offers it:
 * companions now emerge from what the child learns (see curiosity/emergence).
 */
export function catchChance(g: Game) {
  const foe = g.battle?.foe
  if (!foe || g.team.some((m) => m.id === foe.id) || !g.bag.orbs) return 0
  const health = foe.hp / maxHp(foe)
  return health <= 0.4 ? 100 : Math.round(15 + (1 - health) * 100)
}

/** Old engine path, see `catchChance`. */
export function capture(g: Game, random = Math.random) {
  const foe = g.battle?.foe
  if (!foe) return 'Meet a wild companion first.'
  if (g.team.some((m) => m.id === foe.id)) return 'Already on your team. Win for XP!'
  if (!g.bag.orbs) return 'Nothing left to try with.'
  participate(g)
  const chance = catchChance(g)
  g.bag.orbs--
  if (random() * 100 >= chance) return respond(g, 'It slipped away! Lower its HP.')
  join(g, foe.id, g.living?.t ?? 0)
  return finish(g, 'Welcomed ' + nameOf(foe) + '!')
}

export function flee(g: Game) {
  g.battle = null
  return 'Got away safely.'
}

export function switchLead(g: Game, id: Id) {
  const m = g.team.find((partner) => partner.id === id)
  if (!m?.hp) return 'Restore HP before switching.'
  g.lead = id
  return say(g, 'Go, ' + nameOf(m) + '!')
}

export function rest(g: Game) {
  if (g.battle) return 'Finish this encounter first.'
  for (const m of g.team) m.hp = maxHp(m)
  const full = supplies(g)
  g.bag = { berries: Math.max(g.bag.berries, full.berries), orbs: Math.max(g.bag.orbs, full.orbs) }
  return 'Team healed! Berries refilled.'
}

export function heal(m: Mon, hp: number) {
  const amount = Math.min(hp, maxHp(m) - m.hp)
  m.hp += amount
  return amount
}

export function berry(g: Game, id = g.lead) {
  const m = g.team.find((partner) => partner.id === id)
  if (!m) return 'There is no companion to give it to yet.'
  if (!g.bag.berries) return 'Rest at the cottage for more berries.'
  if (m.hp === maxHp(m)) return 'HP is already full.'
  if (g.battle) participate(g)
  const amount = heal(m, berryHealing(g))
  g.bag.berries--
  const message = nameOf(m) + ' gained ' + amount + ' HP.'
  return g.battle ? respond(g, message) : message
}

let saveKey = 'edumon.save.v1'
/** Saves go under another key (a playtest game): the real save is then never read or written. */
export const setSaveKey = (key: string) => {
  saveKey = key
}
type Store = Pick<Storage, 'getItem' | 'setItem'>

function count(n: number) {
  return Number.isSafeInteger(n) && n >= 0
}

function validMon(m: Mon) {
  return (
    ids.includes(m?.id) &&
    count(m.level) &&
    m.level >= species[m.id].level &&
    count(m.mastery) &&
    m.mastery <= 3 &&
    count(m.battles) &&
    count(m.hp) &&
    m.hp <= maxHp(m) &&
    count(m.xp) &&
    m.xp < xpNeeded(m) &&
    (m.evolved === undefined || (typeof m.evolved === 'boolean' && (!m.evolved || m.mastery === 3)))
  )
}

function validGame(g: Game) {
  if (
    !Array.isArray(g?.team) ||
    !g.team.every(validMon) ||
    (g.team.length > 0 && !active(g)?.hp) ||
    (g.team.length === 0 && g.battle !== null) ||
    !ids.includes(g.lead) ||
    !Number.isFinite(g.position?.x) ||
    !Number.isFinite(g.position?.y) ||
    !count(g.bag?.orbs) ||
    !count(g.bag?.berries) ||
    typeof g.audio !== 'boolean' ||
    !count(g.wins)
  )
    return false
  return new Set(g.team.map((m) => m.id)).size === g.team.length && validBattle(g)
}

function validBattle(g: Game) {
  const owned = new Set(g.team.map((m) => m.id))
  const b = g.battle
  return (
    b === null ||
    (validMon(b?.foe) &&
      b.foe.hp > 0 &&
      count(b.turn) &&
      b.turn > 0 &&
      typeof b.log === 'string' &&
      Array.isArray(b.participants) &&
      b.participants.every((id) => owned.has(id)))
  )
}

/**
 * Which evolutions the player has watched. A save without the record (from before watching existed) counts every
 * companion that is already evolved as watched, so nobody gets a surprise replay. A damaged record keeps only
 * companions that are on the team, evolved and not repeated.
 */
export function restoreSeen(g: Pick<Game, 'team' | 'evolutionsSeen'>): Id[] {
  const grown = g.team.filter(evolved).map((m) => m.id)
  if (!Array.isArray(g.evolutionsSeen)) return grown
  const out: Id[] = []
  for (const id of g.evolutionsSeen) if (grown.includes(id) && !out.includes(id)) out.push(id)
  return out
}

/**
 * What happened to the save the last time it was read, for the one line the child is told:
 *  - `mended`: it opened, but a part of it could not be read: that part is from the visit before, or was left out;
 *  - `older`: it could not be opened, so the copy from the visit before is on;
 *  - `lost`: it could not be opened and there was no older copy.
 * In all three the save as it was is kept under its own key with `.rescue` after it.
 */
export type SaveNews = 'mended' | 'older' | 'lost' | undefined
let news: SaveNews
export const saveNews = () => news

/** Copies never get in the way of the game: with storage full or off there is simply no copy. */
function copy(storage: Store, name: string, raw: string) {
  try {
    const key = saveKey + name
    // A longer rescue holds more of the child's game, so a shorter one never takes its place.
    const had = storage.getItem(key)
    if (had === raw || (name === '.rescue' && had && had.length > raw.length)) return
    storage.setItem(key, raw)
  } catch {}
}

export function loadGame(store?: Store): Game | null {
  news = undefined
  try {
    const storage = store ?? localStorage
    const raw = storage.getItem(saveKey)
    if (!raw) return null
    const read = readGame(raw)
    if (read?.whole) {
      // This one is good: it is the copy to go back to if the next one is not.
      copy(storage, '.last', raw)
      return read.game
    }
    copy(storage, '.rescue', raw)
    const kept = storage.getItem(saveKey + '.last')
    const older = kept && kept !== raw ? readGame(kept)?.game : undefined
    // What can still be read is newer, so it wins unless kin are missing from it that the older copy has.
    if (read && !(read.cut && older && older.team.length > read.game.team.length)) {
      news = 'mended'
      // The parts that are gone come from the older copy. The next visit keeps this game as its copy, so what is
      // not put back now would be lost for good.
      return ((older && readGame(raw, older)) || read).game
    }
    news = older ? 'older' : 'lost'
    return older ?? null
  } catch {
    return null
  }
}

/**
 * The game of the visit before without what was only true then. A battle or a moment is over, a frost or a flood has
 * passed, the airship has landed, and a tool that was still to be asked about may have had its question.
 */
const settled = (older: Game): Game => ({
  ...older,
  battle: null,
  moment: undefined,
  unasked: undefined,
  valley: older.valley && { ...older.valley, brewing: null },
  sky: older.sky && { ...older.sky, aboard: false },
})

/**
 * Reads a save, putting right what one bad value has spoiled. `whole` is false when a part had to be left out. What is
 * missing or makes no sense is taken from `older`, the game of the visit before, when it is given.
 */
function readGame(raw: string, older?: Game): { game: Game; whole: boolean; cut: boolean } | null {
  let cut = false
  const parse = (): Game => {
    try {
      return JSON.parse(raw)
    } catch (error) {
      const closed = closeOff(raw)
      if (!closed) throw error
      cut = true
      return older ? fillIn(JSON.parse(closed), settled(older)) : JSON.parse(closed)
    }
  }
  try {
    const g = parse()
    if (!Array.isArray(g?.team)) return null
    const booked = mendBook(g, older)
    // Before the Curious Valley a companion evolved with three lessons and one battle. Saves from then keep it.
    if ((g as Partial<Game>).curiosity === undefined)
      for (const m of g.team)
        if (m && m.evolved === undefined && m.mastery === 3 && Number(m.battles) > 0) m.evolved = true
    // Restore the curiosity record first: the rest of the save is checked against it, and a damaged or missing
    // record must never cost the child their save.
    const legacy = (g as Partial<Game>).curiosity === undefined
    // The team, the place and the numbers are put right before they are checked. A battle that makes no sense is
    // dropped, and only the battle.
    const kept = mend(g)
    if (!validBattle(g) || (!g.team.length && g.battle)) g.battle = null
    g.curiosity = restoreCuriosity(
      g.curiosity,
      g.team.map((m) => m.id),
    )
    if (!validGame(g)) return null
    if (g.battle && !canEncounter(g, g.battle.foe.id)) {
      // A save from before the Curious Valley met this wild one under the old rules, so it counts as met.
      // Otherwise the saved encounter is dropped, never the whole save.
      if (legacy) g.curiosity!.emerged[g.battle.foe.id] = 0
      else g.battle = null
    }
    if (g.findKit !== true) delete g.findKit
    if (g.look !== undefined) {
      const look = restoreLook(g.look)
      if (look) g.look = look
      else delete g.look
    }
    if (g.battle?.field !== undefined) {
      const field = restoreField(g.battle.field, g)
      if (field) g.battle.field = field
      else delete g.battle.field
    }
    if (g.together !== undefined) {
      if (Array.isArray(g.together)) g.together = restoreTogether(g.together)
      else delete g.together
    }
    // Field rules records. Each is dropped or cleaned on its own; none can cost the save.
    if (g.reactions !== undefined) g.reactions = restoreReactions(g.reactions)
    if (g.noticing !== undefined) g.noticing = restoreNoticing(g.noticing)
    if (g.calmed !== undefined) g.calmed = restoreCalmed(g.calmed)
    if (g.taught !== undefined) {
      g.taught = restoreTaught(g.taught)
      if (!g.taught.length) delete g.taught
    }
    if (g.explained !== undefined) {
      g.explained = restoreExplained(g.explained)
      if (!g.explained.length) delete g.explained
    }
    if (g.party !== undefined) {
      const party = restoreParty(g.party, g)
      if (party) g.party = party
      else delete g.party
    }
    if (g.moment !== undefined) {
      const moment = restoreMoment(g.moment, g)
      if (moment) g.moment = moment
      else delete g.moment
    }
    if (g.valley !== undefined) {
      const valley = restoreValley(g.valley)
      if (valley) g.valley = valley
      else delete g.valley
    }
    g.completedProjects = earnedProjects(g)
    g.garden = earnedGarden(g)
    g.origins = earnedOrigins(g)
    if (g.applied !== undefined) g.applied = restorePractice(g)
    if (g.notes !== undefined) g.notes = restoreNotes(g.notes)
    if (g.beds !== undefined) g.beds = restoreBeds(g.beds)
    if (g.sky !== undefined) g.sky = restoreSky(g.sky, !!g.battle)
    if (g.living !== undefined) g.living = restoreLiving(g.living)
    if (g.unasked !== undefined) {
      const owed: unknown[] = Array.isArray(g.unasked) ? g.unasked : []
      g.unasked = g.living?.kit.filter((id) => owed.includes(id))
      if (!g.unasked?.length) delete g.unasked
    }
    if (g.play !== undefined) g.play = restorePlay(g.play)
    if (g.contracts !== undefined) {
      const earned = Array.isArray(g.contracts) ? g.contracts : []
      g.contracts = []
      for (const job of jobIds) if (earned.includes(job) && qualified(g, job)) g.contracts.push(job)
    }
    if (g.sightings !== undefined) {
      g.sightings = restoreSightings(g.sightings)
      if (!g.sightings.length) delete g.sightings
    }
    if (g.linked !== undefined) {
      g.linked = restoreLinked(g.linked)
      if (!g.linked.length) delete g.linked
    }
    g.evolutionsSeen = restoreSeen(g)
    return { game: g, whole: kept && booked && !cut, cut }
  } catch {
    return null
  }
}

export function saveGame(g: Game, store?: Store): boolean {
  try {
    if (!validGame(g)) return false
    if (!Array.isArray(g.completedProjects) || earnedProjects(g).length !== g.completedProjects.length)
      return false
    if (!Array.isArray(g.garden) || earnedGarden(g).length !== g.garden.length) return false
    if (!Array.isArray(g.origins) || earnedOrigins(g).length !== g.origins.length) return false
    const storage = store ?? localStorage
    const text = JSON.stringify(g)
    try {
      storage.setItem(saveKey, text)
    } catch {
      // Full: the older copy makes room for the game itself.
      storage.setItem(saveKey + '.last', '')
      storage.setItem(saveKey, text)
    }
    return true
  } catch {
    return false
  }
}
