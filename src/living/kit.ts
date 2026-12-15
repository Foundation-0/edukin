// The field kit: instruments earned through the companions' lessons, each unlocked by one calibration
// prediction, and picking ripe fruit. Pure and deterministic: it reads and edits the save, nothing else.
//
// Simplification (for docs/science.md): the scratch kit treats a copper coin as about Mohs 3 and a
// fingernail as about 2.5. Everyday coins and nails vary, so the game uses the middle of the usual ranges.
import { berryCapacity, species } from '../game'
import type { Game, Id } from '../game'
import { skyAt } from './almanac'
import { fruitState } from './specimens'
import { plural, taxon } from './taxa'
import type { Instrument, InstrumentId, Specimen } from './types'

const mohs = {
  label: 'Geology.com, Mohs Hardness Scale',
  url: 'https://geology.com/minerals/mohs-hardness-scale.shtml',
}
const shade = {
  label: 'Penn State METEO 3, Measuring Temperature',
  url: 'https://courses.ems.psu.edu/meteo3/book/export/html/1974',
}
const marble = { label: 'Geology.com, Marble', url: 'https://geology.com/rocks/marble.shtml' }
const rings = {
  label: 'NOAA NCEI, Tree-ring data: what the index means',
  url: 'https://www.ncei.noaa.gov/pub/data/paleo/treering/treeinfo.txt',
}
const treeHeight = { label: 'NRICH, Measuring a tree from its shadow', url: 'https://nrich.maths.org/7536' }

/** Which companion's lesson earns the instrument, and which lesson. Lesson n means `mastery >= n`. */
const lessonFor: Partial<Record<InstrumentId, { who: Id; lesson: number }>> = {
  tally: { who: 'pip', lesson: 1 },
  borer: { who: 'pip', lesson: 2 },
  thermometer: { who: 'ember', lesson: 1 },
  stopwatch: { who: 'dew', lesson: 1 },
  compass: { who: 'volt', lesson: 1 },
  scratch: { who: 'stone', lesson: 1 },
  dropper: { who: 'stone', lesson: 3 },
  almanac: { who: 'luna', lesson: 1 },
}
const ordinal = ['', 'first', 'second', 'third']
const from = (id: InstrumentId) => {
  const l = lessonFor[id]!
  return `Learn ${species[l.who].name}'s ${ordinal[l.lesson]} lesson.`
}

export const instruments: Record<InstrumentId, Instrument> = {
  stick: {
    id: 'stick',
    name: 'Stick and tape',
    measures: 'Lengths in metres, and shadows',
    earnedBy: 'You start with it.',
    calibration: {
      question:
        'Your 1 m stick casts a shadow 0.5 m long. A tree next to it casts a shadow 6 m long. How tall is the tree?',
      choices: ['3 m', '12 m', '6 m'],
      answer: 1,
      why: 'The tree shadow is 12 times the stick shadow (6 divided by 0.5), so the tree is 12 times the stick: 12 m.',
    },
    source: treeHeight,
  },
  lens: {
    id: 'lens',
    name: 'Hand lens',
    measures: 'Small details, magnified 5 times',
    earnedBy: 'You start with it.',
    calibration: {
      question: 'A 5x hand lens makes a seed that is 2 mm wide look how wide?',
      choices: ['7 mm', '10 mm', '2.5 mm'],
      answer: 1,
      why: '5x means five times as wide. Five times 2 mm is 10 mm. The seed itself does not change.',
    },
  },
  tally: {
    id: 'tally',
    name: 'Tally counter',
    measures: 'Counts of things, such as insect visits',
    earnedBy: from('tally'),
    calibration: {
      question:
        'You click the tally once for each insect that lands. After 30 seconds it shows 7. At the same pace, how many in a full minute?',
      choices: ['37', '7', '14'],
      answer: 2,
      why: 'A minute is two lots of 30 seconds, so 2 times 7 is 14. A counter lets you watch while you count.',
    },
  },
  borer: {
    id: 'borer',
    name: 'Increment borer',
    measures: 'Rings in a tree, one per year',
    earnedBy: from('borer'),
    calibration: {
      question:
        'In a tree core, one ring is much thinner than the rings on both sides. What does it most likely show?',
      choices: ['A poor year for growth, such as a dry one', 'A very good year', 'The tree was moved'],
      answer: 0,
      why: 'A tree that is short of water grows little, so that year makes a thin ring. A good year makes a wide one.',
    },
    source: rings,
  },
  thermometer: {
    id: 'thermometer',
    name: 'Thermometer',
    measures: 'Temperature in degrees Celsius',
    earnedBy: from('thermometer'),
    calibration: {
      question: 'How do you hold a thermometer to read the temperature of the air?',
      choices: [
        'In direct Sun, where it is brightest',
        'In the shade, with air moving past it',
        'Pressed against a warm rock',
      ],
      answer: 1,
      why: 'In the Sun the glass soaks up sunlight and reads too high. In shade with moving air it matches the air.',
    },
    source: shade,
  },
  stopwatch: {
    id: 'stopwatch',
    name: 'Stopwatch and float',
    measures: 'Time in seconds, so speed',
    earnedBy: from('stopwatch'),
    calibration: {
      question:
        'You time a cork over 10 m three times: 9.8 s, 10.4 s and 10.2 s. Which is the best single estimate?',
      choices: ['9.8 s', '10.1 s', '10.4 s'],
      answer: 1,
      why: 'Your thumb is a little early or late each time. The average of the three, 10.1 s, smooths those slips out.',
    },
  },
  compass: {
    id: 'compass',
    name: 'Compass',
    measures: 'Direction in degrees from north',
    earnedBy: from('compass'),
    calibration: {
      question: 'The needle points north and you turn to face the way it points. Which way is east?',
      choices: ['A quarter turn to your right', 'A quarter turn to your left', 'Straight behind you'],
      answer: 0,
      why: 'The needle points to magnetic north. East is 90 degrees clockwise from north: a quarter turn right.',
    },
  },
  scratch: {
    id: 'scratch',
    name: 'Scratch kit',
    measures: 'Hardness: fingernail, copper coin, steel nail',
    earnedBy: from('scratch'),
    calibration: {
      question:
        'A copper coin scratches a rock, but your fingernail does not. What do you know about its hardness?',
      choices: [
        'It is softer than a fingernail',
        'It is harder than a fingernail but softer than the coin',
        'It is harder than a steel nail',
      ],
      answer: 1,
      why: 'A harder thing scratches a softer one. The coin scratched it, so it is softer than the coin. Your fingernail did not, so it is harder than your fingernail.',
    },
    source: mohs,
  },
  dropper: {
    id: 'dropper',
    name: 'Vinegar dropper',
    measures: 'Whether a rock holds carbonate',
    earnedBy: from('dropper'),
    calibration: {
      question: 'A drop of vinegar on a rock makes tiny bubbles. What does that tell you?',
      choices: ['The rock is very hard', 'The rock is igneous', 'The rock holds calcium carbonate'],
      answer: 2,
      why: 'Acid breaks down calcium carbonate and gives off gas. Limestone and marble are made of it, so they fizz.',
    },
    source: marble,
  },
  almanac: {
    id: 'almanac',
    name: 'Pocket almanac',
    measures: 'Sky events and weather to come',
    earnedBy: from('almanac'),
    calibration: {
      question: 'On the March equinox at 45 degrees north, about how long is it between sunrise and sunset?',
      choices: ['About 8 hours', 'About 16 hours', 'About 12 hours'],
      answer: 2,
      why: 'At an equinox day and night are about equal everywhere, so the Sun is up about 12 hours.',
    },
  },
}

