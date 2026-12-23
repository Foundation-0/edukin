import { trailEffect, type Trail } from '../trail'
import { available } from './learning'
import { enemyHp, flightHp, type Sky } from './state'

export const islands = [
  {
    name: 'Windmill Reach',
    species: 'Gustkit',
    form: 'Galetail',
    skill: 'Rotor Rush',
    color: '#65dfa1',
    clue: 'Start the orchard pump',
    story:
      '“I can hear the pears rattling in their skins. The trees are thirsty! Can you get our windmill pumping again?”',
    after: 'The water runs between the roots. A green light blinks on the ridge.',
    voice: '“Look down. Those pear trees spell out a landing strip!”',
    intent: ['Tail flick', 'Squall', 'Breeze'],
    hits: [7, 16, 4],
  },
  {
    name: 'Bellwater',
    species: 'Brooklet',
    form: 'Cascadeon',
    skill: 'Split Current',
    color: '#69d9f0',
    clue: 'Balance the bell pools',
    story:
      '“Three pools, three bells. We used to hear them ring together all the way up at the lighthouse. Now listen to that wobble.”',
    after:
      'The bells ring as one. A blue light shines through the spray. What happens if you tap a full glass and a half-full one at home?',
    voice: '“I’ll take the window seat. I like counting rivers.”',
    intent: ['High tide', 'Ripple', 'Undertow'],
    hits: [17, 4, 9],
  },
  {
    name: 'Lantern Peak',
    species: 'Wickwit',
    form: 'Solwing',
    skill: 'Mirror Flare',
    color: '#ffae65',
    clue: 'Mend the lantern signal',
    story:
      '“A gust blew out the lights on the festival arch. The night ferry follows that pattern home. Help me hang them in pairs.”',
    after: 'A ferry answers with a flash of gold. The festival can begin.',
    voice: '“I glow in my sleep. You won’t need a night-light.”',
    intent: ['Cinder', 'Flicker', 'Fire dance'],
    hits: [10, 4, 19],
  },
  {
    name: 'Stormcrown',
    species: 'Nimbusong',
    form: 'Auralith',
    skill: 'Beacon Pulse',
    color: '#c7a5ff',
    clue: 'Relight the lighthouse',
    story:
      '“I’ve held the storm back for three nights. Bring the wind, the water and the lanterns together. I want to sing again.”',
    after: 'Nine drops fall. Three bells ring. A line of light cuts through the storm.',
    voice: '“Every ship can see us now. Listen. The ferries are singing back.”',
    intent: ['Thunderhead', 'Echo', 'Storm surge', 'Mist'],
    hits: [20, 6, 17, 5],
  },
]

export function leadName(sky: Sky, i: number) {
  return sky.evolved.includes(i) ? islands[i].form : islands[i].species
}

export function startDuel(sky: Sky, i: number) {
  if (!sky.aboard || sky.duel || sky.port !== i || !sky.solved.includes(i) || !available(i, sky.crew))
    return false
  sky.duel = {
    island: i,
    hp: flightHp(sky),
    wild: enemyHp[i],
    round: 1,
    charge: 0,
    message: 'Build two sparks. Guard against heavy hits.',
  }
  return true
}
export type Command = 'rush' | 'guard' | 'special' | 'ring'
export const commands: Command[] = ['rush', 'guard', 'special', 'ring']
export function preview(sky: Sky, bonus: number) {
  const b = sky.duel!
  const place = islands[b.island]
  const tick = (b.round - 1) % place.hits.length
  const hit = place.hits[tick]
  const style = sky.lead ?? b.island
  const boost = sky.lead === null ? bonus : sky.evolved.includes(sky.lead) ? 3 : 0
  const threshold = Math.floor(enemyHp[b.island] / 3)
  const ringing = b.wild <= threshold
  const skill = [
    { power: 3 * 7, block: 0, heal: 0, hint: '3 × 7 damage' },
    { power: 12, block: 0, heal: 12, hint: '12 damage · heal 12' },
    { power: 8 + hit, block: hit, heal: 0, hint: '8 + reflect ' + hit },
    { power: 3 * 9, block: 9, heal: 0, hint: '27 damage · block 9' },
  ][style]
  return {
    threshold,
    ringing,
    hit,
    intent: place.intent[tick],
    moves: {
      rush: {
        name: 'Slipstream',
        power: 8 + boost,
        block: 0,
        heal: 0,
        hint: 8 + boost + ' damage · +1 spark',
        enabled: !ringing,
      },
      guard: {
        name: 'Wind Guard',
        power: 3,
        block: 15,
        heal: 0,
        hint: '3 damage · block 15 · +1 spark',
        enabled: !ringing,
      },
      special: { name: islands[style].skill, ...skill, enabled: !ringing && b.charge === 2 },
      ring: {
        name: sky.crew.includes(b.island) ? 'Finish spar' : 'Ring skybell',
        power: 0,
        block: 0,
        heal: 0,
        hint: ringing ? 'Ready!' : 'At ' + threshold + ' HP or less',
        enabled: ringing,
      },
    },
  }
}

export type Outcome =
  { status: 'turn' | 'lost' | 'invalid' } | { status: 'won'; first: boolean; evolved: number | null }
export function act(sky: Sky, command: Command, bonus: number, trail?: Trail): Outcome {
  const b = sky.duel
  if (!b || !commands.includes(command)) return { status: 'invalid' }
  const { moves, hit, threshold } = preview(sky, bonus)
  const move = moves[command]
  if (!move.enabled) return { status: 'invalid' }
  if (command === 'ring') {
    const first = !sky.crew.includes(b.island)
    const evolved = sky.lead !== null && !sky.evolved.includes(sky.lead) ? sky.lead : null
    if (evolved !== null) sky.evolved.push(evolved)
    if (first) {
      sky.crew.push(b.island)
      sky.lead = b.island
    }
    sky.duel = null
    return { status: 'won', first, evolved }
  }
  b.charge = command === 'special' ? 0 : Math.min(2, b.charge + 1)
  const path = trailEffect(trail)
  const dealt = Math.min(move.power + path.plus, b.wild - 1)
  b.wild -= dealt
  const recovered = Math.min(flightHp(sky) - b.hp, move.heal)
  // Guardians yield as soon as they hear the bell. There is no last counterattack.
  const taken = b.wild <= threshold || path.evade ? 0 : Math.max(0, hit - move.block)
  b.hp += recovered - taken
  if (b.hp < 1) {
    sky.duel = null
    return { status: 'lost' }
  }
  b.message =
    b.wild <= threshold
      ? 'The guardian bows. Ring the bell!'
      : path.label +
        move.name +
        ' dealt ' +
        dealt +
        '. ' +
        (recovered ? '+' + recovered + ' HP. ' : '') +
        (taken ? 'Took ' + taken + '.' : path.evade ? 'Dodged!' : 'Hit blocked!')
  b.round++
  return { status: 'turn' }
}
