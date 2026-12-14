import { trailEffect, type Trail } from './trail'
import { restoreNotes, type Entry } from './notes-save'
import { practiceRoute, restorePractice } from './route-science'
import { restoreBeds, type BeanBeds } from './bean-model'
import { jobIds, qualified, type JobId } from './skills'
import { restoreSky, type Sky } from './sky/state'
import type { Living } from './living/types'
import type { Curiosity } from './curiosity/types'
import { restoreLiving } from './living/state'
import { earnedOrigins, orbCapacity, type DiscoveryId } from './origin-rules'
import { earnedGarden, type ChildId } from './breeding'
import { lessons } from './lessons'
import {
  berryHealing,
  catchThreshold,
  earnedProjects,
  guard,
  projectState,
  rank,
  skillNames,
} from './fieldwork'
import { projects } from './projects'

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
}
export type Battle = { foe: Mon; turn: number; participants: Id[]; log: string; fromProject?: string }
export type Game = {
  applied?: string[]
  notes?: Entry[]
  beds?: BeanBeds
  contracts?: JobId[]
  sky?: Sky
  living?: Living
  /** Curious Valley: which companions have emerged, wonders seen, map explored. Restored by curiosity/state. */
  curiosity?: Curiosity
  team: Mon[]
  lead: Id
  position: { x: number; y: number }
  audio: boolean
  bag: { berries: number; orbs: number }
  battle: Battle | null
  wins: number
  completedProjects: string[]
  garden: ChildId[]
  origins: DiscoveryId[]
}

export const active = (g: Game) => g.team.find((m) => m.id === g.lead)!
export const evolved = (m: Mon) => m.mastery === 3 && m.battles > 0
export const nameOf = (m: Mon) => (evolved(m) ? species[m.id].evolution : species[m.id].name)
export const maxHp = (m: Mon) => 18 + m.level * 3 + (evolved(m) ? 10 : 0)
export const xpNeeded = (m: Mon) => 14 + m.level * 2
export const berryCapacity = (g?: Game) => (g?.contracts?.includes('grower') ? 4 : 3)
const supplies = (g?: Game) => ({ berries: berryCapacity(g), orbs: g ? orbCapacity(g) : 6 })

function companion(id: Id): Mon {
  const m = { id, level: species[id].level, xp: 0, hp: 0, mastery: 0, battles: 0 }
  m.hp = maxHp(m)
  return m
}

export function newGame(position = { x: 0, y: 0 }): Game {
  return {
    team: [companion('pip')],
    lead: 'pip',
    position: { ...position },
    audio: true,
    bag: supplies(),
    battle: null,
    wins: 0,
    completedProjects: [],
    garden: [],
    origins: [],
  }
}

export function guidance(m: Mon) {
  if (evolved(m)) return 'Evolved! Review any prediction or keep battling for XP.'
  if (m.mastery === 3) return 'Win a battle or catch a friend with this partner to evolve.'
  return 'Learn ' + lessons[m.id][m.mastery].title + ' to unlock ' + species[m.id].moves[m.mastery + 1] + '.'
}