const order = Object.keys(instruments) as InstrumentId[]

/** Which instruments the save qualifies for: the two starting ones plus one per lesson the team has passed. */
export function earned(g: Game): InstrumentId[] {
  return order.filter((id) => {
    const l = lessonFor[id]
    if (!l) return true
    return (g.team.find((m) => m.id === l.who)?.mastery ?? 0) >= l.lesson
  })
}

/** Earned but not yet in the kit. */
export function pending(g: Game): InstrumentId[] {
  const kit = g.living?.kit
  return kit ? earned(g).filter((id) => !kit.includes(id)) : []
}

/** Where to think again after a wrong prediction. A nudge about the idea, never the answer. */
const thinkAgain: Record<InstrumentId, string> = {
  stick: 'Work out how many times longer the tree shadow is than the stick shadow.',
  lens: 'Think about what "5 times" means for a width.',
  tally: 'Count how many lots of 30 seconds fit in one minute.',
  borer: 'Think about what a tree needs to grow a wide ring, and what happens when it goes short.',
  thermometer: 'Think about what else can warm the glass besides the air around it.',
  stopwatch: 'Your thumb is a little early or late each time. What smooths out slips like that?',
  compass: 'Picture the needle in front of you and turn the way a clock hand turns.',
  scratch: 'A harder thing scratches a softer one. Which did the coin scratch, and which did your nail not?',
  dropper: 'Bubbles are a gas given off when the acid reacts with something in the rock.',
  almanac: 'Think about the days when the Sun is exactly half way between its summer and winter heights.',
}

/** Adds the instrument to the kit when the calibration prediction is right. A miss costs nothing. */
export function claim(g: Game, id: InstrumentId, choice: number): { ok: boolean; message: string } {
  const living = g.living,
    ins = instruments[id]
  if (!living || !ins) return { ok: false, message: 'There is no kit to add that to.' }
  if (living.kit.includes(id)) return { ok: true, message: `You already carry the ${ins.name}.` }
  if (!earned(g).includes(id)) return { ok: false, message: ins.earnedBy }
  if (choice !== ins.calibration.answer)
    return { ok: false, message: `Try another prediction. ${thinkAgain[id]}` }
  living.kit.push(id)
  return { ok: true, message: `${ins.name} added to your kit. ${ins.calibration.why}` }
}

/** Picks a handful of ripe fruit (a berry, hip or nut) from a shrub not yet picked this season. */
export function pickFruit(g: Game, s: Specimen): { ok: boolean; message: string } {
  const living = g.living
  if (!living) return { ok: false, message: 'There is nothing to pick here.' }
  const shrub = taxon(s.taxon).shrub
  if (s.kind !== 'shrub' || !shrub || !shrub.edible || !shrub.fruit)
    return { ok: false, message: 'There is no fruit to pick here.' }
  const sky = skyAt(living.t, living.seed),
    fruit = plural(shrub.fruitName)
  const state = fruitState(s, sky.dayOfYear, living.picked[s.id], sky.day)
  if (state === 'picked')
    return {
      ok: false,
      message: `You already picked the ripe ${fruit} here. Come back next year.`,
    }
  if (state !== 'ripe') return { ok: false, message: `The ${fruit} are not ripe yet.` }
  if (g.bag.berries >= berryCapacity(g) + 2) return { ok: false, message: 'Your bag is full.' }
  g.bag.berries += 1
  living.picked[s.id] = sky.day
  return {
    ok: true,
    message: `You pick a handful of ripe ${fruit} for your team. Sunberries in your bag: ${g.bag.berries}. Outdoors, only eat wild food with an adult who knows the plant.`,
  }
}
