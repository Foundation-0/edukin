// The field kit: instruments earned through the companions' lessons, each unlocked by one calibration
// prediction, and picking ripe fruit. Pure and deterministic: it reads and edits the save, nothing else.
//
// Simplification (for docs/science.md): the scratch kit treats a copper coin as about Mohs 3 and a
// fingernail as about 2.5. Everyday coins and nails vary, so the game uses the middle of the usual ranges.
import { berryCapacity, species } from '../game'
import type { Game, Id } from '../game'
import { nextTime, skyAt } from './almanac'
import { NEW_GAME_START } from './state'
import { fruitState } from './specimens'
import { plural, taxon } from './taxa'
import type { Instrument, InstrumentId, Specimen } from './types'
import type { PlaceId } from '../curiosity/types'
import { river, riverWidth } from '../land'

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

/**
 * Where each instrument lies in the world, waiting to be found. The spot is a place on the map, a point in it
 * and one line the child reads when they get close. The stick comes with the game, so its spot (the cottage)
 * only says where it could be seen again. The lens is in every kit from the start and has no spot. `place` is what `placeAt` says for
 * the point.
 */
export const INSTRUMENT_SPOTS: Partial<
  Record<InstrumentId, { place: PlaceId; x: number; y: number; look: string }>
> = {
  tally: { place: 'sunleaf-meadow', x: -24, y: -22, look: 'A little brass counter sits on a flat stone. Click, click.' },
  stick: { place: 'sunleaf-meadow', x: -132, y: -40, look: 'A straight stick and a roll of tape lean against the cottage wall.' },
  thermometer: { place: 'sunleaf-meadow', x: -170, y: -40, look: 'A thermometer hangs by the cottage door, its red line sitting still.' },
  almanac: {
    place: 'sunleaf-meadow',
    x: -150,
    y: -36,
    look: 'A small, worn almanac waits on the cottage windowsill, open at today.',
  },
  stopwatch: {
    place: 'sunleaf-meadow',
    x: Math.round(river(4) - riverWidth(4) - 16),
    y: -6,
    look: 'A stopwatch and a cork float lie in the reeds by the middle bridge.',
  },
  scratch: {
    place: 'crystal-grove',
    x: -420,
    y: 100,
    look: 'A little tin of scratching tools sits in a crack of rock: a coin, a nail, and a note.',
  },
  dropper: {
    place: 'crystal-grove',
    x: -380,
    y: 160,
    look: 'A glass dropper bottle stands in the moss. It smells of vinegar.',
  },
  compass: {
    place: 'starfall-ridge',
    x: -60,
    y: -318,
    look: 'A brass compass rests in the middle of the stone ring. Its needle trembles, then settles.',
  },
  borer: {
    place: 'old-wood',
    x: 680,
    y: -505,
    look: 'A long steel borer sticks out of the roots of the hollow oak, as if someone left it there.',
  },
  lantern: {
    place: 'old-mill',
    x: 296,
    y: 548,
    look: 'An old lantern hangs on a nail by the mill door. A box of matches sits below it.',
  },
  net: {
    place: 'reed-pond',
    x: -440,
    y: 610,
    look: 'A pond net and a white tray lie among the reeds at the water’s edge.',
  },
}
const where = (id: InstrumentId) => {
  const sp = INSTRUMENT_SPOTS[id]!
  const words: Partial<Record<InstrumentId, string>> = {
    tally: 'It lies near where you start.',
    borer: 'It lies by the hollow oak in the Old Wood.',
    thermometer: 'It hangs by the cottage door.',
    stopwatch: 'It lies by the middle bridge.',
    compass: 'It lies in the stone ring.',
    scratch: 'It lies in Crystal Grove.',
    dropper: 'It lies in Crystal Grove.',
    almanac: 'It waits on the cottage windowsill, once you have spent a first evening in the valley.',
    lantern: 'It hangs by the Old Mill door.',
    net: 'It lies at the edge of Reed Pond.',
  }
  return words[id] ?? sp.look
}

