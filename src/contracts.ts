import { observe } from './bean-model'
import { mirrored, pumped } from './sky/learning'
import type { Game } from './game'
import { type JobId, qualified } from './skills'

export const contracts = {
  grower: {
    title: 'Grower',
    name: 'The hillside nursery',
    task: 'Grow 7 new leaves on the right and 4 on the left in a week. Keep the light identical. Which bed needs extra carbon dioxide?',
    reward: 'The cottage now packs four sunberries for you.',
    help: 'In these beds, full sun can make three sugar units a day. Normal air limits a plant to two. Three units grow one leaf.',
  },
  water: {
    title: 'Water keeper',
    name: 'The missing rain',
    task: 'The east pool lost two drops to evaporation. There are ten left. Send half to the trees on the left and three to the middle pool. Keep the rest in the east.',
    reward: 'Spring water lets each berry heal 4 more HP.',
    help: 'The drops that turned to vapor left these pools. The other ten can move between them. Start with the left pool.',
  },
  mill: {
    title: 'Millwright',
    name: 'The dusk delivery',
    task: 'The ferry needs 15 drops. Its signal lamp must glow before you pump. The wind will last for at most four turns.',
    reward: 'Wind brace lets your shields block 2 more damage.',
    help: 'Close the switch to complete the lamp circuit. Each scoop carries one drop for every turn.',
  },
  beacon: {
    title: 'Beacon keeper',
    name: 'The last ferry',
    task: 'Light a mirror signal for three nights. You have 9 drops. Each lit lantern costs one drop per night. Keep both ends lit to mark the harbour.',
    reward: 'The signal lantern raises your guaranteed catch limit by 10 percentage points.',
    help: 'Divide your supply by the number of nights. An odd mirror pattern needs a light in the middle.',
  },
}

export function loadStation() {
  return {
    light: 1,
    extra: [false, false],
    tanks: [2, 6, 2] as [number, number, number],
    scoops: 2,
    turns: 2,
    closed: false,
    lamps: [false, true, false, true, false],
  }
}
export type Station = ReturnType<typeof loadStation>
export function results(id: JobId, s: Station) {
  switch (id) {
    case 'grower': {
      const [a, b] = s.extra.map((extraCO2) => observe({ light: s.light, extraCO2 }, 7).newLeaves)
      return { ready: a === 4 && b === 7, reading: 'New leaves · Left ' + a + ' · Right ' + b }
    }
    case 'water': {
      const [a, b, c] = s.tanks
      return {
        ready: a === 5 && b === 3 && c === 2,
        reading: a + ' + ' + b + ' + ' + c + ' = ' + (a + b + c) + ' drops',
      }
    }
    case 'mill': {
      const output = pumped(s.scoops, s.turns)
      return {
        ready: s.closed && s.turns <= 4 && output.eq(15),
        reading: s.closed
          ? s.scoops + ' × ' + s.turns + ' = ' + output + ' drops'
          : 'Open circuit · Lamp off',
      }
    }
    case 'beacon': {
      const days = s.lamps.filter(Boolean).length * 3
      const mirror = mirrored(s.lamps)
      return {
        ready: mirror && days === 9 && s.lamps[0],
        reading: (mirror ? 'Mirror signal' : 'Uneven signal') + ' · ' + days + ' of 9 drops needed',
      }
    }
  }
}
export function deliver(g: Game, job: JobId, station: Station) {
  if (!qualified(g, job) || !results(job, station).ready || g.contracts?.includes(job)) return false
  ;(g.contracts ??= []).push(job)
  return true
}