// Preview and resolution share a single calculation. A summary without a
// battle shows base damage and describes the condition for the bonus.
function signature(id: Id, b?: Battle | null) {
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

export function moves(m: Mon, b?: Battle | null, g?: Game) {
  const power = Math.min(12, m.level) + (evolved(m) ? 2 : 0)
  const names = species[m.id].moves
  const special = signature(m.id, b)
  const bonus = g?.garden.length ?? 0
  return [
    { name: names[0], damage: power + 4 + bonus, hint: bonus ? 'Garden +' + bonus : 'Quick hit' },
    { name: names[1], damage: power + 7, hint: 'Leaves at least 1 HP' },
    { name: names[2], damage: power + 2, hint: 'Blocks ' + guard(g) + ' damage' },
    { name: names[3], damage: power + 4 + special.boost, hint: special.hint },
  ].slice(0, m.mastery + 1)
}

// Each command returns its message even when the encounter just ended.
function say(g: Game, message: string) {
  if (g.battle) g.battle.log = message
  return message
}

function grow(m: Mon, cause: 'lesson' | 'battle' | 'project') {
  const oldName = nameOf(m)
  const oldMax = maxHp(m)
  if (cause === 'lesson') m.mastery++
  if (cause === 'battle') m.battles++
  m.xp += { lesson: 6, battle: 18, project: 3 }[cause]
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
  return say(g, [species[id].moves[m.mastery] + ' learned! +6 XP.', ...growth].join(' '))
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
  return { status: 'earned', message: [reward, ...growth].join(' ') }
}

export function canEncounter(g: Game, id: Id) {
  return id !== 'luna' || g.team.length >= 3
}

export function encounter(g: Game, id: Id, fromProject?: string) {
  if (g.battle) return 'Finish this encounter first.'
  if (!canEncounter(g, id)) return 'Find three companions to meet Horolune.'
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

function incoming(b: Battle) {
  return b.foe.level + [1, 6, -2][(b.turn - 1) % 3]
}

export function intent(g: Game) {
  const b = g.battle
  if (!b) return ''
  return ['Strike', 'Big hit', 'Light tap'][(b.turn - 1) % 3] + ' · ' + incoming(b) + ' damage'
}

function respond(g: Game, message: string, shield = 0) {
  const b = g.battle!
  const m = active(g)
  const damage = Math.min(m.hp, Math.max(0, incoming(b) - shield))
  b.turn++
  m.hp -= damage
  if (m.hp > 0) return say(g, message + (damage ? ' Took ' + damage + ' damage.' : ' Hit blocked!'))
  const next = g.team.find((partner) => partner.hp > 0)
  if (next) {
    switchLead(g, next.id)
    return say(g, nameOf(m) + ' needs rest. Go, ' + nameOf(next) + '!')
  }
  g.battle = null
  for (const partner of g.team) partner.hp = maxHp(partner)
  return 'Your team took a break. HP restored. Try again when ready!'
}

function finish(g: Game, message: string) {
  const { participants } = g.battle!
  g.battle = null
  g.wins++
  const growth = g.team.filter((m) => participants.includes(m.id)).flatMap((m) => grow(m, 'battle'))
  const healing = heal(active(g), (g.sky?.crew.length ?? 0) * 2)
  if (healing) growth.push('Sky crew restored ' + healing + ' HP.')
  return [message, '+18 XP per participant.', ...growth].join(' ')
}

// Only a potential recruit needs a precision move. In a rematch or
// with no orbs, the basic strike can finish the encounter.
export function trailMove(g: Game) {
  return active(g).mastery > 0 && catchChance(g) > 0 ? 1 : 0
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
  const preserve = index === 1 || (trail && catchChance(g) > 0)
  const damage = Math.min(move.damage + path.plus, b.foe.hp - (preserve ? 1 : 0))
  const effect = index === 3 ? signature(m.id, b) : null
  b.foe.hp -= damage
  // Only credit the part of a bonus that landed before the foe ran out of HP.
  const extra = effect?.reason ? Math.max(0, damage - (move.damage - effect.boost)) : 0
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

export function catchChance(g: Game) {
  const foe = g.battle?.foe
  if (!foe || g.team.some((m) => m.id === foe.id) || !g.bag.orbs) return 0
  const health = foe.hp / maxHp(foe)
  return health <= catchThreshold(g) / 100 ? 100 : Math.round(15 + (1 - health) * 100)
}

export function capture(g: Game, random = Math.random) {
  const foe = g.battle?.foe
  if (!foe) return 'Find a wild companion first.'
  if (g.team.some((m) => m.id === foe.id)) return 'Already on your team. Win for XP!'
  if (!g.bag.orbs) return 'Rest at the cottage for more orbs.'
  participate(g)
  const chance = catchChance(g)
  g.bag.orbs--
  if (random() * 100 >= chance) return respond(g, 'It slipped out! Lower its HP.')
  g.team.push(companion(foe.id))
  return finish(g, 'Caught ' + nameOf(foe) + '!')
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
  g.bag = supplies(g)
  return 'Team healed! Berries and orbs refilled.'
}

function heal(m: Mon, hp: number) {
  const amount = Math.min(hp, maxHp(m) - m.hp)
  m.hp += amount
  return amount
}

export function berry(g: Game, id = g.lead) {
  const m = g.team.find((partner) => partner.id === id)
  if (!g.bag.berries) return 'Rest at the cottage for more berries.'
  if (!m || m.hp === maxHp(m)) return 'HP is already full.'
  if (g.battle) participate(g)
  const amount = heal(m, berryHealing(g))
  g.bag.berries--
  const message = nameOf(m) + ' gained ' + amount + ' HP.'
  return g.battle ? respond(g, message) : message
}

const saveKey = 'edumon.save.v1'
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
    m.xp < xpNeeded(m)
  )
}

function validGame(g: Game) {
  if (
    !Array.isArray(g?.team) ||
    g.team[0]?.id !== 'pip' ||
    !g.team.every(validMon) ||
    !active(g)?.hp ||
    !Number.isFinite(g.position?.x) ||
    !Number.isFinite(g.position?.y) ||
    !count(g.bag?.orbs) ||
    !count(g.bag?.berries) ||
    typeof g.audio !== 'boolean' ||
    !count(g.wins)
  )
    return false
  const owned = new Set(g.team.map((m) => m.id))
  if (owned.size !== g.team.length) return false
  const b = g.battle
  return (
    b === null ||
    (validMon(b?.foe) &&
      b.foe.hp > 0 &&
      canEncounter(g, b.foe.id) &&
      count(b.turn) &&
      b.turn > 0 &&
      typeof b.log === 'string' &&
      Array.isArray(b.participants) &&
      b.participants.every((id) => owned.has(id)))
  )
}

export function loadGame(store?: Store): Game | null {
  try {
    const raw = (store ?? localStorage).getItem(saveKey)
    if (!raw) return null
    const g: Game = JSON.parse(raw)
    if (!validGame(g)) return null
    g.completedProjects = earnedProjects(g)
    g.garden = earnedGarden(g)
    g.origins = earnedOrigins(g)
    if (g.applied !== undefined) g.applied = restorePractice(g)
    if (g.notes !== undefined) g.notes = restoreNotes(g.notes)
    if (g.beds !== undefined) g.beds = restoreBeds(g.beds)
    if (g.sky !== undefined) g.sky = restoreSky(g.sky, !!g.battle)
    if (g.living !== undefined) g.living = restoreLiving(g.living)
    if (g.contracts !== undefined) {
      const earned = Array.isArray(g.contracts) ? g.contracts : []
      g.contracts = []
      for (const job of jobIds) if (earned.includes(job) && qualified(g, job)) g.contracts.push(job)
    }
    return g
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
    storage.setItem(saveKey, JSON.stringify(g))
    return true
  } catch {
    return false
  }
}