/**
 * The almanac lies on the cottage sill from the first dusk of a new game, so the child has seen a day go
 * before the book about days appears. Old saves are long past it.
 */
export const almanacReady = (living: { t: number; seed: number }) =>
  living.t >= nextTime(NEW_GAME_START, living.seed, 'dusk')

/**
 * Records that the child has found an instrument lying in the world. It goes straight into the kit, with the
 * idea behind it explained. Finding it twice does nothing.
 */
export function foundInstrument(g: Game, id: InstrumentId): { ok: boolean; message: string } {
  const living = g.living,
    ins = instruments[id]
  if (!living || !ins) return { ok: false, message: 'There is no kit to add that to.' }
  if (living.kit.includes(id)) return { ok: true, message: `You already carry the ${ins.name}.` }
  if (id === 'almanac' && !almanacReady(living))
    return { ok: false, message: 'The almanac is not out yet. Come back once you have seen the first evening.' }
  living.kit.push(id)
  return { ok: true, message: `You find the ${ins.name.toLowerCase()} and add it to your kit. ${ins.calibration.why}` }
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
    earnedBy: where('tally'),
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
    earnedBy: where('borer'),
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
    earnedBy: where('thermometer'),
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
    earnedBy: where('stopwatch'),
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
    earnedBy: where('compass'),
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
    earnedBy: where('scratch'),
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
    earnedBy: where('dropper'),
    calibration: {
      question: 'A drop of vinegar on a rock makes tiny bubbles. What does that tell you?',
      choices: ['The rock is very hard', 'The rock is igneous', 'The rock holds calcium carbonate'],
      answer: 2,
      why: 'Acid breaks down calcium carbonate and gives off gas. Limestone and marble are made of it, so they fizz.',
    },
    source: marble,
  },
  lantern: {
    id: 'lantern',
    name: 'Lantern',
    measures: 'Light for dark places, such as a cave',
    earnedBy: where('lantern'),
    calibration: {
      question: 'You hold a lantern in a dark cave and can see the wall. Why can you see it?',
      choices: [
        'Light from the lantern bounces off the wall and into your eyes',
        'The wall gives off its own light',
        'The dark pulls the light out of your eyes',
      ],
      answer: 0,
      why: 'We see things when light bounces off them into our eyes. In a dark cave the lantern is the only light there is to bounce.',
    },
  },
  net: {
    id: 'net',
    name: 'Pond net and tray',
    measures: 'What lives in a pond, counted in a white tray',
    earnedBy: where('net'),
    calibration: {
      question: 'You tip a net full of pond water and weed into a white tray. Why a white tray?',
      choices: [
        'Small, dark animals show up well against white',
        'White keeps the water warm',
        'White makes the animals fall asleep',
      ],
      answer: 0,
      why: 'Many pond animals are small and dull in colour. Against a plain white tray they are much easier to see and count.',
    },
  },
  almanac: {
    id: 'almanac',
    name: 'Pocket almanac',
    measures: 'Sky events and weather to come',
    earnedBy: where('almanac'),
    calibration: {
      question: 'On the March equinox at 45 degrees north, about how long is it between sunrise and sunset?',
      choices: ['About 8 hours', 'About 16 hours', 'About 12 hours'],
      answer: 2,
      why: 'At an equinox day and night are about equal everywhere, so the Sun is up about 12 hours.',
    },
  },
}

const order = Object.keys(instruments) as InstrumentId[]

/**
 * Which instruments the save qualifies for: the two starting ones, anything already in the kit (found in the
 * world), and, so old saves lose nothing, one per lesson the team has passed. Games begun in the Curious Valley
 * (`g.findKit`) only ever find their instruments in the world.
 */
export function earned(g: Game): InstrumentId[] {
  return order.filter((id) => {
    if (id === 'stick' || id === 'lens' || g.living?.kit.includes(id)) return true
    if (g.findKit) return false
    const l = lessonFor[id]
    if (!l) return false // the lantern and the net are only ever found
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
  lantern: 'Think about how you see anything at all, and what the lantern adds.',
  net: 'Think about what makes a small dark animal easy or hard to spot.',
  almanac: 'Think about the days when the Sun is exactly half way between its summer and winter heights.',
}

/**
 * A reply to each wrong idea about an instrument, in the order of its choices: one thing to notice that tests that very
 * idea. The right choice has none.
 */
const ideaReplies: Record<InstrumentId, [string, string, string]> = {
  stick: [
    'Your 1 m stick made only half a metre of shadow. So is a thing taller than its shadow here, or shorter?',
    '',
    'Then the tree would be as tall as its shadow is long. Is your stick as tall as its shadow is long?',
  ],
  lens: [
    'That is 5 added to 2. Five times as wide means the 2 mm fits in five times.',
    '',
    'That is hardly bigger at all. Five times as wide means the 2 mm fits in five times.',
  ],
  tally: [
    'That is 30 and 7 added together. The 30 was seconds, not insects.',
    'Seven came in half a minute. Would they all stay away for the other half?',
    '',
  ],
  borer: [
    '',
    'In a very good year a tree grows a lot. Would that make a thin ring or a wide one?',
    'A big tree stays where it is all its life. What can change from one year to the next, right there?',
  ],
  thermometer: [
    'Leave a stone in the Sun and it gets hotter than the air. What would happen to the thermometer?',
    '',
    'Then you would find out how warm the rock is. What do you want to know about?',
  ],
  stopwatch: [
    'That was the quickest try. Was your thumb perfect that time, or just a bit early to stop?',
    '',
    'That was the slowest try. Was your thumb perfect that time, or just a bit late to stop?',
  ],
  compass: [
    '',
    'Stand up, face the way the needle points, and turn the way a clock hand turns. Which hand are you turning towards?',
    'The other end of the needle points straight behind you. Which way is that?',
  ],
  scratch: [
    'Then your fingernail would have left a mark on it. Did it?',
    '',
    'Then a copper coin could never mark it. Did the coin leave a scratch?',
  ],
  dropper: [
    'Quartz is very hard, and a drop of vinegar just sits on it. So being hard does not make bubbles.',
    'Granite is igneous, and a drop of vinegar just sits on it. So what do the fizzy rocks have in them?',
    '',
  ],
  lantern: [
    '',
    'Blow the lantern out. If the wall made its own light, what would you still see?',
    'Blow the lantern out and there is even more dark. Do you see better then?',
  ],
  net: [
    '',
    'The water in the tray is just as cold as the pond. So who does the white help, the animals or you?',
    'Watch the tray for a moment. They keep right on swimming. So who does the white help, the animals or you?',
  ],
  almanac: [
    'Eight hours of day leaves sixteen hours of night. That is like the middle of winter. Is March that dark?',
    'Sixteen hours of day is like the longest days of summer. Is March that light?',
    '',
  ],
}
/** What to say back to a wrong idea about an instrument: a reply to that idea, else a nudge about the question. */
export const replyTo = (id: InstrumentId, choice: number): string => ideaReplies[id][choice] || thinkAgain[id]

/** Adds the instrument to the kit when the calibration prediction is right. A miss costs nothing. */
export function claim(g: Game, id: InstrumentId, choice: number): { ok: boolean; message: string } {
  const living = g.living,
    ins = instruments[id]
  if (!living || !ins) return { ok: false, message: 'There is no kit to add that to.' }
  if (living.kit.includes(id)) return { ok: true, message: `You already carry the ${ins.name}.` }
  if (!earned(g).includes(id)) return { ok: false, message: ins.earnedBy }
  if (choice !== ins.calibration.answer)
    return { ok: false, message: replyTo(id, choice) }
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
